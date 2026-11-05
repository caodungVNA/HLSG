import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';
import { inRegion } from './region.js';

/**
 * Enforcement cameras ("camera phạt nguội": speed / red light) announced along a route while navigating.
 * Sources: OpenStreetMap (graph-seed/cameras.json.gz, built with `npm run build:cameras`), the community's
 * "Camera phạt nguội" reports, cameras added by moderators in /mod, and CAMERAS_FEED_URL (GeoJSON) when set.
 * No map layer and no live view here; the city's traffic cameras are a separate layer of points (city-cameras.ts).
 */
export type CameraKind = 'speed' | 'red_light' | 'traffic';

export interface Camera {
  id: string;
  lat: number;
  lng: number;
  kind: CameraKind;
  /** speed limit enforced (km/h), if known */
  maxspeed?: number | null;
  /** direction the camera faces (degrees), if known */
  direction?: number | null;
  name?: string;
  source: 'osm' | 'trackerrt' | 'official';
}

let osm: Camera[] | null = null;
let custom: Camera[] = [];
let official: Camera[] = [];
/** "Camera phạt nguội" reports confirmed by the community / moderators */
const community = new Map<string, Camera>();

export function setCommunityCamera(r: { id: string; type: string; status: string; lat: number; lng: number; title?: string }) {
  if (r.type !== 'speed_camera' || r.status !== 'active') {
    community.delete(r.id);
    return;
  }
  community.set(r.id, { id: `report-${r.id}`, lat: r.lat, lng: r.lng, kind: 'speed', name: r.title, source: 'trackerrt' });
}

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : null;
};

/** OSM / GeoJSON tags -> camera kind (null = not a road camera). */
export function cameraKind(t: Record<string, unknown>): CameraKind | null {
  if (t.highway === 'speed_camera' || t.enforcement === 'maxspeed' || t['surveillance:type'] === 'ALPR') return 'speed';
  if (t.enforcement === 'traffic_signals' || t.highway === 'red_light_camera') return 'red_light';
  if (t.man_made === 'surveillance' && (t['surveillance:zone'] === 'traffic' || t.surveillance === 'traffic')) return 'traffic';
  // street cameras run by the city (surveillance=public) watch the road even when the zone is not tagged
  if (t.man_made === 'surveillance' && t.surveillance === 'public' && (!t['surveillance:type'] || t['surveillance:type'] === 'camera') && t['surveillance:zone'] !== 'building') return 'traffic';
  if (t.kind === 'speed' || t.kind === 'red_light' || t.kind === 'traffic') return t.kind;
  return null;
}

function loadOsm(): Camera[] {
  if (osm) return osm;
  osm = [];
  try {
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'cameras.json.gz'))).toString('utf8')) as Camera[];
    osm = rows.filter((c) => inRegion(c.lat, c.lng)).map((c) => ({ ...c, source: 'osm' as const }));
  } catch {
    /* not built yet */
  }
  return osm;
}

export function allCameras(): Camera[] {
  return [...loadOsm(), ...official, ...custom, ...community.values()];
}

export function setCustomCameras(list: Camera[]) {
  custom = list.map((c) => ({ ...c, source: 'trackerrt' as const }));
}

/** Cameras from an official GeoJSON FeatureCollection of points (properties: kind / highway / maxspeed / name …). */
export function camerasFromGeoJson(json: unknown, source: Camera['source'] = 'official'): Camera[] {
  const fc = json as { features?: { geometry?: { type?: string; coordinates?: number[] }; properties?: Record<string, unknown>; id?: unknown }[] };
  const out: Camera[] = [];
  for (const [i, f] of (fc.features ?? []).entries()) {
    if (f.geometry?.type !== 'Point' || !f.geometry.coordinates) continue;
    const [lng, lat] = f.geometry.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inRegion(lat, lng)) continue;
    const p = f.properties ?? {};
    const id = `${source}-${String(f.id ?? p.id ?? i)}`;
    out.push({
      id,
      lat,
      lng,
      kind: cameraKind(p) ?? 'traffic',
      maxspeed: num(p.maxspeed),
      direction: num(p.direction ?? p['camera:direction']),
      name: typeof p.name === 'string' ? p.name.slice(0, 120) : undefined,
      source,
    });
  }
  return out;
}

/** Imports CAMERAS_FEED_URL (an official GeoJSON); keeps the previous list if the feed is unreachable. */
export async function syncCameraFeed(): Promise<number> {
  if (!config.camerasFeedUrl) return 0;
  const res = await fetch(config.camerasFeedUrl, { headers: { 'User-Agent': config.userAgent }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`cameras feed HTTP ${res.status}`);
  official = camerasFromGeoJson(await res.json(), 'official');
  return official.length;
}

/** Enforcement cameras (speed / red light) in a box; plain surveillance cameras are not announced. */
export function camerasIn(b: { s: number; w: number; n: number; e: number }, limit = 2000): Camera[] {
  return allCameras()
    .filter((c) => c.kind !== 'traffic' && c.lat >= b.s && c.lat <= b.n && c.lng >= b.w && c.lng <= b.e)
    .slice(0, limit);
}

/** Cameras within [maxM] metres of a route, with their distance from the start (m), in driving order. */
export function camerasAlong(geometry: [number, number][], maxM = 30): (Camera & { at: number })[] {
  if (geometry.length < 2) return [];
  let s = 90, n = -90, w = 180, e = -180;
  for (const [la, lo] of geometry) (s = Math.min(s, la)), (n = Math.max(n, la)), (w = Math.min(w, lo)), (e = Math.max(e, lo));
  const pad = maxM / 111_000 + 0.0005;
  const near = camerasIn({ s: s - pad, n: n + pad, w: w - pad, e: e + pad });
  if (!near.length) return [];
  const k = 111_320;
  const out: (Camera & { at: number })[] = [];
  for (const c of near) {
    const cos = Math.cos((c.lat * Math.PI) / 180);
    let best = Infinity;
    let bestAt = 0;
    let acc = 0;
    for (let i = 0; i < geometry.length - 1; i++) {
      const ax = (geometry[i][1] - c.lng) * k * cos, ay = (geometry[i][0] - c.lat) * k;
      const bx = (geometry[i + 1][1] - c.lng) * k * cos, by = (geometry[i + 1][0] - c.lat) * k;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      const len = Math.sqrt(len2);
      if (d < best) (best = d), (bestAt = acc + t * len);
      acc += len;
    }
    if (best <= maxM) out.push({ ...c, at: Math.round(bestAt) });
  }
  return out.sort((a, b) => a.at - b.at);
}
