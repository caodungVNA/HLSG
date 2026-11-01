import { config } from './config.js';
import { REGION } from './region.js';
import { tomtomBudgetLeft, tomtomEnabled, tomtomSpend } from './routing/live-sources.js';
import { areaName, cleanQuery, expandAcronyms, normalize, parseHouseNumber, learnedSnapshot, learnPlaces, searchPlacesInfo, setLearnedPlaces, type LearnedPlace } from './search.js';

export interface TileProvider {
  id: string;
  name: string;
  /** English name (the UI shows the name in the user's language) */
  nameEn?: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string[];
  tileSize?: number;
  zoomOffset?: number;
  /** Render with a dark-mode filter on the client (for providers without a native dark style). */
  dark?: boolean;
  /** 'satellite' providers are imagery; clients draw `labels` (streets + names) on top of them. */
  kind?: 'map' | 'satellite';
  labels?: string[];
}

/** Live traffic drawn by a third party, shown as a transparent overlay on top of any base map. */
export interface TrafficOverlay {
  id: string;
  name: string;
  url: string;
  attribution: string;
  maxZoom: number;
  opacity?: number;
}

const googleSessions = new Map<string, { token: string; expiry: number }>();

/** Google Map Tiles API session (one per map type / layer combination), renewed an hour before it expires. */
async function googleTileSession(variant: 'roadmap' | 'satellite' | 'traffic'): Promise<string | null> {
  if (!config.googleMapsKey) return null;
  const cached = googleSessions.get(variant);
  if (cached && cached.expiry > Date.now() + 3_600_000) return cached.token;
  const body =
    variant === 'traffic'
      ? { mapType: 'roadmap', language: 'vi-VN', region: 'VN', layerTypes: ['layerTraffic'], overlay: true }
      : { mapType: variant, language: 'vi-VN', region: 'VN', ...(variant === 'satellite' ? { layerTypes: ['layerRoadmap'] } : {}) };
  try {
    const res = await fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(config.googleMapsKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = (await res.json()) as { session: string; expiry: string };
    googleSessions.set(variant, { token: j.session, expiry: Number(j.expiry) * 1000 });
    return j.session;
  } catch (err) {
    console.warn(`[maps] Google Map Tiles ${variant} session failed:`, (err as Error).message);
    return null;
  }
}

// Streets only: Esri's "boundaries and places" layer still shows the districts abolished on 1 July 2025.
const ESRI_LABELS = ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'];

/** Live traffic layers from providers that publish them (keys configured on the server). */
/**
 * Vector base maps (OpenFreeMap: OpenStreetMap data refreshed weekly, so the 2025 wards; no key). Text is drawn on
 * the device, so street names stay sharp on every screen and zoom. Sent separately from `providers` so apps that
 * only draw raster tiles never pick them.
 */
export function vectorStyles() {
  return [
    { id: 'ofm-light', name: 'Bản đồ sáng (sắc nét)', nameEn: 'Light map (sharp)', style: 'https://tiles.openfreemap.org/styles/positron', theme: 'light', attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap contributors' },
    { id: 'ofm-dark', name: 'Bản đồ tối (sắc nét)', nameEn: 'Dark map (sharp)', style: 'https://tiles.openfreemap.org/styles/dark', theme: 'dark', attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap contributors' },
  ];
}

export async function trafficOverlays(): Promise<TrafficOverlay[]> {
  const list: TrafficOverlay[] = [];
  const gs = await googleTileSession('traffic');
  if (gs) {
    list.push({
      id: 'google-traffic',
      name: 'Google Maps – giao thông trực tiếp',
      url: `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${gs}&key=${config.googleMapsKey}`,
      attribution: '© Google',
      maxZoom: 22,
    });
  }
  if (config.tomtomKey) {
    // "relative0": colour = current speed relative to free flow (green / orange / red), transparent elsewhere.
    list.push({
      id: 'tomtom-traffic',
      name: 'TomTom – giao thông trực tiếp',
      url: `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${config.tomtomKey}&tileSize=256`,
      attribution: '© TomTom',
      maxZoom: 22,
      opacity: 0.85,
    });
  }
  return list;
}

/** Tile providers available to clients. API keys are only exposed for providers whose tiles require them client-side. */
export async function tileProviders(): Promise<TileProvider[]> {
  // Key-free defaults. For heavy production traffic, point OSM_TILE_URL at your own tile server or a paid CDN
  // (the public OSM tile servers have a fair-use policy).
  const osmUrl = process.env.OSM_TILE_URL?.trim() || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const list: TileProvider[] = [
    {
      // OpenStreetMap is already drawn with the 2025 city map (new wards, no districts); Esri labels are older.
      id: 'osm',
      name: 'Bản đồ sáng (OpenStreetMap)',
      nameEn: 'Light map (OpenStreetMap)',
      url: osmUrl,
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    },
    {
      id: 'osm-dark',
      name: 'Bản đồ tối (OpenStreetMap)',
      nameEn: 'Dark map (OpenStreetMap)',
      url: osmUrl,
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
      dark: true,
    },
    {
      id: 'osm-hot',
      name: 'OpenStreetMap nhân đạo (HOT)',
      nameEn: 'OpenStreetMap Humanitarian',
      url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      subdomains: ['a', 'b', 'c'],
      attribution: '© OpenStreetMap contributors, Tiles © HOT / OSM France',
      maxZoom: 19,
    },
    {
      // Esri World Imagery: free, updated continuously (Maxar / Vantor, Airbus…), sub-metre in Vietnamese cities.
      id: 'esri-satellite',
      name: 'Vệ tinh (Esri World Imagery)',
      nameEn: 'Satellite (Esri World Imagery)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Ảnh vệ tinh © Esri, Maxar, Earthstar Geographics, cộng đồng GIS',
      maxZoom: 19,
      kind: 'satellite',
      labels: ESRI_LABELS,
    },
  ];
  if (process.env.CARTO_TILE_URL) {
    list.push({ id: 'carto', name: 'CARTO', url: process.env.CARTO_TILE_URL, attribution: '© OpenStreetMap © CARTO', maxZoom: 20 });
  }
  if (config.mapboxToken) {
    list.push({
      id: 'mapbox',
      name: 'Mapbox Streets',
      url: `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${config.mapboxToken}`,
      attribution: '© Mapbox © OpenStreetMap',
      maxZoom: 22,
      tileSize: 512,
      zoomOffset: -1,
    });
    list.push({
      id: 'mapbox-traffic',
      name: 'Mapbox Navigation (ngày)',
      url: `https://api.mapbox.com/styles/v1/mapbox/navigation-day-v1/tiles/512/{z}/{x}/{y}@2x?access_token=${config.mapboxToken}`,
      attribution: '© Mapbox © OpenStreetMap',
      maxZoom: 22,
      tileSize: 512,
      zoomOffset: -1,
    });
  }
  if (config.mapboxToken) {
    list.push({
      id: 'mapbox-satellite',
      name: 'Vệ tinh (Mapbox)',
      url: `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${config.mapboxToken}`,
      attribution: '© Mapbox © Maxar © OpenStreetMap',
      maxZoom: 22,
      tileSize: 512,
      zoomOffset: -1,
      kind: 'satellite',
    });
  }
  const gs = await googleTileSession('roadmap');
  if (gs) {
    list.push({
      id: 'google',
      name: 'Google Maps',
      url: `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${gs}&key=${config.googleMapsKey}`,
      attribution: '© Google',
      maxZoom: 22,
    });
  }
  const gsat = await googleTileSession('satellite');
  if (gsat) {
    // Google's imagery is usually the most recent available for Ho Chi Minh City; labels are baked in (layerRoadmap).
    list.push({
      id: 'google-satellite',
      name: 'Vệ tinh (Google)',
      url: `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${gsat}&key=${config.googleMapsKey}`,
      attribution: '© Google',
      maxZoom: 22,
      kind: 'satellite',
    });
  }
  if (config.goongTileUrl) {
    list.push({
      id: 'goong',
      name: 'Goong Maps',
      url: config.goongTileUrl.replace('{key}', config.goongApiKey),
      attribution: '© Goong © OpenStreetMap',
      maxZoom: 20,
    });
  }
  if (config.map4dTileUrl) {
    list.push({
      id: 'map4d',
      name: 'Map4D',
      url: config.map4dTileUrl.replace('{key}', config.map4dKey),
      attribution: '© Map4D (IOTLink)',
      maxZoom: 20,
    });
  }
  return list;
}

export interface Place {
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: string;
}

const geoCache = new Map<string, { at: number; data: Place[] }>();
const GEO_TTL = 60 * 60_000; // places don't move: an hour of cache keeps repeated searches instant
let lastNominatim = 0;

async function cached(key: string, fn: () => Promise<Place[]>): Promise<Place[]> {
  const hit = geoCache.get(key);
  if (hit && Date.now() - hit.at < GEO_TTL) return hit.data;
  const data = await fn();
  geoCache.set(key, { at: Date.now(), data });
  if (geoCache.size > 2000) geoCache.delete(geoCache.keys().next().value!);
  return data;
}

async function getJson<T>(url: string, headers: Record<string, string> = {}, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, { headers: { 'User-Agent': config.userAgent, ...headers }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function goongSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const loc = lat !== undefined && lng !== undefined ? `&location=${lat},${lng}` : '';
  const auto = await getJson<{ predictions?: { description: string; place_id: string; structured_formatting?: { main_text: string } }[] }>(
    `https://rsapi.goong.io/Place/AutoComplete?api_key=${config.goongApiKey}&input=${encodeURIComponent(q)}&limit=6${loc}`,
  );
  const preds = (auto.predictions ?? []).slice(0, 6);
  const details = await Promise.all(
    preds.map((p) =>
      getJson<{ result?: { geometry?: { location?: { lat: number; lng: number } } } }>(
        `https://rsapi.goong.io/Place/Detail?api_key=${config.goongApiKey}&place_id=${encodeURIComponent(p.place_id)}`,
      ).catch(() => null),
    ),
  );
  const out: Place[] = [];
  preds.forEach((p, i) => {
    const l = details[i]?.result?.geometry?.location;
    if (l) out.push({ name: p.structured_formatting?.main_text ?? p.description, address: p.description, lat: l.lat, lng: l.lng, source: 'goong' });
  });
  return out;
}

/**
 * Vietmap Maps API v4 (Vietnamese map data, 2025 two-tier addresses): autocomplete gives names and a ref_id, the place
 * lookup gives the coordinates, done for the first 3 hits only. A daily call budget keeps it inside the free quota;
 * like Esri, its answers are not kept as learned places.
 */
const VIETMAP = 'https://maps.vietmap.vn/api';
const vietmapUse = { day: '', calls: 0 };
function vietmapTake(n: number): boolean {
  const day = new Date().toISOString().slice(0, 10);
  if (vietmapUse.day !== day) Object.assign(vietmapUse, { day, calls: 0 });
  if (vietmapUse.calls + n > config.vietmapDailyLimit) return false;
  vietmapUse.calls += n;
  return true;
}
export const vietmapStatus = () => ({ enabled: !!config.vietmapKey, usedToday: vietmapUse.calls, limit: config.vietmapDailyLimit });

async function vietmapSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  if (!vietmapTake(1)) return [];
  const key = encodeURIComponent(config.vietmapKey);
  const focus = lat !== undefined && lng !== undefined ? `&focus=${lat},${lng}` : '';
  const hits = await getJson<{ ref_id: string; name?: string; display?: string; address?: string }[]>(
    `${VIETMAP}/autocomplete/v4?apikey=${key}&text=${encodeURIComponent(q)}&display_type=1${focus}`,
    {},
    2200,
  );
  const top = (Array.isArray(hits) ? hits : []).filter((h) => h.ref_id).slice(0, 3);
  if (!top.length || !vietmapTake(top.length)) return [];
  const details = await Promise.all(
    top.map((h) =>
      getJson<{ lat?: number; lng?: number; name?: string; display?: string; address?: string }>(`${VIETMAP}/place/v4?apikey=${key}&refid=${encodeURIComponent(h.ref_id)}`, {}, 2200).catch(
        () => null,
      ),
    ),
  );
  const out: Place[] = [];
  top.forEach((h, i) => {
    const d = details[i];
    if (typeof d?.lat !== 'number' || typeof d?.lng !== 'number') return;
    const name = (h.name || d.name || h.display || '').trim();
    if (!name) return;
    out.push({ name, address: (h.address || d.address || '').trim(), lat: d.lat, lng: d.lng, source: 'vietmap' });
  });
  return out;
}

async function vietmapReverse(lat: number, lng: number): Promise<Place | null> {
  if (!config.vietmapKey || !vietmapTake(1)) return null;
  const j = await getJson<{ name?: string; display?: string; address?: string }[]>(
    `${VIETMAP}/reverse/v4?apikey=${encodeURIComponent(config.vietmapKey)}&lat=${lat}&lng=${lng}&display_type=1`,
    {},
    2500,
  );
  const r = Array.isArray(j) ? j[0] : null;
  const name = (r?.name || r?.display?.split(',')[0] || '').trim();
  return r && name ? { name, address: (r.display || r.address || '').trim(), lat, lng, source: 'vietmap' } : null;
}

async function mapboxSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const prox = lat !== undefined && lng !== undefined ? `&proximity=${lng},${lat}` : '';
  const j = await getJson<{ features?: { text: string; place_name: string; center: [number, number] }[] }>(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${config.mapboxToken}&country=vn&language=vi&limit=6${prox}`,
  );
  return (j.features ?? []).map((f) => ({ name: f.text, address: f.place_name, lat: f.center[1], lng: f.center[0], source: 'mapbox' }));
}

async function googleSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const bias = lat !== undefined && lng !== undefined ? `&location=${lat},${lng}&radius=30000` : '';
  const j = await getJson<{ results?: { name: string; formatted_address: string; geometry: { location: { lat: number; lng: number } } }[] }>(
    `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q)}&language=vi&region=vn&key=${config.googleMapsKey}${bias}`,
  );
  return (j.results ?? []).slice(0, 6).map((r) => ({
    name: r.name,
    address: r.formatted_address,
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    source: 'google',
  }));
}

async function nominatimSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  // Respect the public Nominatim policy (max 1 req/s); self-hosters can point NOMINATIM_URL elsewhere.
  const wait = lastNominatim + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatim = Date.now();
  // Restrict search to the service area (bounded viewbox = whole of Ho Chi Minh City).
  const b = REGION.bbox;
  void lat;
  void lng;
  const vb = `&viewbox=${b.w},${b.n},${b.e},${b.s}&bounded=1`;
  const j = await getJson<{ display_name: string; name?: string; lat: string; lon: string }[]>(
    `${config.nominatimUrl}/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=vn&accept-language=vi&limit=6${vb}`,
  );
  return j.map((r) => {
    const name = r.name || r.display_name.split(',')[0];
    return { name, address: shortAddress(r.display_name, name), lat: Number(r.lat), lng: Number(r.lon), source: 'osm' };
  });
}

/** "X, 12 Lê Lợi, Khu phố 4, Phường Bến Thành, Thành phố Hồ Chí Minh, 70000, Việt Nam" -> "12 Lê Lợi · Phường Bến Thành" */
function shortAddress(display: string, name: string): string {
  const parts = display
    .split(',')
    .map((x) => x.trim())
    .filter((x, i) => x && !(i === 0 && x === name))
    .filter((x) => !/^(việt nam|vietnam|thành phố hồ chí minh|ho chi minh city|\d{5,6})$/i.test(x) && !/^(khu phố|kp\.?|tổ)\s*\d+/i.test(x));
  return parts.slice(0, 3).join(' · ');
}

/**
 * Photon (komoot, OpenStreetMap data): free, no key, tolerant of missing diacritics and abbreviations, knows exact
 * house numbers and shops the offline index lacks, and already uses the new (2025) ward names.
 */
async function photonSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const b = REGION.bbox;
  const bias = lat !== undefined && lng !== undefined ? `&lat=${lat}&lon=${lng}` : '';
  const j = await getJson<{
    features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> }[];
  }>(`${config.photonUrl}/api?q=${encodeURIComponent(q)}&limit=8&bbox=${b.w},${b.s},${b.e},${b.n}${bias}`, {}, 2500);
  const out: Place[] = [];
  for (const f of j.features ?? []) {
    const p = f.properties;
    const [lo, la] = f.geometry.coordinates;
    if (la < b.s || la > b.n || lo < b.w || lo > b.e) continue;
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const name = p.name || street;
    if (!name) continue;
    // "227 Nguyễn Văn Cừ · Phường Chợ Quán" (the street part is left out when it is the name itself)
    const ward = p.district || p.locality || p.city;
    const address = [street !== name ? street : '', ward && ward !== name ? (/^(phường|xã|đặc khu)\s/i.test(ward) ? ward : `Phường ${ward}`) : '']
      .filter(Boolean)
      .join(' · ');
    out.push({ name, address, lat: la, lng: lo, source: p.housenumber ? 'osm-address' : 'osm' });
  }
  return out;
}

/**
 * TomTom Search (same key and free daily budget as the live traffic speeds): places, shops, apartment blocks and exact
 * house numbers across Vietnam – including many that OpenStreetMap lacks. A part of the budget is always kept for
 * live traffic.
 */
interface TomTomResult {
  type: string;
  poi?: { name?: string };
  address?: { streetNumber?: string; streetName?: string; municipalitySubdivision?: string; freeformAddress?: string };
  position?: { lat: number; lon: number };
}
async function tomtomSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  if (!tomtomEnabled() || tomtomBudgetLeft() < 300) return [];
  tomtomSpend();
  const b = REGION.bbox;
  const bias = lat !== undefined && lng !== undefined ? `&lat=${lat}&lon=${lng}` : '';
  const j = await getJson<{ results?: TomTomResult[] }>(
    `https://api.tomtom.com/search/2/search/${encodeURIComponent(q)}.json?key=${encodeURIComponent(config.tomtomKey)}&countrySet=VN&language=vi-VN&limit=8&topLeft=${b.n},${b.w}&btmRight=${b.s},${b.e}${bias}`,
    {},
    2500,
  );
  const out: Place[] = [];
  for (const r of j.results ?? []) {
    if (!r.position) continue;
    const a = r.address ?? {};
    const street = [a.streetNumber, a.streetName].filter(Boolean).join(' ');
    const isAddress = r.type === 'Point Address' || r.type === 'Address Range';
    const name = r.poi?.name || (isAddress ? street : a.streetName || a.freeformAddress?.split(',')[0]) || '';
    if (!name) continue;
    // the ward of the 2025 city map (TomTom may still use the abolished districts)
    const ward = areaName(r.position.lat, r.position.lon);
    const address = [street !== name ? street : '', ward ?? ''].filter(Boolean).join(' · ');
    out.push({ name, address, lat: r.position.lat, lng: r.position.lon, source: isAddress ? 'tomtom-address' : 'tomtom' });
  }
  return out;
}

