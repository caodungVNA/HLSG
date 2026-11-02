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
  // values pasted into a hosting panel sometimes keep their quotes: "abc" -> abc
  const v = process.env[k]?.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return v ? v : d;
};
const num = (k: string, d: number) => {
  const raw = process.env[k]?.trim();
  const v = Number(raw);
  return raw && Number.isFinite(v) ? v : d;
};

const dataDir = path.resolve(SERVER_ROOT, env('DATA_DIR', 'data'));

export const config = {
  port: num('PORT', 8080),
  host: env('HOST', '0.0.0.0'),
  publicUrl: env('PUBLIC_URL', ''),
  /** Extra browser origins allowed to call the API (comma-separated). Empty = same-origin only (most secure). */
  corsOrigins: env('CORS_ORIGINS', '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  dataDir,
  dbPath: path.join(dataDir, 'trackerrt.db'),
  uploadDir: path.join(dataDir, 'uploads'),
  graphCacheDir: path.join(dataDir, 'graph-cache'),
  /** Read-only road data bundled with the deploy (built in CI from the Geofabrik extract): instant routing on a fresh server. */
  graphSeedDir: path.resolve(SERVER_ROOT, env('GRAPH_SEED_DIR', 'graph-seed')),
  webDist: path.resolve(SERVER_ROOT, env('WEB_DIST', '../web/dist')),
  /** Flutter web build of the cross-platform app, served under /app/ (build with --base-href /app/). */
  flutterWebDist: path.resolve(SERVER_ROOT, env('FLUTTER_WEB_DIST', '../app/build/web')),

  /** MongoDB connection string (e.g. the MatBao hosted MongoDB). Empty = SQLite in DATA_DIR. */
  mongoUri: env('MONGODB_URI'),
  mongoDb: env('MONGODB_DB', 'trackerrt'),
  /** 32-byte key (hex/base64) encrypting 2FA secrets at rest. Auto-generated into DATA_DIR if unset. */
  secretKey: env('SECRET_KEY'),
  /** Force Secure cookies / HSTS even if TLS is terminated by a proxy that does not send X-Forwarded-Proto. */
  forceHttps: env('FORCE_HTTPS', '') === 'true',
  sessionIdleMinutes: num('SESSION_IDLE_MINUTES', 30),
  /** Optional owner bootstrap from the hosting environment: username + scrypt hash (never a plain password). */
  ownerUsername: env('OWNER_USERNAME'),
  ownerPasswordHash: env('OWNER_PASSWORD_HASH'),
  /** Team size: one owner plus this many moderators. */
  maxModerators: num('MAX_MODERATORS', 4),
  /** Avatar storage limits (MongoDB GridFS / SQLite). */
  avatarMaxBytes: num('AVATAR_MAX_KB', 300) * 1024,
  avatarKeepPerUser: num('AVATAR_KEEP', 3),
  avatarQuotaBytes: num('AVATAR_QUOTA_MB', 20) * 1024 * 1024,
  sessionMaxHours: num('SESSION_MAX_HOURS', 12),

  /**
   * Free / low-cost alternative: any OpenAI-compatible vision endpoint. Default: Google Gemini (free key from
   * aistudio.google.com). When AI_API_KEY is set it is used instead of Anthropic.
   */
  aiApiKey: env('AI_API_KEY'),
  aiBaseUrl: env('AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai'),
  aiModel: env('AI_MODEL', 'auto'),
  aiVerifierModel: env('AI_VERIFIER_MODEL', env('AI_MODEL', 'auto')),
  anthropicModel: env('ANTHROPIC_MODEL', 'claude-opus-5-5'),
  /** Model for the second, adversarial check (runs only on auto-approve candidates). Defaults to ANTHROPIC_MODEL. */
  anthropicVerifierModel: env('ANTHROPIC_VERIFIER_MODEL', env('ANTHROPIC_MODEL', 'claude-opus-5-5')),
  /** Thinking budget of the OpenAI-compatible model (Gemini: none/minimal/low/medium/high; "off" = do not send). */
  aiReasoning: env('AI_REASONING', 'low'),
  aiEnabled: env('AI_REVIEW', 'on') !== 'off',
  aiEffort: env('AI_EFFORT', 'high') as 'low' | 'medium' | 'high' | 'xhigh' | 'max',

  /** Google OAuth client id (Sign in with Google) for contributor accounts; empty = sign-in hidden. Public, not a secret. */
  googleClientId: env('GOOGLE_CLIENT_ID'),
  mapboxToken: env('MAPBOX_TOKEN'),
  googleMapsKey: env('GOOGLE_MAPS_KEY'),
  /** TomTom Traffic Flow tiles (live congestion colours). Free developer tier available at developer.tomtom.com. */
  tomtomKey: env('TOMTOM_API_KEY'),
  /** Max TomTom Flow Segment Data calls per day (free tier allows 2,500); map tiles are not counted. */
  tomtomDailyLimit: num('TOMTOM_DAILY_LIMIT', 2000),
  /** Official road-works GeoJSON feed (Department of Transport / MAUR), polled every 30 minutes when set. */
  officialFeedUrl: env('OFFICIAL_FEED_URL'),
  /** Official traffic-camera list (GeoJSON points), imported every 6 hours when set. */
  camerasFeedUrl: env('CAMERAS_FEED_URL'),
  goongApiKey: env('GOONG_API_KEY'),
  /** Vietmap Maps API "services" key (maps.vietmap.vn): extra Vietnamese search + reverse geocoding. Empty = off. */
  vietmapKey: env('VIETMAP_API_KEY'),
  /** Vietmap calls per day (a search = 1 autocomplete + up to 3 place lookups); keeps the free quota. */
  vietmapDailyLimit: num('VIETMAP_DAILY_LIMIT', 1000),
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
  /** Photon geocoder (free, OpenStreetMap): shops, buildings and exact house numbers missing offline. Empty = off. */
  photonUrl: env('PHOTON_URL', 'https://photon.komoot.io'),
  /** Esri World Geocoding (commercial POI data, anonymous use allowed without storing results). Empty = off. */
  esriGeocodeUrl: env('ESRI_GEOCODE_URL', 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer'),
  userAgent: env('USER_AGENT', 'TrackerRT/1.0 (self-hosted; contact admin)'),

  /** Preload graph for this bbox (w,s,e,n). Default: central Ho Chi Minh City. */
  preloadBbox: env('PRELOAD_BBOX', '106.55,10.68,106.86,10.92'),
  /**
   * After the preload, every street of this wider box (w,s,e,n; from the bundled seed, never Overpass) loads in the
   * background and stays: mainland HCMC with Binh Duong and Vung Tau, plus Bien Hoa / Long An / Tay Ninh around it, so
   * long trips never wait for road data. ~500k road segments, ~0.5 GB; skipped when Node's heap is below
   * PREWARM_MIN_HEAP_MB. Empty = off.
   */
  prewarmBbox: env('PREWARM_BBOX', '106.30,10.30,107.45,11.30'),
  prewarmMinHeapMb: num('PREWARM_MIN_HEAP_MB', 900),
  graphTileDeg: num('GRAPH_TILE_DEG', 0.05),
  maxLoadedTiles: num('MAX_LOADED_TILES', 120),
  // HCMC after the 2025 merger spans ~150 km (Dau Tieng – Ho Tram); Con Dao is an island (no road link).
  maxRouteKm: num('MAX_ROUTE_KM', 120),

  /** Each live app user represents ~N real vehicles when estimating road load (BPR function). */
  crowdScale: num('CROWD_SCALE', 15),
  navSessionTtlMs: num('NAV_SESSION_TTL_SEC', 900) * 1000,

  /** Re-download loaded OSM road tiles older than this so new/changed streets appear without a restart. */
  graphRefreshHours: num('GRAPH_REFRESH_HOURS', 24),
  appVersion: env('APP_VERSION', '1.0.34'),
  /** Clients older than this are told to update (app stores / reload). */
  minClientVersion: env('MIN_CLIENT_VERSION', '1.0.0'),

  maxPhotos: 4,
  maxPhotoBytes: 8 * 1024 * 1024,
};

for (const dir of [config.dataDir, config.uploadDir, config.graphCacheDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

/** Which AI reviews reports: an OpenAI-compatible endpoint (e.g. free Gemini) when AI_API_KEY is set, else Anthropic. */
export const aiProvider = (): 'compat' | 'anthropic' | null =>
  !config.aiEnabled
    ? null
    : config.aiApiKey
      ? 'compat'
      : process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN
        ? 'anthropic'
        : null;
export const aiConfigured = () => aiProvider() !== null;
