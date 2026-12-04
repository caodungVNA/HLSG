import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import v8 from 'node:v8';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './api.js';
import { prepareFirstRunSetup } from './auth/routes.js';
import { aiConfigured, config } from './config.js';
import { parseBbox } from './geo.js';
import { expireDue, reconsiderPending, retryFailedAiReviews } from './moderation/pipeline.js';
import { backfillPhotos, loadStoredPhoto, PHOTO_NAME } from './moderation/photos.js';
import { setupRealtime } from './realtime.js';
import { graphStore } from './routing/store.js';
import { loadPlaces, setCustomPlaces, type CustomPlace } from './search.js';
import { loadAccounts } from './accounts.js';
import { refreshGoogleKeys } from './google-id-token.js';
import { initLearnedPlaces } from './maps.js';
import { checkAiKey } from './moderation/ai-compat.js';
import { checkTomtomKey } from './routing/live-sources.js';
import { syncOfficialFeed } from './official.js';
import { setCommunityCamera, setCustomCameras, syncCameraFeed, type Camera } from './cameras.js';
import { syncTomtomIncidents } from './incidents.js';
import { bus } from './events.js';
import { endOfLife, endOfLifeRedirect, maintenance } from './maintenance.js';
import { removedReports } from './moderation/removed.js';
import { siteSettings } from './site-settings.js';
import { traffic } from './routing/traffic.js';
import { securityHeaders } from './security.js';
import { initStore, store } from './store/index.js';

const app = express();
// One reverse proxy in front (Caddy / Nginx / the hosting platform): trust its X-Forwarded-* headers only.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(compression());
// CORS is off unless extra origins are configured; same-origin web + native apps need none.
if (config.corsOrigins.length) app.use(cors({ origin: config.corsOrigins, credentials: true }));

app.use('/api', apiRouter());
app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d', immutable: true, fallthrough: true, dotfiles: 'deny', index: false }));
// Not on this machine's disk (fresh container after a redeploy): serve the durable copy and cache it locally.
app.get('/uploads/:name', async (req, res) => {
  const name = String(req.params.name);
  if (!PHOTO_NAME.test(name)) return res.status(404).end();
  try {
    const p = await loadStoredPhoto(name);
    if (!p) return res.status(404).end();
    res.set({ 'Content-Type': p.mime, 'Cache-Control': 'public, max-age=2592000, immutable' });
    res.end(p.data);
  } catch {
    res.status(404).end();
  }
});

// The service has stopped (switched from /mod): pages go to the notice, before anything below can answer them.
app.use(endOfLifeRedirect);

// Flutter web build of the cross-platform app (same features as the mobile/desktop apps) under /app/.
if (fs.existsSync(path.join(config.flutterWebDist, 'index.html'))) {
  app.use(
    '/app',
    express.static(config.flutterWebDist, {
      dotfiles: 'deny',
      setHeaders: (res, filePath) => {
        // Flutter's bootstrap files must revalidate so new deploys are picked up immediately.
        if (/(index\.html|flutter_bootstrap\.js|flutter_service_worker\.js|version\.json|manifest\.json)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    }),
  );
  app.get(/^\/app(\/.*)?$/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.flutterWebDist, 'index.html'));
  });
}

// Serve the built web app (live map, editor, moderator dashboard) when present.
if (fs.existsSync(path.join(config.webDist, 'index.html'))) {
  app.use(
    express.static(config.webDist, {
      index: false,
      dotfiles: 'deny',
      // Hashed assets are immutable; version.json/manifest must always be revalidated so clients see new deploys.
      setHeaders: (res, filePath) => {
        if (/[\\/]assets[\\/][^\\/]+-[\w-]{8}\.\w+$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
  // Privacy policy (linked from Google Play and the apps): a plain public page, not the map app
  app.get(['/privacy', '/privacy-policy'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.webDist, 'privacy.html'));
  });
  // /info: product page + group website in one (web/info → dist/info). The old addresses move there; the browser
  // keeps a #/thanh-vien/… fragment across the redirect, so old member links still open the right page.
  app.get(/^\/(nhom|gioi-thieu|about)(\/.*)?$/, (_req, res) => res.redirect(301, '/info/'));
  app.get(['/bbhn', '/tiendo'], (req, res) => res.redirect(302, `/info/#/${req.path.slice(1)}`));
  app.get(['/info', '/info/'], (req, res) => {
    if (req.path !== '/info/') return res.redirect(301, '/info/');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.webDist, 'info', 'index.html'));
  });
  app.get(['/delete-data', '/xoa-du-lieu'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.webDist, 'delete-data.html'));
  });
  // A folder of the web build that has its own index.html opens it (and /folder becomes /folder/)
  app.get(/^\/([\w-]+)\/?$/, (req, res, next) => {
    const page = path.join(config.webDist, req.params[0], 'index.html');
    if (!fs.existsSync(page)) return next();
    if (!req.path.endsWith('/')) return res.redirect(301, `${req.path}/`);
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(page);
  });
  app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.webDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => res.type('text').send('HLSG (Hết Lạc Sài Gòn) API is running. Build the web app (web/) to serve the UI here.'));
}

