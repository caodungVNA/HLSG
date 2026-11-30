import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import v8 from 'node:v8';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { authRouter, teamRouter } from './auth/routes.js';
import { effectivePermissions, normalizeRole } from './auth/permissions.js';
import { requireMod, requirePerm } from './auth/session.js';
import { aiConfigured, config } from './config.js';
import { bus } from './events.js';
import { haversine, parseBbox } from './geo.js';
import { tomtomBudgetLeft, tomtomEnabled, tomtomSpeeds, tomtomStats } from './routing/live-sources.js';
import { langOf, MSG, pick } from './i18n.js';
import { geocode, geocoderStats, reverseGeocode, tileProviders, trafficOverlays, vectorStyles, vietmapStatus } from './maps.js';
import { calibration, MIN_SAMPLES } from './moderation/learning.js';
import { aiRetryQueue, HttpError, modDecision, review, submitReport, vote } from './moderation/pipeline.js';
import { aiKeyCheck, aiStatus } from './moderation/ai-compat.js';
import { reportMatches } from './moderation/find.js';
import { removedReports } from './moderation/removed.js';
import { endOfLife, maintenance } from './maintenance.js';
import { siteSettings } from './site-settings.js';
import { speech } from './tts.js';
import { groupSchema, groupSite, infoExportHtml } from './group-site.js';
import { persistPhotos, validateAndStore } from './moderation/photos.js';
import { inRegion, regionForClients } from './region.js';
import { AccountError, accountOf, accountOfDevice, accountStats, createLinkCode, deleteAccount, deviceProfile, linkWithCode, leaderboard, POINTS, profile, rename, setAccountCookie, signInWithGoogle, signOut, unlinkDevice } from './accounts.js';
import { METRO_PROJECTS, METRO_UPDATED_AT, METRO_VISION } from './metro-projects.js';
import { decideSuggestion, eraseSuggestions, pendingSuggestions, readSuggestions, suggestPlace, SuggestionError } from './place-suggestions.js';
import { addCustomPlace, addressAt, searchPlaces, setCustomPlaces, streetOfAddress, type CustomPlace } from './search.js';
import { bboxForTrip, lookupRoute, planRoutes, replanRoutes, RouteError } from './routing/router.js';
import { camerasAlong, setCustomCameras, type Camera } from './cameras.js';
import { cityCameraLayer, packedCityCameras } from './city-cameras.js';
import { transitIn, transitStopsIn, type TransitMode } from './transit.js';
import { speedSignsIn } from './speed-limits.js';
import { incidentStats } from './incidents.js';
import { predictedArterials } from './routing/arterials.js';
import { graphStore } from './routing/store.js';
import { hourOfWeek, traffic } from './routing/traffic.js';
import { store, type Device } from './store/index.js';
import { REPORT_TYPE_KEYS, REPORT_TYPES, toPublic, type ReportStatus } from './types.js';

const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;

declare module 'express-serve-static-core' {
  interface Request {
    device?: Device;
  }
}

/** Anonymous identity: clients generate a random id once and send it as X-Device-Id. No account needed. */
async function requireDevice(req: Request, _res: Response, next: NextFunction) {
  try {
    const id = String(req.header('x-device-id') ?? '');
    if (!DEVICE_ID_RE.test(id)) return next(new HttpError(400, MSG.badDevice));
    const platform = String(req.header('x-platform') ?? '').slice(0, 40) || undefined;
    req.device = await store.devices.touch(id, platform);
    next();
  } catch (err) {
    next(err);
  }
}

/** For sign-in and account reads, which only need to know who asks: the device record is refreshed in the background, no database wait. */
function requireDeviceId(req: Request, _res: Response, next: NextFunction) {
  const id = String(req.header('x-device-id') ?? '');
  if (!DEVICE_ID_RE.test(id)) return next(new HttpError(400, MSG.badDevice));
  req.device = { id } as Device;
  store.devices.touch(id, String(req.header('x-platform') ?? '').slice(0, 40) || undefined).catch((err) => console.warn('[devices] touch:', (err as Error).message));
  next();
}

/** Path ids are always plain strings of a fixed alphabet (never objects or operators). */
function idParam(req: Request) {
  const id = String(req.params.id ?? '');
  if (!ID_RE.test(id)) throw new HttpError(404, MSG.notFound);
  return id;
}

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown> | unknown) => (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);

/** Usual-for-this-hour traffic colours per snapped view (see /traffic). */
const predictedCache = new Map<string, { at: number; json: string }>();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxPhotoBytes, files: config.maxPhotos, fields: 20, fieldSize: 64 * 1024, parts: 30 },
});

const deviceKey = (req: Request) => `${req.ip}|${String(req.header('x-device-id') ?? '').slice(0, 64)}`;
const limiter = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: deviceKey,
    handler: (req, res) => res.status(429).json({ error: pick(langOf(req), MSG.rateLimited) }),
  });

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const lineSchema = z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).max(500);

const ReportInput = z
  .object({
    type: z.enum(REPORT_TYPE_KEYS as [string, ...string[]]),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    line: lineSchema.nullish(),
    title: z.string().max(120).optional(),
    description: z.string().max(2000).optional(),
    severity: z.enum(['low', 'medium', 'high']).optional(),
    reporterLat: z.number().min(-90).max(90).nullish(),
    reporterLng: z.number().min(-180).max(180).nullish(),
  })
  .strict();

function parseReportBody(req: Request) {
  let raw: unknown = req.body;
  if (typeof req.body?.data === 'string') {
    try {
      raw = JSON.parse(req.body.data);
    } catch {
      throw new HttpError(400, MSG.badJson);
    }
  }
  return ReportInput.parse(raw);
}

/**
 * What CPU the container really gets: the cgroup quota (cpu.max, "quota period" in µs → cores), the cores Node sees, and
 * a fixed 20M-step loop timed now (≈110 ms on a desktop core; a throttled or crowded host shows more).
 */
let cpuCache: { at: number; v: ReturnType<typeof measureCpu> } | null = null;
function cpuInfo() {
  if (!cpuCache || Date.now() - cpuCache.at > 60_000) cpuCache = { at: Date.now(), v: measureCpu() };
  return cpuCache.v;
}

function measureCpu() {
  let quotaCores: number | null = null;
  try {
    const [q, p] = fs.readFileSync('/sys/fs/cgroup/cpu.max', 'utf8').trim().split(/\s+/);
    if (q !== 'max') quotaCores = Math.round((Number(q) / Number(p)) * 100) / 100;
  } catch {
    /* not Linux cgroup v2 */
  }
  const t0 = performance.now();
  let x = 0;
  for (let i = 0; i < 20_000_000; i++) x = (x + i * 7) % 1_000_003;
  const benchMs = Math.round(performance.now() - t0);
  return { quotaCores, cores: os.availableParallelism(), benchMs, sink: x % 2 };
}