/**
 * Esri World Geocoding: no key needed; strong on named places (towers, malls, apartment blocks, chains) where the open
 * data is thin. Anonymous use must not store results, so its answers are never kept as learned places.
 */
async function esriSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const b = REGION.bbox;
  const loc = lat !== undefined && lng !== undefined ? `&location=${lng},${lat}` : '';
  const j = await getJson<{
    candidates?: { score: number; location: { x: number; y: number }; attributes: Record<string, string | undefined> }[];
  }>(
    `${config.esriGeocodeUrl}/findAddressCandidates?f=json&SingleLine=${encodeURIComponent(q)}&maxLocations=8&countryCode=VNM&langCode=VI&outFields=PlaceName,Place_addr,Addr_type,StAddr&searchExtent=${b.w},${b.s},${b.e},${b.n}${loc}`,
    {},
    2500,
  );
  const out: Place[] = [];
  for (const c of j.candidates ?? []) {
    if (c.score < 75) continue;
    const { x: lo, y: la } = c.location;
    if (la < b.s || la > b.n || lo < b.w || lo > b.e) continue;
    const a = c.attributes;
    const type = a.Addr_type ?? '';
    const name = a.PlaceName || a.StAddr || (a.Place_addr ?? '').split(',')[0];
    if (!name) continue;
    const street = (a.Place_addr ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter((x) => x && x !== name && !/^(hồ chí minh|thành phố hồ chí minh|việt nam|\d{5,6}|(phường|quận|p\.|q\.)\s*\d+)$/i.test(x))[0];
    const ward = areaName(la, lo);
    out.push({
      name,
      address: [street, ward].filter(Boolean).join(' · '),
      lat: la,
      lng: lo,
      source: type === 'PointAddress' || type === 'Subaddress' ? 'esri-address' : 'esri',
    });
  }
  return out;
}

