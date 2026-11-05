// TrackerRT service worker: faster starts and fewer downloads, never stale data.
// - built app files (/assets/*, hashed names): from the cache, downloaded once
// - icons (/icon.svg, /ios/*, same names across versions): network first, the cached copy only when offline, so a new
//   logo shows up on the next visit
// - map tiles (OpenFreeMap vector tiles, fonts, sprites): cache first, refreshed in the background, at most ~600 kept
// - pages: network first (always the newest build, with navigation preload), the cached page only when offline
// - /api, /socket.io, uploads: never cached (live traffic and reports must be fresh)
// v2: drops the icons v1 kept forever (the old logo)
const APP = 'trt-app-v2';
const TILES = 'trt-tiles-v1';
const MAX_TILES = 600;
const TILE_HOSTS = ['tiles.openfreemap.org'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (![APP, TILES].includes(key)) await caches.delete(key);
      // the page request leaves at once instead of waiting for this worker to wake up
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

/** Only real, readable responses are kept (opaque cross-site images would bloat the storage quota). */
const cacheable = (res) => res && res.ok && (res.type === 'basic' || res.type === 'cors');

/** Copied right away: once the response is handed to the page its body is taken, and a later copy would fail. */
function keep(key, res) {
  const copy = res.clone();
  caches.open(APP).then((c) => c.put(key, copy));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (/^\/(api|socket\.io|uploads)\b/.test(url.pathname) || url.pathname === '/version.json' || url.pathname === '/sw.js') return;
    if (url.pathname.startsWith('/ios/') || url.pathname === '/icon.svg') {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (cacheable(res)) keep(req, res);
            return res;
          })
          .catch(async () => (await caches.match(req)) || Response.error()),
      );
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.open(APP).then(async (cache) => {
          const hit = await cache.match(req);
          if (hit) return hit;
          const res = await fetch(req);
          if (cacheable(res)) cache.put(req, res.clone());
          return res;
        }),
      );
      return;
    }
    if (req.mode === 'navigate') {
      event.respondWith(
        (async () => {
          try {
            const res = (await event.preloadResponse) || (await fetch(req));
            if (cacheable(res) && url.pathname === '/') keep('/', res);
            return res;
          } catch {
            return (await caches.match(req)) || (await caches.match('/')) || Response.error();
          }
        })(),
      );
    }
    return;
  }

  if (TILE_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(TILES).then(async (cache) => {
        const hit = await cache.match(req);
        const refresh = fetch(req)
          .then((res) => {
            if (cacheable(res)) cache.put(req, res.clone()).then(() => trim(TILES, MAX_TILES));
            return res;
          })
          .catch(() => hit);
        return hit || refresh;
      }),
    );
  }
});