const server = http.createServer(app);
server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;
server.requestTimeout = 120_000;

async function main() {
  await initStore();
  console.log(`[store] ${store.kind}${store.kind === 'mongodb' ? ` (db "${config.mongoDb}")` : ` (${config.dbPath})`}`);
  await prepareFirstRunSetup();
  await maintenance.load();
  await removedReports.load();
  await siteSettings.load();
  await loadAccounts();
  // Google's keys ready before the first sign-in
  if (config.googleClientId) refreshGoogleKeys().catch((err) => console.warn('[accounts] Google keys:', (err as Error).message));
  if (endOfLife.on) console.log('[end of life] ON – public pages go to /tam-dung until a moderator turns it off');
  else if (maintenance.on) console.log('[maintenance] ON – public site shows /maintenance until a moderator turns it off');

  setupRealtime(server);
  // photos that only exist on this disk (before the durable store) are copied to it in the background
  setTimeout(() => {
    backfillPhotos()
      .then((n) => n && console.log(`[photos] ${n} photo(s) copied to durable storage`))
      .catch((err) => console.warn('[photos]', (err as Error).message));
  }, 3000).unref();
  graphStore.onRebuild((g) => traffic.attach(g));
  traffic.setActiveReports(await store.reports.list({ statuses: ['active'], limit: 2000 }));

  // "Normal speed for this hour" per road segment, learned from anonymous GPS: survives restarts and redeploys.
  try {
    traffic.importBaseline(JSON.parse(await fs.promises.readFile(BASELINE_FILE, 'utf8')));
  } catch {
    /* first start */
  }
  setInterval(() => void saveBaseline(), 10 * 60_000).unref();

  // Traffic cameras added by moderators, and the official camera list (CAMERAS_FEED_URL) every 6 hours.
  setCustomCameras(((await store.settings.get('customCameras').catch(() => null)) as Camera[] | null) ?? []);
  for (const r of await store.reports.list({ statuses: ['active'], limit: 2000 })) setCommunityCamera(r);
  bus.on('report:upsert', (r) => setCommunityCamera(r));
  bus.on('report:remove', (r) => setCommunityCamera({ ...r, status: 'expired' }));
  if (config.camerasFeedUrl) {
    const syncCams = () =>
      syncCameraFeed()
        .then((n) => console.log(`[cameras] ${n} camera(s) from the official feed`))
        .catch((err) => console.warn('[cameras]', (err as Error).message));
    setTimeout(syncCams, 8000).unref();
    setInterval(syncCams, 6 * 3_600_000).unref();
  }

  // Official road works (when OFFICIAL_FEED_URL is configured): on start and every 30 minutes.
  if (config.officialFeedUrl) {
    const sync = () =>
      syncOfficialFeed()
        .then((n) => console.log(`[official] ${n} item(s) from the official feed`))
        .catch((err) => console.warn('[official]', (err as Error).message));
    setTimeout(sync, 5000).unref();
    setInterval(sync, 30 * 60_000).unref();
  }

  // Road closures / road works / lane closures happening now (TomTom Traffic Incidents): on start and every 30 minutes.
  if (config.tomtomKey) {
    const syncInc = () =>
      syncTomtomIncidents()
        .then((n) => n && console.log(`[incidents] ${n} closure(s) / road work(s) from TomTom`))
        .catch((err) => console.warn('[incidents]', (err as Error).message));
    setTimeout(syncInc, 20_000).unref();
    setInterval(syncInc, 30 * 60_000).unref();
  }

  let sweeping = false;
  let lastAiRetry = 0;
  setInterval(async () => {
    if (sweeping) return;
    sweeping = true;
    try {
      await expireDue();
      // Live GPS speeds can confirm waiting jam/accident/closure/flood reports: publish them as soon as the data agrees.
      const promoted = await reconsiderPending();
      // AI reviews that failed (overloaded provider) are retried every few minutes
      if (Date.now() - lastAiRetry > 60_000) {
        lastAiRetry = Date.now();
        const n = await retryFailedAiReviews();
        if (n) console.log(`[review] retried AI review for ${n} report(s)`);
      }
      if (promoted) console.log(`[review] ${promoted} report(s) confirmed by live traffic data`);
      await store.sessions.purgeExpired(Date.now());
    } catch (err) {
      console.error('[sweep]', err);
    } finally {
      sweeping = false;
    }
  }, 10_000).unref();

  // Road network freshness: hourly check, re-downloads tiles older than GRAPH_REFRESH_HOURS.
  let refreshing = false;
  setInterval(() => {
    if (refreshing) return;
    refreshing = true;
    graphStore
      .refreshStale()
      .then((n) => n && console.log(`[graph] refreshed ${n} tile(s) from OpenStreetMap`))
      .finally(() => (refreshing = false));
  }, 3_600_000).unref();

  // Are the AI and TomTom keys accepted? Checked at start and every 30 minutes (see /api/health).
  const checkKeys = () => {
    void checkAiKey();
    void checkTomtomKey();
  };
  setTimeout(checkKeys, 3000).unref();
  setInterval(checkKeys, 30 * 60_000).unref();

  server.listen(config.port, config.host, () => {
    console.log(`TrackerRT server on http://${config.host}:${config.port}  (AI review: ${aiConfigured() ? 'on' : 'off - reports go to moderators'})`);
    // offline search index (first query must not wait for it), with the places moderators added
    setTimeout(() => {
      store.settings
        .get('customPlaces')
        .then((v) => setCustomPlaces(Array.isArray(v) ? (v as CustomPlace[]) : []))
        .catch(() => loadPlaces())
        // places found online once (shops, buildings, exact addresses) are searchable offline afterwards
        .finally(() =>
          initLearnedPlaces(
            () => store.settings.get('learnedPlaces'),
            (list) => store.settings.set('learnedPlaces', list),
          ),
        );
    }, 500).unref();
    const pre = parseBbox(config.preloadBbox);
    if (pre && process.env.NODE_ENV !== 'test') {
      graphStore.pin(pre);
      const warm = parseBbox(config.prewarmBbox);
      const heapMb = v8.getHeapStatistics().heap_size_limit / 1048576;
      graphStore
        .ensure(pre)
        .then(() => console.log('[graph] preload complete'))
        .then(async () => {
          if (!warm) return;
          if (heapMb < config.prewarmMinHeapMb) {
            console.log(`[graph] prewarm skipped: heap limit ${Math.round(heapMb)} MB < ${config.prewarmMinHeapMb} MB`);
            return;
          }
          const t0 = Date.now();
          graphStore.pin(warm);
          await graphStore.ensure(warm);
          console.log(`[graph] prewarm complete in ${Date.now() - t0} ms`);
        })
        .catch((err) => console.warn('[graph] preload failed (will retry on demand):', err.message));
    }
  });
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});

const BASELINE_FILE = path.join(config.dataDir, 'traffic-baseline.json');
async function saveBaseline() {
  if (!traffic.baselineDirty) return;
  traffic.baselineDirty = false;
  const tmp = `${BASELINE_FILE}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(traffic.exportBaseline()));
  await fs.promises.rename(tmp, BASELINE_FILE); // atomic: never leave a half-written file behind
}

const shutdown = () => {
  console.log('Shutting down...');
  server.close(() => {
    void saveBaseline()
      .catch(() => {})
      .then(() => store.close())
      .finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