/** An answer at an exact house number (any geocoder). */
const isExact = (p: Place) => p.source.endsWith('-address');

/** Online answers, fastest useful first; never waits more than a few seconds in total. */
/** Per online geocoder: how it is doing (shown in /api/health). */
export const geocoderStats: Record<
  string,
  { ok: number; empty: number; failed: number; lastMs: number; lastError: string; streak: number; pausedUntil: number }
> = {};
/** A geocoder failing 3 times in a row is skipped for 10 minutes: every search would otherwise wait for its timeout. */
const geocoderUp = (name: string) => (geocoderStats[name]?.pausedUntil ?? 0) <= Date.now();
async function timed(name: string, run: () => Promise<Place[]>): Promise<Place[]> {
  const st = (geocoderStats[name] ??= { ok: 0, empty: 0, failed: 0, lastMs: 0, lastError: '', streak: 0, pausedUntil: 0 });
  const t0 = Date.now();
  try {
    const r = await run();
    st.lastMs = Date.now() - t0;
    st.streak = 0;
    if (r.length) st.ok++;
    else st.empty++;
    return r;
  } catch (err) {
    st.lastMs = Date.now() - t0;
    st.failed++;
    st.lastError = (err as Error).name === 'TimeoutError' ? 'timeout' : (err as Error).message.slice(0, 80);
    if (++st.streak >= 3) {
      st.pausedUntil = Date.now() + 10 * 60_000;
      st.streak = 0;
    }
    return [];
  }
}