export function apiRouter() {
  const r = express.Router();
  r.use(express.json({ limit: '256kb', strict: true }));
  // Global ceiling per client (protects every endpoint, incl. ones without their own limiter).
  r.use(limiter(60_000, 600));

  r.get('/health', (_req, res) => {
    res.json({
      ok: true,
      store: store.kind,
      cpu: cpuInfo(),
      accounts: accountStats(),
      memory: (() => {
        const m = process.memoryUsage();
        return { rssMb: Math.round(m.rss / 1048576), heapMb: Math.round(m.heapUsed / 1048576), heapLimitMb: Math.round(v8.getHeapStatistics().heap_size_limit / 1048576) };
      })(),
      graph: graphStore.graph ? { version: graphStore.graph.version, segments: graphStore.graph.segCount, tiles: graphStore.loadedTiles, load: graphStore.tileLoad, maxLoad: config.maxLoadedTiles } : null,
      ai: aiConfigured(),
      aiKey: aiKeyCheck,
      aiSpeed: { model: aiStatus.model, lastMs: aiStatus.lastMs, avgMs: aiStatus.avgMs, fallbacks: aiStatus.fallbacks },
      geocoders: geocoderStats,
      vietmap: vietmapStatus(),
      incidents: incidentStats,
      tomtom: tomtomStats(),
      online: traffic.onlineCount,
      time: Date.now(),
    });
  });

  r.get('/version', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ server: config.appVersion, minClient: config.minClientVersion });
  });

  r.get(
    '/config',
    wrap(async (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.json({
        providers: await tileProviders(),
        trafficLayers: await trafficOverlays(),
        vectorStyles: vectorStyles(),
        reportTypes: REPORT_TYPES,
        aiReview: aiConfigured(),
        maxPhotos: config.maxPhotos,
        version: { server: config.appVersion, minClient: config.minClientVersion },
        region: regionForClients(),
        graphVersion: graphStore.graph?.version ?? null,
        defaultCenter: { lat: 10.7769, lng: 106.7009, zoom: 13 },
        maintenance: maintenance.public(),
        devtoolsGuard: siteSettings.get().devtoolsGuard,
        cityCameras: siteSettings.get().cityCameras,
        googleClientId: config.googleClientId || null,
      });
    }),
  );

  r.get('/maintenance', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(maintenance.public());
  });

  // Maintenance mode: the public API pauses (503); sign-in, the team API and the moderator API keep working.
  r.use((req, res, next) => {
    // read-only pages outside the map stay up: /info (group content, leaderboard, metro progress) and /xep-hang
    if (!maintenance.on || /^\/(auth|team|mod|group|leaderboard|metro\/projects)(\/|$)/.test(req.path)) return next();
    if (endOfLife.on) {
      // A pause for an upgrade can make people wait a few minutes; a stopped service must still let them erase their data.
      if (/^\/(account|device\/data)(\/|$)/.test(req.path)) return next();
      return res.status(503).json({ error: pick(langOf(req), MSG.endOfLife), maintenance: maintenance.public() });
    }
    res.status(503).set('Retry-After', '120').json({ error: pick(langOf(req), MSG.maintenance), maintenance: maintenance.public() });
  });

  /** Live traffic colours (green / yellow / red) for road segments with recent GPS measurements. */
  r.get(
    '/traffic',
    limiter(60_000, 120),
    wrap(async (req, res) => {
      const bbox = parseBbox(req.query.bbox);
      if (!bbox) return res.status(400).json({ error: 'bbox=w,s,e,n required' });
      res.set('Cache-Control', 'no-store');
      // Usually-busy main roads for this hour (flagged as predicted); only for city-scale views to keep it light.
      // Neighbourhood views load their road tiles from the bundled seed (fast, local) so predictions cover them too.
      if (bbox.n - bbox.s < 0.15 && bbox.e - bbox.w < 0.15) {
        await Promise.race([graphStore.ensure(bbox).then((g) => traffic.graph !== g && traffic.attach(g)).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
      }
      // Usual colours for this hour: from the detailed road graph for neighbourhood views, from the city-wide
      // main-road layer for wider views (the graph only holds the tiles around current trips).
      // the detailed graph only for neighbourhood views (it holds just the tiles around current trips)
      const local = bbox.n - bbox.s < 0.12 && bbox.e - bbox.w < 0.12;
      // The usual-for-this-hour colours only change with the hour (and the road graph), yet every map pan asked for
      // them again – a scan of ~200 000 road segments plus ~100 KB of JSON each time, the main CPU cost on a small
      // plan. The view is snapped out to a 0.02° grid (nearby pans share one answer) and kept for 2 minutes.
      const g = 0.02;
      const snapped = { s: Math.floor(bbox.s / g) * g, w: Math.floor(bbox.w / g) * g, n: Math.ceil(bbox.n / g) * g, e: Math.ceil(bbox.e / g) * g };
      const key = `${snapped.s.toFixed(2)},${snapped.w.toFixed(2)},${snapped.n.toFixed(2)},${snapped.e.toFixed(2)}|${local}|${hourOfWeek()}|${graphStore.graph?.version ?? 0}`;
      let hit = predictedCache.get(key);
      if (!hit || Date.now() - hit.at > 120_000) {
        const predicted = local ? traffic.predictedSegments(snapped) : [];
        // parts of the view outside the loaded tiles still get colours (never just one coloured patch)
        const rest = predictedArterials(snapped, Date.now(), local ? (la, lo) => graphStore.hasTileAt(la, lo) : undefined);
        hit = { at: Date.now(), json: JSON.stringify([...predicted, ...rest]) };
        predictedCache.set(key, hit);
        if (predictedCache.size > 300) predictedCache.delete(predictedCache.keys().next().value!);
      }
      res
        .type('json')
        .send(`{"segments":${JSON.stringify(traffic.flowSegments(bbox))},"predicted":${hit.json},"cells":${JSON.stringify(traffic.heatmap())},"at":${Date.now()}}`);
    }),
  );

  r.get(
    '/geocode',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const q = String(req.query.q ?? '').trim();
      if (q.length < 2) return res.json({ results: [] });
      const lat = req.query.lat ? Number(req.query.lat) : undefined;
      const lng = req.query.lng ? Number(req.query.lng) : undefined;
      // fast=1: the offline index only (a few ms) – clients show it at once, then the full answer replaces it.
      const results = req.query.fast === '1' ? searchPlaces(q.slice(0, 200), lat !== undefined && lng !== undefined ? { lat, lng } : undefined) : await geocode(q.slice(0, 200), lat, lng);
      // Only places inside the service area are offered.
      res.json({ results: results.filter((p) => inRegion(p.lat, p.lng)) });
    }),
  );

  r.get(
    '/reverse',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new HttpError(400, MSG.badLatLng);
      res.json({ result: await reverseGeocode(lat, lng) });
    }),
  );

  // Spoken directions as MP3 for devices without a Vietnamese voice (see tts.ts).
  r.get(
    '/tts',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const text = String(req.query.q ?? '').trim();
      const lang = req.query.lang === 'en' ? 'en' : 'vi';
      if (!text) return res.status(400).json({ error: 'q' });
      try {
        const mp3 = await speech(text, lang);
        res.set('Cache-Control', 'public, max-age=604800').type('audio/mpeg').send(mp3);
      } catch {
        res.status(502).json({ error: 'tts unavailable' });
      }
    }),
  );

  r.post(
    '/route',
    limiter(60_000, 40),
    wrap(async (req, res) => {
      // A place picked from a search comes with its address: it says which street the place is really on. Only a hint: an
      // address that is odd in any way is ignored, it never costs anyone their route.
      const place = latLng.extend({ address: z.string().max(300).nullish().catch(null) });
      const body = z
        .object({
          from: place,
          to: place,
          profile: z.enum(['car', 'motorbike', 'bicycle', 'foot']).default('motorbike'),
          alternatives: z.number().int().min(1).max(4).optional(),
          avoidHazards: z.boolean().optional(),
          balanceCrowd: z.boolean().optional(),
        })
        .parse(req.body);
      if (!inRegion(body.from.lat, body.from.lng) || !inRegion(body.to.lat, body.to.lng)) {
        return res.status(422).json({ error: pick(langOf(req), MSG.outsideRegion), code: 'OUTSIDE_REGION' });
      }
      try {
        const bbox = bboxForTrip(body.from, body.to, config.maxRouteKm);
        // Never leave the client hanging: if road data for this area is still downloading, answer 503 within 20 s
        // (the download keeps going in the background, so the next attempt is fast).
        // Long trips: every street around the start and the end, main roads only in between.
        const tripM = haversine(body.from.lat, body.from.lng, body.to.lat, body.to.lng);
        const around = (p: { lat: number; lng: number }, d = 0.04) => ({ s: p.lat - d, n: p.lat + d, w: p.lng - d, e: p.lng + d });
        const detail = tripM > 20_000 ? [around(body.from), around(body.to)] : undefined;
        const load = async (box: typeof bbox) => {
          const g = await Promise.race([
            graphStore.ensure(box, detail),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Overpass timeout: road data still loading')), 20_000).unref()),
          ]);
          if (traffic.graph !== g) traffic.attach(g);
          return g;
        };
        // Server-Timing: where a slow answer spent its time (road data, search, TomTom), visible in the browser's network tab.
        const timing: string[] = [];
        let mark = performance.now();
        const lap = (name: string) => {
          const now = performance.now();
          timing.push(`${name};dur=${Math.round(now - mark)}`);
          mark = now;
        };
        const hint = (p: { lat: number; lng: number; address?: string | null }) => streetOfAddress(p.address || addressAt(p.lat, p.lng));
        const opts = { ...body, fromPlace: hint(body.from), toPlace: hint(body.to), lang: langOf(req) };
        let result;
        let graph: Awaited<ReturnType<typeof load>>;
        try {
          const v0 = graphStore.graph?.version;
          // Most trips stay inside what is already loaded: plan on it rather than rebuild the graph for a margin the route will not use.
          const covered = graphStore.covers(body.from, body.to);
          if (covered) {
            graph = graphStore.graph!;
            if (traffic.graph !== graph) traffic.attach(graph);
          } else graph = await load(bbox);
          lap(graph.version === v0 ? 'graph' : 'graph-rebuild');
          try {
            result = planRoutes(graph, traffic, body.from, body.to, opts);
          } catch (err) {
            if (!covered || !(err instanceof RouteError) || err.code !== 'NO_ROUTE') throw err;
            graph = await load(bbox);
            lap('graph-corridor');
            result = planRoutes(graph, traffic, body.from, body.to, opts);
          }
        } catch (err) {
          // The only legal road may leave the straight corridor (motorbikes cannot use expressways, so HCMC -> Vung Tau
          // goes round via Bien Hoa on QL51): retry once with a much wider box – main roads only, so it stays fast.
          if (!(err instanceof RouteError) || err.code !== 'NO_ROUTE' || tripM < 8_000) throw err;
          const m = 0.25;
          lap('no-route');
          graph = await load({ s: bbox.s - m, n: bbox.n + m, w: bbox.w - m, e: bbox.e + m });
          lap('graph-wide');
          result = planRoutes(graph, traffic, body.from, body.to, opts);
        }
        lap('plan');
        // Real traffic now (TomTom): sample current speeds along the candidate routes, then plan again so ETAs,
        // colours and the order of options reflect the road as it is right now.
        if (tomtomEnabled() && tomtomBudgetLeft() > 0) {
          const points = result.routes.flatMap((r) => traffic.samplePoints(lookupRoute(r.id)?.segKeys ?? [], 8)).slice(0, 28);
          // TomTom takes about a second per call, so only what it already answered can make this request. Fresh calls go on in
          // the background and fill the cache for the next search, instead of adding half a second to every route.
          const speeds = await Promise.race([tomtomSpeeds(points), new Promise<Map<string, { current: number; free: number }>>((r) => setTimeout(() => r(new Map()), 120))]);
          lap('tomtom');
          if (speeds.size) {
            for (const [k, v] of speeds) traffic.injectExternal(k, v.current, v.free);
            traffic.refresh();
            result = replanRoutes(graph, traffic, result, body.from, body.to, opts);
            lap('replan');
          }
        }
        const hazardIds = [...new Set(result.routes.flatMap((x) => x.hazardReportIds))];
        const hazards = (await Promise.all(hazardIds.map((id) => store.reports.get(id)))).filter((x) => x !== null).map((x) => toPublic(x!));
        // traffic cameras on each option (shown on the route card, announced while navigating)
        const routes = result.routes.map((rt) => ({ ...rt, cameras: camerasAlong(rt.geometry) }));
        lap('finish');
        res.setHeader('Server-Timing', timing.join(', '));
        res.json({ ...result, routes, hazards });
      } catch (err) {
        if (err instanceof RouteError) {
          const status = err.code === 'NO_ROUTE' ? 404 : err.code === 'GRAPH_UNAVAILABLE' ? 503 : 422;
          return res.status(status).json({ error: pick(langOf(req), err.msg), code: err.code });
        }
        if (err instanceof Error && /Overpass|fetch failed|aborted|timeout/i.test(err.message)) {
          return res.status(503).json({ error: pick(langOf(req), MSG.graphUnavailable), code: 'GRAPH_UNAVAILABLE' });
        }
        throw err;
      }
    }),
  );


  /** Metro / rail / bus lines (and metro stations) crossing a box. */
  r.get(
    '/transit',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const bbox = req.query.bbox ? parseBbox(req.query.bbox) : null;
      if (req.query.bbox && !bbox) return res.status(400).json({ error: 'bbox=w,s,e,n' });
      const all: TransitMode[] = ['metro', 'rail', 'bus'];
      const modes = String(req.query.modes ?? 'metro,rail')
        .split(',')
        .filter((m): m is TransitMode => (all as string[]).includes(m));
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(transitIn(bbox, modes.length ? modes : ['metro', 'rail']));
    }),
  );

  /** Bus stops and stations in a small box (street zoom), with the lines calling there. */
  r.get(
    '/transit/stops',
    limiter(60_000, 120),
    wrap(async (req, res) => {
      const bbox = parseBbox(req.query.bbox);
      if (!bbox || bbox.n - bbox.s > 0.08 || bbox.e - bbox.w > 0.08) return res.status(400).json({ error: 'bbox=w,s,e,n (street zoom) required' });
      res.set('Cache-Control', 'public, max-age=3600');
      res.json({ stops: transitStopsIn(bbox) });
    }),
  );

  /** The city's traffic cameras as map points; a tap opens the city's own page (see city-cameras.ts). */
  r.get('/city-cameras', limiter(60_000, 60), (req, res) => {
    if (!siteSettings.get().cityCameras) return res.set('Cache-Control', 'no-cache').json(cityCameraLayer(false));
    const p = packedCityCameras();
    // rarely changes, and config.cityCameras is what turns the layer off: a browser's copy can stay a day
    res.set({ 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800', ETag: p.etag, Vary: 'Accept-Encoding', 'Content-Type': 'application/json; charset=utf-8' });
    if (req.headers['if-none-match'] === p.etag) return res.status(304).end();
    const accepts = String(req.headers['accept-encoding'] ?? '');
    if (/\bbr\b/.test(accepts)) return res.set('Content-Encoding', 'br').end(p.br);
    if (/\bgzip\b/.test(accepts)) return res.set('Content-Encoding', 'gzip').end(p.gz);
    return res.end(p.json);
  });

  /** Posted speed limits (OSM maxspeed) as map signs, for a small box (street zoom). */
  r.get(
    '/speed-limits',
    limiter(60_000, 120),
    wrap(async (req, res) => {
      const bbox = parseBbox(req.query.bbox);
      if (!bbox || bbox.n - bbox.s > 0.08 || bbox.e - bbox.w > 0.08) return res.status(400).json({ error: 'bbox=w,s,e,n (street zoom) required' });
      // only the road tiles already loaded or quick to load: a sign layer must never keep the map waiting
      const g = await Promise.race([graphStore.ensure(bbox).catch(() => graphStore.graph), new Promise<null>((r2) => setTimeout(() => r2(null), 3000))]);
      const graph = g ?? graphStore.graph;
      const signs = graph ? speedSignsIn(graph, bbox) : [];
      res.set('Cache-Control', signs.length ? 'public, max-age=1800' : 'no-store');
      res.json({ signs });
    }),
  );

  r.get(
    '/reports',
    wrap(async (req, res) => {
      const bbox = parseBbox(req.query.bbox);
      const statusParam = String(req.query.status ?? 'active');
      const statuses: ReportStatus[] =
        statusParam === 'community' ? ['active', 'needs_review', 'pending'] : statusParam === 'review' ? ['needs_review', 'pending'] : ['active'];
      const list = await store.reports.list({ statuses, bbox, limit: Math.min(Number(req.query.limit) || 500, 1000) });
      res.set('Cache-Control', 'no-store');
      res.json({ reports: list.map(toPublic) });
    }),
  );

  r.get(
    '/reports/:id',
    wrap(async (req, res) => {
      const rep = await store.reports.get(idParam(req));
      if (!rep) throw new HttpError(404, MSG.notFound);
      res.json({ report: toPublic(rep) });
    }),
  );

  r.post(
    '/reports',
    requireDevice,
    limiter(60_000, 6),
    upload.array('photos', config.maxPhotos),
    wrap(async (req, res) => {
      const input = parseReportBody(req);
      const files = ((req.files as Express.Multer.File[]) ?? []).map((f) => ({ buffer: f.buffer, size: f.size }));
      const out = await submitReport(req.device!, input as Parameters<typeof submitReport>[1], files);
      res.status(out.merged ? 200 : 201).json({ merged: out.merged, report: toPublic(out.report) });
    }),
  );

  r.post(
    '/reports/:id/vote',
    requireDevice,
    limiter(60_000, 30),
    wrap(async (req, res) => {
      const b = z
        .object({ value: z.union([z.literal(1), z.literal(-1)]), lat: z.number().nullish(), lng: z.number().nullish() })
        .strict()
        .parse(req.body);
      const rep = await vote(idParam(req), req.device!, b.value, b.lat ?? null, b.lng ?? null);
      res.json({ report: toPublic(rep) });
    }),
  );

  r.get(
    '/me',
    requireDevice,
    wrap(async (req, res) => {
      const d = req.device!;
      res.json({
        device: { trust: d.trust, reportsOk: d.reportsOk, reportsBad: d.reportsBad, banned: d.banned, since: d.createdAt },
        reports: (await store.reports.list({ deviceId: d.id, limit: 50 })).map(toPublic),
        feedback: await store.feedback.listForDevice(d.id),
      });
    }),
  );

  /**
   * "Delete my data" (Settings in the apps, linked from /delete-data): removes everything this device sent – reports and
   * their photos, votes, feedback, the device record. Anonymous road-speed averages hold no device id and stay.
   */
  r.delete(
    '/device/data',
    requireDevice,
    limiter(60 * 60_000, 5),
    wrap(async (req, res) => {
      const id = req.device!.id;
      const active = await store.reports.list({ deviceId: id, limit: 5000 });
      const done = await store.eraseDevice(id);
      await eraseSuggestions(id);
      await unlinkDevice(id);
      for (const name of done.photos) {
        await store.photos?.delete(name).catch(() => {});
        await fs.promises.unlink(path.join(config.uploadDir, path.basename(name))).catch(() => {});
      }
      for (const rep of active) bus.emit('report:remove', { ...rep, status: 'expired' });
      traffic.removeDevice(id);
      await store.audit.log('device', 'device.erase', id.slice(0, 8), { reports: done.reports, feedback: done.feedback, votes: done.votes, photos: done.photos.length }, null);
      res.set('Cache-Control', 'no-store');
      res.json({ ok: true, reports: done.reports, feedback: done.feedback, votes: done.votes, photos: done.photos.length });
    }),
  );

  // ---- contributor accounts: Google sign-in, leaderboard, public profiles ----
  const accountErr = (res: Response, err: unknown) => {
    if (!(err instanceof AccountError)) throw err;
    res.status(err.status).json({ error: err.code, code: err.code });
  };
  // construction status of the metro lines (press sources; see metro-projects.ts)
  r.get('/metro/projects', (_req, res) => {
    // also read by the /info copy on GitLab Pages
    res.set({ 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    res.json({ updatedAt: METRO_UPDATED_AT, projects: METRO_PROJECTS, vision: METRO_VISION });
  });
  /** Group website content edited in /mod (null until first saved). Public, also read by the GitLab Pages copy. */
  r.get(
    '/group',
    wrap(async (_req, res) => {
      const g = await groupSite.get();
      res.set({ 'Cache-Control': 'public, max-age=30', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' });
      res.json({ content: g?.content ?? null, updatedAt: g?.updatedAt ?? 0 });
    }),
  );
  r.get(
    '/leaderboard',
    wrap(async (req, res) => {
      res.set({ 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' });
      res.json({ ...leaderboard(Math.min(Number(req.query.limit) || 50, 100)), points: POINTS });
    }),
  );
  r.get(
    '/accounts/:id',
    wrap(async (req, res) => {
      const p = profile(String(req.params.id ?? ''));
      if (!p) return res.status(404).json({ error: pick(langOf(req), MSG.notFound) });
      res.json({ profile: p });
    }),
  );
  r.get(
    '/account/me',
    wrap(async (req, res) => {
      res.set('Cache-Control', 'no-store');
      const a = accountOf(req);
      res.json({ account: a ? profile(a.id) : null });
    }),
  );
  r.post(
    '/account/google',
    requireDeviceId,
    limiter(60 * 60_000, 20),
    wrap(async (req, res) => {
      const b = z.object({ credential: z.string().min(20).max(4096), linkCode: z.string().max(64).optional() }).strict().parse(req.body);
      const t0 = performance.now();
      try {
        const { account, token } = await signInWithGoogle(b.credential, req.device!.id);
        await linkWithCode(account, b.linkCode);
        setAccountCookie(req, res, token);
        res.set('Server-Timing', `signin;dur=${(performance.now() - t0).toFixed(1)}`);
        res.json({ account: profile(account.id) });
      } catch (err) {
        accountErr(res, err);
      }
    }),
  );
  // the watch (and phones without Google Play services): a one-time code for signing in on the website (see accounts.ts)
  r.post(
    '/account/link-code',
    requireDeviceId,
    limiter(60 * 60_000, 20),
    wrap(async (req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json({ code: createLinkCode(req.device!.id) });
    }),
  );
  // the apps: which account this device is linked to (profile tab), and signing the device out again
  r.get(
    '/account/device',
    requireDeviceId,
    wrap(async (req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json({ account: deviceProfile(req.device!.id) });
    }),
  );
  r.post(
    '/account/device/unlink',
    requireDevice,
    limiter(60 * 60_000, 30),
    wrap(async (req, res) => {
      await unlinkDevice(req.device!.id);
      res.json({ ok: true });
    }),
  );
  // the apps: deleting the account this device is linked to (accounts are created in the app, so they can be deleted there)
  r.post(
    '/account/device/delete-account',
    requireDevice,
    limiter(60 * 60_000, 10),
    wrap(async (req, res) => {
      const a = accountOfDevice(req.device!.id);
      if (!a) return res.status(404).json({ error: 'NOT_LINKED', code: 'NOT_LINKED' });
      await deleteAccount(a);
      await store.audit.log('device', 'account.delete', a.id.slice(0, 8), null, null);
      res.json({ ok: true });
    }),
  );
  r.post(
    '/account/link',
    wrap(async (req, res) => {
      const a = accountOf(req);
      if (!a) return res.status(401).json({ error: 'SIGNED_OUT', code: 'SIGNED_OUT' });
      const b = z.object({ code: z.string().max(64) }).strict().parse(req.body);
      res.json({ linked: await linkWithCode(a, b.code), account: profile(a.id) });
    }),
  );
  r.patch(
    '/account/me',
    wrap(async (req, res) => {
      const a = accountOf(req);
      if (!a) return res.status(401).json({ error: 'SIGNED_OUT', code: 'SIGNED_OUT' });
      const b = z.object({ name: z.string().trim().min(2).max(40) }).strict().parse(req.body);
      await rename(a, b.name);
      res.json({ account: profile(a.id) });
    }),
  );
  r.post(
    '/account/logout',
    wrap(async (req, res) => {
      await signOut(req, res);
      res.json({ ok: true });
    }),
  );
  r.delete(
    '/account/me',
    wrap(async (req, res) => {
      const a = accountOf(req);
      if (!a) return res.status(401).json({ error: 'SIGNED_OUT', code: 'SIGNED_OUT' });
      await deleteAccount(a);
      setAccountCookie(req, res, '', 0);
      await store.audit.log('account', 'account.delete', a.id.slice(0, 8), null, null);
      res.json({ ok: true });
    }),
  );

  // A place or address the map is missing, suggested by a user: waits for a moderator, then search finds it.
  r.post(
    '/places/suggest',
    requireDevice,
    limiter(60 * 60_000, 10),
    wrap(async (req, res) => {
      const b = z
        .object({
          name: z.string().trim().min(2).max(160),
          address: z.string().trim().max(200).optional(),
          note: z.string().trim().max(500).optional(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
        })
        .strict()
        .parse(req.body);
      if (!inRegion(b.lat, b.lng)) return res.status(422).json({ error: pick(langOf(req), MSG.outsideRegion), code: 'OUTSIDE_REGION' });
      try {
        const s = await suggestPlace(req.device!.id, b);
        res.status(201).json({ suggestion: { id: s.id, name: s.name, status: s.status } });
      } catch (err) {
        if (!(err instanceof SuggestionError)) throw err;
        res.status(err.status).json({ error: pick(langOf(req), err.code === 'TOO_MANY' ? MSG.rateLimited : MSG.placeAlreadySuggested), code: err.code });
      }
    }),
  );

  r.post(
    '/feedback',
    requireDevice,
    limiter(60 * 60_000, 10),
    wrap(async (req, res) => {
      const b = z
        .object({
          kind: z.enum(['bug', 'feature', 'complaint', 'map_issue', 'other']),
          message: z.string().min(5).max(4000),
          contact: z.string().max(200).nullish(),
          lat: z.number().nullish(),
          lng: z.number().nullish(),
        })
        .strict()
        .parse(req.body);
      const now = Date.now();
      const f = {
        id: crypto.randomUUID(),
        deviceId: req.device!.id,
        kind: b.kind,
        message: b.message,
        contact: b.contact ?? null,
        lat: b.lat ?? null,
        lng: b.lng ?? null,
        status: 'open' as const,
        response: null,
        handledBy: null,
        createdAt: now,
        updatedAt: now,
      };
      await store.feedback.insert(f);
      bus.emit('feedback:new');
      res.status(201).json({ feedback: { ...f, deviceId: undefined } });
    }),
  );

  // ---------------- Accounts / sessions ----------------
  r.use('/auth', authRouter());
  r.use('/team', teamRouter());

  // ---------------- Moderator API (password + 2FA session) ----------------
  const mod = express.Router();
  mod.use(requireMod());
  let statsCache: { at: number; data: Awaited<ReturnType<typeof store.stats>> } | null = null;
  const actor = (req: Request) => req.user!.username;

  mod.get('/whoami', (req, res) => res.json({ name: req.user!.displayName, username: req.user!.username, role: normalizeRole(req.user!.role), permissions: effectivePermissions(req.user!) }));
  mod.get(
    '/stats',
    requirePerm('live.view'),
    wrap(async (_req, res) => {
      // seven counts over the whole database: computed at most every 10 s, however many moderators have the page open
      if (!statsCache || Date.now() - statsCache.at > 10_000) statsCache = { at: Date.now(), data: await store.stats() };
      res.json({ ...statsCache.data, placeSuggestions: await pendingSuggestions(), online: traffic.onlineCount, navigating: traffic.sessions.size });
    }),
  );

  mod.get(
    '/reports',
    requirePerm('reports.review'),
    wrap(async (req, res) => {
      const allowed: ReportStatus[] = ['pending', 'needs_review', 'active', 'rejected', 'expired'];
      const status = String(req.query.status ?? 'needs_review');
      const statuses = (status === 'all' ? allowed : status.split(',').filter((s): s is ReportStatus => allowed.includes(s as ReportStatus))) as ReportStatus[];
      // A search looks through far more than the page shows: an old report must be findable, not only the newest few hundred.
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
      let list = await store.reports.list({ statuses, bbox: parseBbox(req.query.bbox), limit: q ? 5000 : Math.min(Number(req.query.limit) || 300, 1000) });
      if (q) list = list.filter((rep) => reportMatches(rep, q)).slice(0, 300);
      if (statuses.includes('needs_review') && !statuses.includes('active')) {
        // Active reports disputed by the community also belong in the review queue.
        const disputed = (await store.reports.list({ statuses: ['active'], limit: 300 })).filter((x) => x.flags.includes('community_disputed'));
        list = [...disputed, ...list];
      }
      // one lookup per reporter (not per report): a 300-report queue from a few devices was 300 database round trips
      const devs = new Map(await Promise.all([...new Set(list.map((x) => x.deviceId))].map(async (id) => [id, await store.devices.get(id)] as const)));
      const reports = await Promise.all(
        list.map(async (rep) => {
          const d = devs.get(rep.deviceId);
          return {
            ...toPublic(rep),
            reporter: d ? { id: d.id.slice(0, 8), trust: d.trust, ok: d.reportsOk, bad: d.reportsBad, banned: d.banned } : null,
            reporterLat: rep.reporterLat,
            reporterLng: rep.reporterLng,
            deviceId: rep.deviceId,
          };
        }),
      );
      res.json({ reports });
    }),
  );

  mod.post(
    '/reports/:id/decision',
    requirePerm('reports.review'),
    wrap(async (req, res) => {
      // The decision also rides in the URL (?d=approve): a body dropped on the way (proxy, flaky mobile network) no longer
      // turns a click into "invalid data (decision)". Older clients send null for empty note / patch.
      const body = { ...(req.body && typeof req.body === 'object' ? req.body : {}) } as Record<string, unknown>;
      const qd = typeof req.query.d === 'string' ? req.query.d.toLowerCase() : undefined;
      if (typeof body.decision === 'string') body.decision = body.decision.toLowerCase();
      else if (qd) body.decision = qd;
      if (body.note === null) delete body.note;
      if (body.patch === null) delete body.patch;
      const b = z
        .object({
          decision: z.enum(['approve', 'reject']),
          note: z.string().max(1000).optional(),
          patch: z
            .object({
              type: z.enum(REPORT_TYPE_KEYS as [string, ...string[]]).optional(),
              title: z.string().max(120).optional(),
              description: z.string().max(2000).optional(),
              severity: z.enum(['low', 'medium', 'high']).optional(),
              lat: z.number().optional(),
              lng: z.number().optional(),
              line: lineSchema.nullable().optional(),
              expiresInHours: z.number().positive().max(24 * 365).nullable().optional(),
            })
            .strict()
            .optional(),
        })
        .strict()
        .parse(body);
      const rep = await modDecision(idParam(req), actor(req), b.decision, b.note, b.patch as Parameters<typeof modDecision>[4], req.ip);
      // Approving lifts the 14 days for that spot. Declining something a feed posted starts them: the feed may reissue it under a new id.
      if (b.decision === 'approve') await removedReports.forget(rep);
      else if (rep.source === 'official') await removedReports.remember(rep, actor(req));
      res.json({ report: toPublic(rep) });
    }),
  );

  mod.post(
    '/reports/:id/reanalyze',
    requirePerm('reports.review'),
    wrap(async (req, res) => {
      const existing = await store.reports.get(idParam(req));
      if (!existing) throw new HttpError(404, MSG.notFound);
      existing.reviewedBy = null;
      existing.status = 'pending';
      await store.reports.save(existing);
      await store.audit.log(actor(req), 'report.reanalyze', existing.id, undefined, req.ip);
      const rep = await review(existing.id);
      res.json({ report: rep ? toPublic(rep) : null });
    }),
  );

  mod.delete(
    '/reports/:id',
    requirePerm('reports.delete'),
    wrap(async (req, res) => {
      const rep = await store.reports.get(idParam(req));
      if (rep) {
        await store.reports.delete(rep.id);
        await removedReports.remember(rep, actor(req));
        await store.audit.log(actor(req), 'report.delete', rep.id, { title: rep.title }, req.ip);
        bus.emit('report:remove', rep);
        bus.emit('queue:changed');
      }
      res.json({ ok: true });
    }),
  );

  /** Moderators can publish official notices (e.g. a metro construction closure) directly. */
  mod.post(
    '/reports',
    requirePerm('reports.publish'),
    upload.array('photos', config.maxPhotos),
    wrap(async (req, res) => {
      const input = parseReportBody(req);
      const modDevice = await store.devices.touch(`mod_${crypto.createHash('sha256').update(req.user!.id).digest('hex').slice(0, 24)}`, 'mod');
      const files = ((req.files as Express.Multer.File[]) ?? []).map((f) => ({ buffer: f.buffer, size: f.size }));
      const out = await submitReport({ ...modDevice, trust: 1 }, input as Parameters<typeof submitReport>[1], files);
      const rep = await modDecision(out.report.id, actor(req), 'approve', 'Đăng trực tiếp bởi moderator', undefined, req.ip);
      res.status(201).json({ report: toPublic(rep) });
    }),
  );

  mod.get(
    '/feedback',
    requirePerm('feedback.manage'),
    wrap(async (req, res) => res.json({ feedback: await store.feedback.list(req.query.status ? String(req.query.status).slice(0, 20) : undefined) })),
  );
  mod.patch(
    '/feedback/:id',
    requirePerm('feedback.manage'),
    wrap(async (req, res) => {
      const b = z
        .object({ status: z.enum(['open', 'in_progress', 'resolved', 'dismissed']).optional(), response: z.string().max(4000).optional() })
        .strict()
        .parse(req.body);
      await store.feedback.update(idParam(req), { ...b, handledBy: actor(req) });
      await store.audit.log(actor(req), 'feedback.update', idParam(req), b, req.ip);
      res.json({ ok: true });
    }),
  );

  mod.get(
    '/devices',
    requirePerm('devices.manage'),
    wrap(async (req, res) => res.json({ devices: await store.devices.list(300, req.query.sort === 'trust' ? 'trust' : 'lastSeen') })),
  );
  mod.post(
    '/devices/:id/ban',
    requirePerm('devices.manage'),
    wrap(async (req, res) => {
      const id = String(req.params.id ?? '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) throw new HttpError(404, MSG.notFound);
      const banned = z.object({ banned: z.boolean() }).strict().parse(req.body).banned;
      await store.devices.setBanned(id, banned);
      await store.audit.log(actor(req), banned ? 'device.ban' : 'device.unban', id, undefined, req.ip);
      res.json({ ok: true });
    }),
  );
  mod.get(
    '/audit',
    requirePerm('audit.view'),
    wrap(async (_req, res) => res.json({ entries: await store.audit.list(300) })),
  );

  /** How well the AI matches moderators, per report type, and the thresholds learned from that. */
  mod.get(
    '/ai-quality',
    requirePerm('ai.view'),
    wrap(async (_req, res) =>
      res.json({ minSamples: MIN_SAMPLES, aiEnabled: aiConfigured(), types: [...(await calibration()).values()], status: { ...aiStatus, retryQueue: aiRetryQueue() } }),
    ),
  );

  mod.get('/site', requirePerm('site.maintenance'), (_req, res) => res.json(siteSettings.get()));
  // Group website (the group part of /info): the content moderators edit, and photo uploads for it (same checks as report photos:
  // real image types only, EXIF / GPS stripped, content-hash names, durable copy in the database).
  mod.get(
    '/group',
    requirePerm('site.group'),
    wrap(async (_req, res) => {
      const g = await groupSite.get();
      res.json({ content: g?.content ?? null, updatedAt: g?.updatedAt ?? 0, updatedBy: g?.updatedBy ?? null });
    }),
  );
  mod.put(
    '/group',
    requirePerm('site.group'),
    wrap(async (req, res) => {
      const content = groupSchema.parse(req.body);
      const g = await groupSite.set(content, actor(req));
      await store.audit.log(actor(req), 'group.update', null, { members: content.members.length, photos: content.photos.length, activities: content.activities.length, video: !!content.video.url }, req.ip ?? null);
      res.json({ content: g.content, updatedAt: g.updatedAt, updatedBy: g.updatedBy });
    }),
  );
  // The /info page as one HTML file that opens from a disk or an e-mail: the page built at deploy time (web/dist/info-export.tpl.html)
  // with the SAVED content and the metro list baked in, and the uploaded photos folded in as data: addresses.
  mod.get(
    '/group/export',
    requirePerm('site.group'),
    limiter(60_000, 10),
    wrap(async (_req, res) => {
      let tpl: string;
      try {
        tpl = await fs.promises.readFile(path.join(config.webDist, 'info-export.tpl.html'), 'utf8');
      } catch {
        return res.status(404).json({ error: 'The export template is not part of this build.' });
      }
      const html = await infoExportHtml(tpl, METRO_PROJECTS);
      res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': 'attachment; filename="hlsg-info.html"', 'Cache-Control': 'no-store' });
      res.send(html);
    }),
  );
  mod.post(
    '/group/photo',
    requirePerm('site.group'),
    limiter(60_000, 30),
    upload.single('photo'),
    wrap(async (req, res) => {
      const f = req.file;
      if (!f) return res.status(400).json({ error: langOf(req) === 'en' ? 'No photo' : 'Chưa chọn ảnh' });
      let stored;
      try {
        stored = validateAndStore([{ buffer: f.buffer, size: f.size }]);
      } catch (err) {
        const m = (err as { msg?: { vi: string; en: string } }).msg;
        if (!m) throw err;
        return res.status(400).json({ error: pick(langOf(req), m) });
      }
      await persistPhotos(stored);
      await store.audit.log(actor(req), 'group.photo', null, { url: stored[0].url }, req.ip ?? null);
      res.status(201).json({ url: stored[0].url });
    }),
  );

  mod.put(
    '/site',
    requirePerm('site.maintenance'),
    wrap(async (req, res) => {
      const b = z.object({ devtoolsGuard: z.boolean().optional(), cityCameras: z.boolean().optional() }).strict().parse(req.body);
      const s = await siteSettings.set(b);
      await store.audit.log(actor(req), 'site.settings', null, b, req.ip ?? null);
      res.json(s);
    }),
  );
  mod.get('/maintenance', requirePerm('site.maintenance'), (_req, res) => res.json(maintenance.state));
  mod.put(
    '/maintenance',
    requirePerm('site.maintenance'),
    wrap(async (req, res) => {
      const b = z
        .object({ on: z.boolean(), message: z.string().max(500).nullish(), until: z.number().int().positive().nullish() })
        .strict()
        .parse(req.body);
      const s = await maintenance.set({ on: b.on, message: b.message ?? null, until: b.until ?? null, by: actor(req) });
      await store.audit.log(actor(req), b.on ? 'maintenance.on' : 'maintenance.off', null, { message: s.message, until: s.until }, req.ip ?? null);
      res.json(s);
    }),
  );

  mod.get('/end-of-life', requirePerm('site.maintenance'), (_req, res) => res.json(endOfLife.state));
  mod.put(
    '/end-of-life',
    requirePerm('site.maintenance'),
    wrap(async (req, res) => {
      const b = z.object({ on: z.boolean(), message: z.string().max(500).nullish() }).strict().parse(req.body);
      const s = await endOfLife.set({ on: b.on, message: b.message ?? null, by: actor(req) });
      await store.audit.log(actor(req), b.on ? 'endOfLife.on' : 'endOfLife.off', null, { message: s.message }, req.ip ?? null);
      res.json(s);
    }),
  );

  // Places for search that OpenStreetMap lacks or names differently (e.g. a third campus): shown first in results.
  const readPlaces = async () => {
    const v = await store.settings.get('customPlaces');
    return Array.isArray(v) ? (v as CustomPlace[]) : [];
  };
  mod.get('/places', requirePerm('places.manage'), wrap(async (_req, res) => res.json({ places: await readPlaces() })));
  mod.post(
    '/places',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const b = z
        .object({
          name: z.string().trim().min(2).max(160),
          alt: z.array(z.string().trim().min(1).max(160)).max(10).optional(),
          address: z.string().trim().max(200).optional(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
        })
        .strict()
        .parse(req.body);
      if (!inRegion(b.lat, b.lng)) return res.status(422).json({ error: pick(langOf(req), MSG.outsideRegion), code: 'OUTSIDE_REGION' });
      const list = await readPlaces();
      if (list.length >= 2000) return res.status(409).json({ error: 'Too many places' });
      const place: CustomPlace = { id: crypto.randomUUID(), ...b, alt: b.alt?.filter(Boolean) };
      await store.settings.set('customPlaces', [...list, place]);
      addCustomPlace(place);
      await store.audit.log(actor(req), 'place.add', place.id, { name: place.name }, req.ip ?? null);
      res.status(201).json({ place });
    }),
  );
  mod.get(
    '/place-suggestions',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const status = String(req.query.status ?? 'pending');
      const list = (await readSuggestions()).filter((s) => status === 'all' || s.status === status).slice(0, 300);
      // moderators see a short device tag only, like on reports
      res.json({ suggestions: list.map((s) => ({ ...s, deviceId: s.deviceId.slice(0, 8) })) });
    }),
  );
  mod.post(
    '/place-suggestions/:id/decision',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const b = z
        .object({
          decision: z.enum(['approve', 'reject']),
          patch: z
            .object({
              name: z.string().trim().min(2).max(160).optional(),
              address: z.string().trim().max(200).optional(),
              alt: z.array(z.string().trim().min(1).max(160)).max(10).optional(),
              lat: z.number().min(-90).max(90).optional(),
              lng: z.number().min(-180).max(180).optional(),
            })
            .strict()
            .optional(),
        })
        .strict()
        .parse(req.body);
      try {
        const r = await decideSuggestion(String(req.params.id ?? ''), actor(req), b.decision, b.patch);
        await store.audit.log(actor(req), `place.suggestion.${b.decision}`, r.suggestion.id, { name: r.suggestion.name }, req.ip ?? null);
        res.json({ ...r, suggestion: { ...r.suggestion, deviceId: r.suggestion.deviceId.slice(0, 8) } });
      } catch (err) {
        if (!(err instanceof SuggestionError)) throw err;
        res.status(err.status).json({ error: err.status === 404 ? pick(langOf(req), MSG.notFound) : err.code, code: err.code });
      }
    }),
  );
  mod.delete(
    '/places/:id',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const id = String(req.params.id ?? '');
      const list = await readPlaces();
      const next = list.filter((p) => p.id !== id);
      if (next.length === list.length) return res.status(404).json({ error: pick(langOf(req), MSG.notFound) });
      await store.settings.set('customPlaces', next);
      setCustomPlaces(next);
      await store.audit.log(actor(req), 'place.remove', id, null, req.ip ?? null);
      res.json({ ok: true });
    }),
  );

  // Cameras added by moderators (one by one, or a pasted GeoJSON / "lat,lng,kind,maxspeed,name" list).
  const readCameras = async () => {
    const v = await store.settings.get('customCameras');
    return Array.isArray(v) ? (v as Camera[]) : [];
  };
  const CameraInput = z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      kind: z.enum(['speed', 'red_light', 'traffic']),
      maxspeed: z.number().int().min(5).max(150).nullish(),
      direction: z.number().min(0).max(360).nullish(),
      name: z.string().trim().max(120).optional(),
    })
    .strict();
  mod.get('/cameras', requirePerm('places.manage'), wrap(async (_req, res) => res.json({ cameras: await readCameras() })));
  mod.post(
    '/cameras',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const list = z.array(CameraInput).min(1).max(2000).parse(Array.isArray(req.body) ? req.body : [req.body]);
      const ok = list.filter((c) => inRegion(c.lat, c.lng));
      const prev = await readCameras();
      const added: Camera[] = ok.map((c) => ({ ...c, id: crypto.randomUUID(), source: 'trackerrt' as const }));
      const next = [...prev, ...added].slice(-5000);
      await store.settings.set('customCameras', next);
      setCustomCameras(next);
      await store.audit.log(actor(req), 'camera.add', null, { count: added.length }, req.ip ?? null);
      res.status(201).json({ added: added.length, skipped: list.length - ok.length });
    }),
  );
  mod.delete(
    '/cameras/:id',
    requirePerm('places.manage'),
    wrap(async (req, res) => {
      const id = String(req.params.id ?? '');
      const prev = await readCameras();
      const next = prev.filter((c) => c.id !== id);
      if (next.length === prev.length) return res.status(404).json({ error: pick(langOf(req), MSG.notFound) });
      await store.settings.set('customCameras', next);
      setCustomCameras(next);
      await store.audit.log(actor(req), 'camera.remove', id, null, req.ip ?? null);
      res.json({ ok: true });
    }),
  );

  r.use('/mod', mod);

  r.use((req, res) => res.status(404).json({ error: pick(langOf(req), MSG.notFound) }));

  // Error handler: consistent JSON errors, no stack traces or internals leaked to clients.
  r.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const lang = langOf(req);
    if (err instanceof HttpError) return res.status(err.status).json({ error: pick(lang, err.msg) });
    if (err instanceof z.ZodError) {
      const fields = [...new Set(err.issues.map((i) => i.path.join('.')).filter(Boolean))].slice(0, 3).join(', ');
      return res.status(400).json({ error: `${pick(lang, MSG.badData)}${fields ? ` (${fields})` : ''}`, details: err.issues.slice(0, 5) });
    }
    if (err instanceof multer.MulterError) return res.status(400).json({ error: `${lang === 'en' ? 'Upload error' : 'Lỗi tải ảnh'}: ${err.code}` });
    // a cut-off or malformed upload (busboy, under multer): the client's fault, not a server error
    if (err instanceof Error && /^(Unexpected end of (form|file)|Malformed part header|Multipart: Boundary not found)/.test(err.message))
      return res.status(400).json({ error: `${lang === 'en' ? 'Upload error' : 'Lỗi tải ảnh'}: ${err.message}` });
    if (err instanceof SyntaxError) return res.status(400).json({ error: pick(lang, MSG.badJson) });
    console.error('[api]', err);
    res.status(500).json({ error: pick(lang, MSG.server) });
  });

  return r;
}
