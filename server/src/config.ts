import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

for (const candidate of [path.join(SERVER_ROOT, '.env'), path.resolve(SERVER_ROOT, '..', '.env')]) {
  if (fs.existsSync(candidate)) {
    try {
      process.loadEnvFile(candidate);
    } catch {
      /* ignore malformed env file */
    }
    break;
  }
}

/** Empty values in .env (e.g. `OVERPASS_URLS=`) fall back to the default instead of overriding it. */
const env = (k: string, d = '') => {
  const v = process.env[k]?.trim();
  return v ? v : d;
};
const num = (k: string, d: number) => {
  const raw = process.env[k]?.trim();
  const v = Number(raw);
  return raw && Number.isFinite(v) ? v : d;
};

function parseModTokens(raw: string): Map<string, string> {
  // MOD_TOKENS="alice:longtoken1,bob:longtoken2" -> token => name
  const map = new Map<string, string>();
  for (const part of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const idx = part.indexOf(':');
    if (idx > 0) map.set(part.slice(idx + 1), part.slice(0, idx));
    else map.set(part, 'mod');
  }
  return map;
}

const dataDir = path.resolve(SERVER_ROOT, env('DATA_DIR', 'data'));

export const config = {
  port: num('PORT', 8080),
  host: env('HOST', '0.0.0.0'),
  publicUrl: env('PUBLIC_URL', ''),
  corsOrigins: env('CORS_ORIGINS', '*'),
  dataDir,
  dbPath: path.join(dataDir, 'trackerrt.db'),
  uploadDir: path.join(dataDir, 'uploads'),
  graphCacheDir: path.join(dataDir, 'graph-cache'),
  webDist: path.resolve(SERVER_ROOT, env('WEB_DIST', '../web/dist')),
  /** Flutter web build of the cross-platform app, served under /app/ (build with --base-href /app/). */
  flutterWebDist: path.resolve(SERVER_ROOT, env('FLUTTER_WEB_DIST', '../app/build/web')),

  modTokens: parseModTokens(env('MOD_TOKENS', '')),

  anthropicModel: env('ANTHROPIC_MODEL', 'claude-opus-5-5'),
  aiEnabled: env('AI_REVIEW', 'on') !== 'off',
  aiEffort: env('AI_EFFORT', 'high') as 'low' | 'medium' | 'high' | 'xhigh' | 'max',

  mapboxToken: env('MAPBOX_TOKEN'),
  googleMapsKey: env('GOOGLE_MAPS_KEY'),
  goongApiKey: env('GOONG_API_KEY'),
  goongTileUrl: env('GOONG_TILE_URL'),
  map4dKey: env('MAP4D_KEY'),
  map4dTileUrl: env('MAP4D_TILE_URL'),

  overpassUrls: env(
    'OVERPASS_URLS',
    'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  nominatimUrl: env('NOMINATIM_URL', 'https://nominatim.openstreetmap.org'),
  userAgent: env('USER_AGENT', 'TrackerRT/1.0 (self-hosted; contact admin)'),

  /** Preload graph for this bbox (w,s,e,n). Default: central Ho Chi Minh City. */
  preloadBbox: env('PRELOAD_BBOX', '106.60,10.72,106.78,10.86'),
  graphTileDeg: num('GRAPH_TILE_DEG', 0.05),
  maxLoadedTiles: num('MAX_LOADED_TILES', 120),
  // HCMC after the 2025 merger spans ~150 km (Dau Tieng – Ho Tram); Con Dao is an island (no road link).
  maxRouteKm: num('MAX_ROUTE_KM', 120),

  /** Each live app user represents ~N real vehicles when estimating road load (BPR function). */
  crowdScale: num('CROWD_SCALE', 15),
  navSessionTtlMs: num('NAV_SESSION_TTL_SEC', 900) * 1000,

  /** Re-download loaded OSM road tiles older than this so new/changed streets appear without a restart. */
  graphRefreshHours: num('GRAPH_REFRESH_HOURS', 24),
  appVersion: env('APP_VERSION', '1.0.0'),
  /** Clients older than this are told to update (app stores / reload). */
  minClientVersion: env('MIN_CLIENT_VERSION', '1.0.0'),

  maxPhotos: 4,
  maxPhotoBytes: 8 * 1024 * 1024,
};

for (const dir of [config.dataDir, config.uploadDir, config.graphCacheDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const aiConfigured = () =>
  config.aiEnabled && Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