/**
 * Ways of writing the query for online geocoders, best first: acronyms spelled out ("hagl" -> Hoàng Anh Gia Lai) and
 * abolished districts / numbered wards removed ("…, Phường 2, Quận 5" – OpenStreetMap uses the 2025 wards).
 */
function queryVariants(q: string): string[] {
  const expanded = expandAcronyms(q);
  const out = [expanded && cleanQuery(expanded), expanded, cleanQuery(q), q].filter((x): x is string => !!x && x.trim().length >= 2);
  return [...new Set(out.map((x) => x.trim()))].slice(0, 3);
}

/**
 * Online answers. All sources run at once (one slow or blocked geocoder no longer adds its timeout to the next one)
 * and the search waits at most 2.5 s, keeping whatever has arrived by then; later answers are dropped.
 */
async function onlineSearch(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const variants = queryVariants(q);
  const jobs: Promise<Place[]>[] = [];
  if (config.goongApiKey) jobs.push(timed('goong', () => goongSearch(variants[0], lat, lng)));
  if (config.vietmapKey && geocoderUp('vietmap')) jobs.push(timed('vietmap', () => vietmapSearch(variants[0], lat, lng)));
  if (config.mapboxToken) jobs.push(timed('mapbox', () => mapboxSearch(variants[0], lat, lng)));
  if (config.googleMapsKey) jobs.push(timed('google', () => googleSearch(variants[0], lat, lng)));
  if (tomtomEnabled() && geocoderUp('tomtom')) jobs.push(timed('tomtom', () => tomtomSearch(variants[0], lat, lng)));
  if (config.esriGeocodeUrl && geocoderUp('esri')) jobs.push(timed('esri', () => esriSearch(variants[0], lat, lng)));
  if (config.photonUrl && geocoderUp('photon')) for (const v of variants) jobs.push(timed('photon', () => photonSearch(v, lat, lng)));
  // public Nominatim allows one request per second: only the best wording
  if (geocoderUp('nominatim') || !jobs.length) jobs.push(timed('nominatim', () => nominatimSearch(variants[0], lat, lng)));
  // Answers as soon as it is good enough: once one geocoder has places, the others get a short grace (0.2 s when an
  // exact address is already in, else 0.45 s) instead of the slowest one (often Nominatim) holding every search;
  // 2.5 s at most. Late answers are dropped.
  const done: (Place[] | undefined)[] = jobs.map(() => undefined);
  await new Promise<void>((resolve) => {
    let left = jobs.length;
    let grace: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      clearTimeout(cap);
      if (grace) clearTimeout(grace);
      resolve();
    };
    const cap = setTimeout(finish, 2500);
    jobs.forEach(
      (j, i) =>
        void j
          .then((r) => void (done[i] = r))
          .catch(() => {})
          .finally(() => {
            if (--left === 0) return finish();
            if (!grace && done.some((r) => r?.length)) grace = setTimeout(finish, done.some((r) => r?.some(isExact)) ? 200 : 450);
          }),
    );
  });
  const out: Place[] = [];
  for (const r of done) for (const p of r ?? []) if (!out.some((m) => near(m, p, 0.0004) && m.name.toLowerCase() === p.name.toLowerCase())) out.push(p);
  // exact addresses (with a house number) first
  return [...out.filter(isExact), ...out.filter((p) => !isExact(p))];
}

