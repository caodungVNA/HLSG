const R = 6371008.8;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function bearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Signed smallest difference b - a in degrees, range (-180, 180]. */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Distance from point P to segment AB plus the projection parameter t in [0,1].
 * Uses a local equirectangular projection, accurate to well under 1% at city scale.
 */
export function pointToSegment(
  plat: number,
  plng: number,
  alat: number,
  alng: number,
  blat: number,
  blng: number,
): { dist: number; t: number } {
  const k = Math.cos(toRad(plat));
  const ax = (alng - plng) * k;
  const ay = alat - plat;
  const bx = (blng - plng) * k;
  const by = blat - plat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return { dist: Math.sqrt(cx * cx + cy * cy) * toRad(1) * R, t };
}

export function pointToPolyline(plat: number, plng: number, line: [number, number][]): number {
  if (line.length === 1) return haversine(plat, plng, line[0][0], line[0][1]);
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const { dist } = pointToSegment(plat, plng, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (dist < best) best = dist;
  }
  return best;
}

export type Bbox = { w: number; s: number; e: number; n: number };

export function parseBbox(raw: unknown): Bbox | null {
  if (typeof raw !== 'string') return null;
  const p = raw.split(',').map(Number);
  if (p.length !== 4 || p.some((v) => !Number.isFinite(v))) return null;
  const [w, s, e, n] = p;
  if (w >= e || s >= n || Math.abs(s) > 90 || Math.abs(n) > 90) return null;
  return { w, s, e, n };
}

export const inBbox = (b: Bbox, lat: number, lng: number) => lat >= b.s && lat <= b.n && lng >= b.w && lng <= b.e;

/** Coarse region key used for socket.io rooms (≈11 km cells). */
export const REGION_DEG = 0.1;
export const regionKey = (lat: number, lng: number) =>
  `r:${Math.floor(lat / REGION_DEG)}:${Math.floor(lng / REGION_DEG)}`;

export function regionsForBbox(b: Bbox, max = 64): string[] {
  const keys: string[] = [];
  for (let y = Math.floor(b.s / REGION_DEG); y <= Math.floor(b.n / REGION_DEG); y++) {
    for (let x = Math.floor(b.w / REGION_DEG); x <= Math.floor(b.e / REGION_DEG); x++) {
      keys.push(`r:${y}:${x}`);
      if (keys.length >= max) return keys;
    }
  }
  return keys;
}