/** Online answers re-ordered by how many of the typed words they contain (TomTom ranks by distance first). */
function rankByWords(list: Place[], q: string): Place[] {
  const words = normalize(expandAcronyms(q) ?? q)
    .split(' ')
    .filter((w) => w.length > 1 && !['duong', 'pho', 'so', 'phuong', 'xa'].includes(w));
  if (!words.length) return list;
  const score = (p: Place) => {
    const hay = ` ${normalize(`${p.name} ${p.address}`)} `;
    return words.filter((w) => hay.includes(` ${w} `)).length;
  };
  return list
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}

const near = (a: Place, b: Place, m: number) => Math.abs(a.lat - b.lat) < m && Math.abs(a.lng - b.lng) < m;

/**
 * The districts abolished on 1/7/2025 are still how people say where something is ("12 Lê Lợi Quận 1"): a named old
 * district becomes the search centre (approximate centres).
 */
const OLD_DISTRICTS: [RegExp, number, number][] = [
  [/(?:quan|q) ?1\b/, 10.7769, 106.7009],
  [/(?:quan|q) ?2\b/, 10.787, 106.75],
  [/(?:quan|q) ?3\b/, 10.7843, 106.6844],
  [/(?:quan|q) ?4\b/, 10.7579, 106.7013],
  [/(?:quan|q) ?5\b/, 10.754, 106.6634],
  [/(?:quan|q) ?6\b/, 10.748, 106.6352],
  [/(?:quan|q) ?7\b/, 10.734, 106.7215],
  [/(?:quan|q) ?8\b/, 10.724, 106.6286],
  [/(?:quan|q) ?9\b/, 10.8428, 106.8287],
  [/(?:quan|q) ?10\b/, 10.7728, 106.668],
  [/(?:quan|q) ?11\b/, 10.7629, 106.6503],
  [/(?:quan|q) ?12\b/, 10.8672, 106.6413],
  [/binh thanh\b/, 10.8106, 106.7091],
  [/go vap\b/, 10.8387, 106.6653],
  [/phu nhuan\b/, 10.7992, 106.6803],
  [/tan binh\b/, 10.8015, 106.6527],
  [/tan phu\b/, 10.7901, 106.6282],
  [/binh tan\b/, 10.7652, 106.6038],
  [/thu duc\b/, 10.85, 106.77],
  [/nha be\b/, 10.695, 106.74],
  [/binh chanh\b/, 10.688, 106.5939],
  [/hoc mon\b/, 10.8862, 106.5923],
  [/cu chi\b/, 10.9731, 106.4936],
  [/can gio\b/, 10.5083, 106.8635],
];
function oldDistrictCentre(q: string): { lat: number; lng: number } | null {
  const n = ` ${normalize(q)} `;
  // "quận 1", "q1", "q.1", or ", Bình Thạnh" style district names after a comma
  const m = n.match(/ (?:quan|q) ?(\d{1,2}) /) ? n.match(/ (?:quan|q) ?\d{1,2} /)![0] : null;
  for (const [re, la, lo] of OLD_DISTRICTS) {
    if (m && re.test(m.trim())) return { lat: la, lng: lo };
    if (!m && / (quan|huyen) /.test(n) && re.test(n.split(/ (?:quan|huyen) /).pop() ?? '')) return { lat: la, lng: lo };
  }
  return null;
}
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));

export async function geocode(q: string, lat?: number, lng?: number): Promise<Place[]> {
  const centre = oldDistrictCentre(q);
  if (centre) {
    // search around the named old district instead of around the user
    lat = centre.lat;
    lng = centre.lng;
  }
  const key = `${q.toLowerCase()}|${lat?.toFixed(2)}|${lng?.toFixed(2)}`;
  return cached(key, async () => {
    // 1) Offline index of the city (abbreviations, acronyms, no diacritics needed; instant, no rate limits).
    const info = searchPlacesInfo(q, lat !== undefined && lng !== undefined ? { lat, lng } : undefined);
    const local = info.places;
    // Enough results that contain every typed word: answer right away.
    if (!info.house && (info.solid >= 3 || (info.phrase && info.solid >= 1))) {
      // Confident offline answer: reply now. With few hits, look online in the background anyway, only to learn
      // places the offline index lacks (the next search for them is then instant).
      if (info.solid < 3) void onlineSearch(q, lat, lng).then(learnFromOnline).catch(() => {});
      return local;
    }
    // 2) Otherwise (a specific shop / building, an exact house number, a loose match) ask the online geocoder too.
    let online: Place[] = [];
    try {
      online = await Promise.race([onlineSearch(q, lat, lng), new Promise<Place[]>((r) => setTimeout(() => r([]), 6000))]);
    } catch {
      /* offline answer only */
    }
    if (!online.length) return local;
    learnFromOnline(online);
    const solid = local.filter((p) => p.source !== 'osm-house').slice(0, info.solid);
    const guessedHouses = local.filter((p) => p.source === 'osm-house');
    const loose = local.slice(guessedHouses.length + info.solid);
    // exact addresses first, then places that match every word, then the online finds, then guesses and loose matches
    // An "exact" answer only counts when it is on the street that was typed ("522 Hưng Phú" is not "522 Dương Bá Trạc")
    // and only for a house-number query (otherwise addresses just mention a typed word).
    // "duong" (đường = street) is dropped on both sides – and "Dương" folds to the same letters, so it goes too
    const bare = (s: string) => ` ${s} `.replace(/ duong /g, ' ').replace(/\s+/g, ' ').trim();
    // ... and with the same house number ("109/12/25 Hẻm 109/12 Lê Lợi" is not "12 Lê Lợi")
    const num = normalize(parseHouseNumber(cleanQuery(q))?.number ?? '');
    const onStreet = (p: Place) =>
      !!info.street && !!num && normalize(p.name).startsWith(`${num} `) && bare(normalize(p.name)).includes(bare(info.street));
    const anchor = centre ?? info.wardAt;
    const inDistrict = (p: Place) => !anchor || km(anchor, p) < 5;
    const exact = info.house ? online.filter((p) => isExact(p) && onStreet(p) && inDistrict(p)) : [];
    const onlineRest = rankByWords(
      online.filter((p) => !exact.includes(p)),
      q,
    );
    // with the exact address known, one guessed spot on the street is enough
    const guesses = exact.length ? guessedHouses.slice(0, 1) : guessedHouses;
    // A house number was typed: the number on the right street beats bare street names ("Dương Bá Trạc" ×5)
    const order = info.house ? [...exact, ...guesses, ...solid, ...onlineRest, ...loose] : [...exact, ...solid, ...onlineRest, ...guesses, ...loose];
    const merged: Place[] = [];
    const same = (m: Place, p: Place) => m.name.toLowerCase() === p.name.toLowerCase();
    for (const p of order) {
      // the same place twice (two sources, or a street split into pieces with the same name and ward) is listed once
      if (merged.some((m) => (same(m, p) && (near(m, p, 0.0008) || m.address === p.address)) || near(m, p, 0.00008))) continue;
      merged.push(p);
    }
    return merged.slice(0, 8);
  });
}

// ---------------- places learned from the online geocoder ----------------
let learnedDirty = false;
let learnedSave: (() => Promise<void>) | null = null;

function learnFromOnline(list: Place[]) {
  // shops, buildings and exact addresses alike: next time they are found offline
  // (not Esri's: its anonymous terms forbid storing results)
  const fresh = list.filter((p) => p.name.trim().length >= 2 && !p.source.startsWith('esri') && p.source !== 'vietmap');
  if (learnPlaces(fresh.map((p) => ({ name: p.name, address: p.address, lat: p.lat, lng: p.lng })))) learnedDirty = true;
}

/** Loads the learned places and saves new ones every minute (they survive restarts and redeploys). */
export function initLearnedPlaces(load: () => Promise<unknown>, save: (list: unknown) => Promise<void>) {
  void load()
    .then((v) => Array.isArray(v) && setLearnedPlaces(v as LearnedPlace[]))
    .catch(() => {});
  learnedSave = async () => {
    if (!learnedDirty) return;
    learnedDirty = false;
    await save(learnedSnapshot()).catch(() => (learnedDirty = true));
  };
  setInterval(() => void learnedSave?.(), 60_000).unref();
}

export async function reverseGeocode(lat: number, lng: number): Promise<Place | null> {
  const key = `rev|${lat.toFixed(4)}|${lng.toFixed(4)}`;
  const r = await cached(key, async () => {
    // Vietmap first when configured: Vietnamese addresses already in the 2025 ward → city format
    const vm = await vietmapReverse(lat, lng).catch(() => null);
    if (vm) return [vm];
    if (config.goongApiKey) {
      try {
        const j = await getJson<{ results?: { formatted_address: string; name?: string }[] }>(
          `https://rsapi.goong.io/Geocode?latlng=${lat},${lng}&api_key=${config.goongApiKey}`,
        );
        const f = j.results?.[0];
        if (f) return [{ name: f.name ?? f.formatted_address.split(',')[0], address: f.formatted_address, lat, lng, source: 'goong' }];
      } catch {
        /* fall through */
      }
    }
    try {
      const wait = lastNominatim + 1100 - Date.now();
      if (wait > 0) await new Promise((res) => setTimeout(res, wait));
      lastNominatim = Date.now();
      const j = await getJson<{ display_name?: string; name?: string }>(
        `${config.nominatimUrl}/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=vi&zoom=17`,
      );
      if (j.display_name) return [{ name: j.name || j.display_name.split(',')[0], address: j.display_name, lat, lng, source: 'osm' }];
    } catch {
      /* ignore */
    }
    return [];
  });
  return r[0] ?? null;
}
