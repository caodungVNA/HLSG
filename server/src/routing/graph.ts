import { haversine, pointToSegment } from '../geo.js';
import type { RouteProfile } from '../types.js';

/** Road classes we load from OSM, in a stable index order. */
export const HW_CLASSES = [
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'road',
  'pedestrian',
  'track',
] as const;
export type HwClass = (typeof HW_CLASSES)[number];
export const HW_INDEX = new Map<string, number>(HW_CLASSES.map((c, i) => [c, i]));
/** motorway … tertiary_link: the roads long trips use between their start and end areas. */
export const MAJOR_MAX_HW = HW_INDEX.get('tertiary_link')!;

/** Typical urban free-flow speeds (km/h) for Vietnamese cities. 0 = not allowed. */
const SPEEDS: Record<RouteProfile, number[]> = {
  //            mw  mwl trk trkl pri pril sec secl ter terl unc res liv ser road ped trk
  car:        [ 80, 50, 50, 40,  35, 30,  30, 25,  27, 22,  22, 18, 10, 12, 20,  0,  10],
  motorbike:  [  0,  0, 45, 35,  35, 30,  32, 27,  28, 24,  25, 22, 12, 15, 22,  0,  12],
  bicycle:    [  0,  0, 15, 15,  15, 15,  15, 15,  15, 15,  15, 14, 12, 12, 14,  8,  10],
  foot:       [  0,  0, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 5, 4.5],
};

/** Max speed per profile used by the A* heuristic (must be >= any edge speed to stay admissible). */
export const PROFILE_VMAX_MS: Record<RouteProfile, number> = {
  car: 130 / 3.6,
  motorbike: 70 / 3.6,
  bicycle: 25 / 3.6,
  foot: 6 / 3.6,
};

/** Rough per-direction capacity (vehicles in a ~100 m stretch) used by the BPR congestion function. */
export const CLASS_CAPACITY = [120, 40, 100, 35, 80, 30, 60, 25, 45, 20, 25, 15, 6, 8, 15, 5, 5];

export const ACCESS_NO_CAR = 1;
export const ACCESS_NO_MOTORBIKE = 2;
export const ACCESS_NO_BICYCLE = 4;
export const ACCESS_NO_FOOT = 8;

const PROFILE_ACCESS_BIT: Record<RouteProfile, number> = {
  car: ACCESS_NO_CAR,
  motorbike: ACCESS_NO_MOTORBIKE,
  bicycle: ACCESS_NO_BICYCLE,
  foot: ACCESS_NO_FOOT,
};

/** Compact representation of an OSM way kept in the tile cache. */
export interface WayRec {
  id: number;
  nodes: number[];
  coords: number[]; // flat lat,lng
  hw: number; // HW_INDEX
  oneway: -1 | 0 | 1;
  maxspeed: number; // km/h, 0 = unknown
  name: string;
  access: number; // ACCESS_* bitmask
}

export interface Graph {
  version: number;
  nodeCount: number;
  lat: Float64Array;
  lng: Float64Array;
  osmId: Float64Array;
  segCount: number;
  segA: Int32Array;
  segB: Int32Array;
  segLen: Float32Array;
  segClass: Uint8Array;
  segMaxspeed: Uint8Array;
  segOneway: Int8Array;
  segAccess: Uint8Array;
  segName: Int32Array;
  segGeomOff: Int32Array; // length segCount + 1, offsets in points
  geom: Float64Array; // flat lat,lng
  segKey: string[]; // stable across rebuilds: `${wayId}:${osmNodeA}`
  names: string[];
  adjStart: Int32Array; // length nodeCount + 1
  adjSeg: Int32Array;
  adjDir: Uint8Array; // 1 = traverse A->B, 0 = B->A
  grid: Map<number, number[]>;
  bbox: { w: number; s: number; e: number; n: number };
}

export const GRID_DEG = 0.005;
const gridKey = (y: number, x: number) => (y + 20000) * 80000 + (x + 40000);

let graphVersion = 0;

export function parseMaxspeed(v: string | undefined): number {
  if (!v) return 0;
  const m = /^(\d+)/.exec(v.trim());
  if (!m) return 0;
  let n = Number(m[1]);
  if (/mph/i.test(v)) n *= 1.609;
  return Math.min(255, Math.round(n));
}

export function accessFromTags(hw: string, tags: Record<string, string>): number {
  let bits = 0;
  if (hw === 'motorway' || hw === 'motorway_link') bits |= ACCESS_NO_MOTORBIKE | ACCESS_NO_BICYCLE | ACCESS_NO_FOOT;
  if (hw === 'pedestrian') bits |= ACCESS_NO_CAR | ACCESS_NO_MOTORBIKE;
  const no = (v: string | undefined) => v === 'no' || v === 'private' || v === 'agricultural' || v === 'forestry';
  const yes = (v: string | undefined) => v === 'yes' || v === 'designated' || v === 'permissive' || v === 'destination';
  if (no(tags.access)) bits |= ACCESS_NO_CAR | ACCESS_NO_MOTORBIKE | ACCESS_NO_BICYCLE | ACCESS_NO_FOOT;
  if (no(tags.vehicle)) bits |= ACCESS_NO_CAR | ACCESS_NO_MOTORBIKE | ACCESS_NO_BICYCLE;
  if (no(tags.motor_vehicle)) bits |= ACCESS_NO_CAR | ACCESS_NO_MOTORBIKE;
  if (no(tags.motorcar)) bits |= ACCESS_NO_CAR;
  if (no(tags.motorcycle)) bits |= ACCESS_NO_MOTORBIKE;
  if (no(tags.bicycle)) bits |= ACCESS_NO_BICYCLE;
  if (no(tags.foot)) bits |= ACCESS_NO_FOOT;
  if (yes(tags.motor_vehicle)) bits &= ~(ACCESS_NO_CAR | ACCESS_NO_MOTORBIKE);
  if (yes(tags.motorcar)) bits &= ~ACCESS_NO_CAR;
  if (yes(tags.motorcycle)) bits &= ~ACCESS_NO_MOTORBIKE;
  if (yes(tags.bicycle)) bits &= ~ACCESS_NO_BICYCLE;
  if (yes(tags.foot)) bits &= ~ACCESS_NO_FOOT;
  return bits;
}

export function onewayFromTags(tags: Record<string, string>, hw: string): -1 | 0 | 1 {
  const o = tags.oneway;
  if (o === 'yes' || o === '1' || o === 'true') return 1;
  if (o === '-1' || o === 'reverse') return -1;
  if (o === 'no') return 0;
  if (tags.junction === 'roundabout' || tags.junction === 'circular') return 1;
  if (hw === 'motorway') return 1;
  return 0;
}

/** Build a compact junction graph: only intersections/endpoints become nodes; shape points live in segment geometry. */
export function buildGraph(ways: Iterable<WayRec>): Graph {
  const wayList = [...ways];
  // OSM node ids (~1e10) are slow Map keys: look each one up once, then work with dense indices and typed arrays.
  const dense = new Map<number, number>();
  const usage: number[] = [];
  const wayIdx: Int32Array[] = [];
  for (const w of wayList) {
    const idx = new Int32Array(w.nodes.length);
    for (let i = 0; i < w.nodes.length; i++) {
      const id = w.nodes[i];
      let d = dense.get(id);
      if (d === undefined) {
        d = usage.length;
        dense.set(id, d);
        usage.push(0);
      }
      idx[i] = d;
      usage[d] += i === 0 || i === w.nodes.length - 1 ? 2 : 1;
    }
    wayIdx.push(idx);
  }

  const junction = new Int32Array(usage.length).fill(-1);
  const nLat: number[] = [];
  const nLng: number[] = [];
  const nOsm: number[] = [];
  const getNode = (d: number, osm: number, lat: number, lng: number) => {
    let idx = junction[d];
    if (idx < 0) {
      idx = junction[d] = nLat.length;
      nLat.push(lat);
      nLng.push(lng);
      nOsm.push(osm);
    }
    return idx;
  };

  const sA: number[] = [];
  const sB: number[] = [];
  const sLen: number[] = [];
  const sClass: number[] = [];
  const sMax: number[] = [];
  const sOne: number[] = [];
  const sAcc: number[] = [];
  const sName: number[] = [];
  const sKey: string[] = [];
  const geomOff: number[] = [0];
  // Each segment stores its own points (shared junction points are repeated): at most two entries per way node.
  let totalPts = 0;
  for (const w of wayList) totalPts += w.nodes.length * 2;
  const geomBuf = new Float64Array(totalPts * 2);
  let geomLen = 0; // in numbers (2 per point)
  const names: string[] = [''];
  const nameIdx = new Map<string, number>([['', 0]]);

  for (let wi = 0; wi < wayList.length; wi++) {
    const w = wayList[wi];
    const di = wayIdx[wi];
    if (w.nodes.length < 2) continue;
    let ni = nameIdx.get(w.name);
    if (ni === undefined) {
      ni = names.length;
      names.push(w.name);
      nameIdx.set(w.name, ni);
    }
    let startI = 0;
    let len = 0;
    const c = w.coords;
    for (let i = 1; i < w.nodes.length; i++) {
      const lat = c[i * 2];
      const lng = c[i * 2 + 1];
      len += haversine(c[(i - 1) * 2], c[(i - 1) * 2 + 1], lat, lng);
      const isJunction = usage[di[i]] > 1 || i === w.nodes.length - 1;
      if (!isJunction) continue;
      const a = getNode(di[startI], w.nodes[startI], c[startI * 2], c[startI * 2 + 1]);
      const b = getNode(di[i], w.nodes[i], lat, lng);
      if (a !== b && len > 0.5) {
        sA.push(a);
        sB.push(b);
        sLen.push(len);
        sClass.push(w.hw);
        sMax.push(w.maxspeed);
        sOne.push(w.oneway);
        sAcc.push(w.access);
        sName.push(ni);
        sKey.push(`${w.id}:${w.nodes[startI]}`);
        for (let k = startI * 2, end = i * 2 + 2; k < end; k++) geomBuf[geomLen++] = c[k];
        geomOff.push(geomLen / 2);
      }
      startI = i;
      len = 0;
    }
  }

  const nodeCount = nLat.length;
  const segCount = sA.length;

  // CSR adjacency (directed half-edges; oneway/access filtering happens at query time per profile)
  const deg = new Int32Array(nodeCount + 1);
  for (let s = 0; s < segCount; s++) {
    deg[sA[s]]++;
    deg[sB[s]]++;
  }
  const adjStart = new Int32Array(nodeCount + 1);
  for (let i = 0; i < nodeCount; i++) adjStart[i + 1] = adjStart[i] + deg[i];
  const fill = adjStart.slice(0, nodeCount);
  const adjSeg = new Int32Array(segCount * 2);
  const adjDir = new Uint8Array(segCount * 2);
  for (let s = 0; s < segCount; s++) {
    let p = fill[sA[s]]++;
    adjSeg[p] = s;
    adjDir[p] = 1;
    p = fill[sB[s]]++;
    adjSeg[p] = s;
    adjDir[p] = 0;
  }

  const geom = geomBuf.subarray(0, geomLen);
  // Spatial grid over segment geometry for snapping and report-to-road matching
  const grid = new Map<number, number[]>();
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity;
  for (let seg = 0; seg < segCount; seg++) {
    for (let p = geomOff[seg]; p < geomOff[seg + 1]; p++) {
      const lat = geom[p * 2];
      const lng = geom[p * 2 + 1];
      if (lat < s) s = lat;
      if (lat > n) n = lat;
      if (lng < w) w = lng;
      if (lng > e) e = lng;
      if (p + 1 < geomOff[seg + 1]) {
        const lat2 = geom[p * 2 + 2];
        const lng2 = geom[p * 2 + 3];
        const y0 = Math.floor(Math.min(lat, lat2) / GRID_DEG);
        const y1 = Math.floor(Math.max(lat, lat2) / GRID_DEG);
        const x0 = Math.floor(Math.min(lng, lng2) / GRID_DEG);
        const x1 = Math.floor(Math.max(lng, lng2) / GRID_DEG);
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const k = gridKey(y, x);
            let arr = grid.get(k);
            if (!arr) grid.set(k, (arr = []));
            // segments are filed one after another, so this segment is already in the cell iff it is the last entry
            if (arr[arr.length - 1] !== seg) arr.push(seg);
          }
      }
    }
  }

  return {
    version: ++graphVersion,
    nodeCount,
    lat: Float64Array.from(nLat),
    lng: Float64Array.from(nLng),
    osmId: Float64Array.from(nOsm),
    segCount,
    segA: Int32Array.from(sA),
    segB: Int32Array.from(sB),
    segLen: Float32Array.from(sLen),
    segClass: Uint8Array.from(sClass),
    segMaxspeed: Uint8Array.from(sMax),
    segOneway: Int8Array.from(sOne),
    segAccess: Uint8Array.from(sAcc),
    segName: Int32Array.from(sName),
    segGeomOff: Int32Array.from(geomOff),
    geom: geomBuf.slice(0, geomLen),
    segKey: sKey,
    names,
    adjStart,
    adjSeg,
    adjDir,
    grid,
    bbox: { w, s, e, n },
  };
}

export function segAllowed(g: Graph, seg: number, profile: RouteProfile): boolean {
  if (g.segAccess[seg] & PROFILE_ACCESS_BIT[profile]) return false;
  return SPEEDS[profile][g.segClass[seg]] > 0;
}

const networks = new WeakMap<Graph, Map<RouteProfile, { label: Int32Array; size: Int32Array }>>();

/**
 * Connected road networks usable by the profile: label[seg] = network id (-1 = not usable), size[id] = its segments.
 * The loaded graph is a patchwork of tiles, so it can hold several networks (an area cut off once the tiles between
 * were unloaded, a compound's internal roads). Undirected union-find, computed once per graph and profile.
 */
export function roadNetworks(g: Graph, profile: RouteProfile): { label: Int32Array; size: Int32Array } {
  let byProfile = networks.get(g);
  if (!byProfile) networks.set(g, (byProfile = new Map()));
  const hit = byProfile.get(profile);
  if (hit) return hit;
  const parent = new Int32Array(g.nodeCount);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number) => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  for (let seg = 0; seg < g.segCount; seg++) {
    if (!segAllowed(g, seg, profile)) continue;
    const a = find(g.segA[seg]);
    const b = find(g.segB[seg]);
    if (a !== b) parent[a] = b;
  }
  const label = new Int32Array(g.segCount).fill(-1);
  const size = new Int32Array(g.nodeCount);
  for (let seg = 0; seg < g.segCount; seg++) {
    if (!segAllowed(g, seg, profile)) continue;
    const r = find(g.segA[seg]);
    label[seg] = r;
    size[r]++;
  }
  const out = { label, size };
  byProfile.set(profile, out);
  return out;
}

/**
 * The network a trip should use: the largest one with a road within [radiusM] of both ends (null when the two ends
 * share none). Snapping both ends onto it avoids "no route" from a nearer road that has no way out.
 */
export function tripNetwork(g: Graph, profile: RouteProfile, a: { lat: number; lng: number }, b: { lat: number; lng: number }, radiusM = 1500): number | null {
  const { label, size } = roadNetworks(g, profile);
  const near = (p: { lat: number; lng: number }) => {
    const ids = new Set<number>();
    for (const s of segmentsNear(g, p.lat, p.lng, radiusM)) if (label[s] >= 0) ids.add(label[s]);
    return ids;
  };
  const atB = near(b);
  let best: number | null = null;
  for (const id of near(a)) if (atB.has(id) && (best === null || size[id] > size[best])) best = id;
  return best;
}

/** Can this profile travel the segment in the given direction (1 = A->B)? */
export function dirAllowed(g: Graph, seg: number, dir: number, profile: RouteProfile): boolean {
  if (profile === 'foot') return true;
  const o = g.segOneway[seg];
  if (o === 0) return true;
  return o === 1 ? dir === 1 : dir === 0;
}

export function baseSpeedKmh(g: Graph, seg: number, profile: RouteProfile): number {
  const cls = SPEEDS[profile][g.segClass[seg]];
  if (cls <= 0) return 0;
  const max = g.segMaxspeed[seg];
  if (max > 0 && (profile === 'car' || profile === 'motorbike')) {
    // Urban traffic rarely reaches the legal limit; cap at ~75% of it but never above 1.4x the class speed.
    return Math.max(5, Math.min(max * 0.75, cls * 1.4));
  }
  return cls;
}

export function segPoints(g: Graph, seg: number): [number, number][] {
  const out: [number, number][] = [];
  for (let p = g.segGeomOff[seg]; p < g.segGeomOff[seg + 1]; p++) out.push([g.geom[p * 2], g.geom[p * 2 + 1]]);
  return out;
}

/** Points of a segment between two along-distances (meters from A). Reversed when from > to. */
export function sliceSeg(g: Graph, seg: number, from: number, to: number): [number, number][] {
  const pts = segPoints(g, seg);
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const out: [number, number][] = [];
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d = haversine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    const segStart = acc;
    const segEnd = acc + d;
    if (segEnd >= lo && segStart <= hi && d > 0) {
      const t0 = Math.max(0, (lo - segStart) / d);
      const t1 = Math.min(1, (hi - segStart) / d);
      const p0: [number, number] = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t0, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t0];
      const p1: [number, number] = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t1, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t1];
      if (out.length === 0) out.push(p0);
      out.push(p1);
    }
    acc = segEnd;
  }
  if (out.length === 0 && pts.length) out.push(pts[0]);
  return from > to ? out.reverse() : out;
}

export interface Snap {
  seg: number;
  along: number; // meters from A
  dist: number; // meters from query point to road
  lat: number;
  lng: number;
}

/** Find the closest road segment usable by the profile (searches up to ~maxDistM). */
export function snap(g: Graph, lat: number, lng: number, profile: RouteProfile | null, maxDistM = 800, accept?: (seg: number) => boolean): Snap | null {
  const cy = Math.floor(lat / GRID_DEG);
  const cx = Math.floor(lng / GRID_DEG);
  const maxRing = Math.max(1, Math.ceil(maxDistM / (GRID_DEG * 111_000)) + 1);
  let best: Snap | null = null;
  const tested = new Set<number>();
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let y = cy - ring; y <= cy + ring; y++) {
      for (let x = cx - ring; x <= cx + ring; x++) {
        if (Math.max(Math.abs(y - cy), Math.abs(x - cx)) !== ring) continue;
        const segs = g.grid.get(gridKey(y, x));
        if (!segs) continue;
        for (const seg of segs) {
          if (tested.has(seg)) continue;
          tested.add(seg);
          if (profile && !segAllowed(g, seg, profile)) continue;
          if (accept && !accept(seg)) continue;
          let acc = 0;
          const o0 = g.segGeomOff[seg];
          const o1 = g.segGeomOff[seg + 1];
          for (let p = o0; p + 1 < o1; p++) {
            const alat = g.geom[p * 2];
            const alng = g.geom[p * 2 + 1];
            const blat = g.geom[p * 2 + 2];
            const blng = g.geom[p * 2 + 3];
            const d = haversine(alat, alng, blat, blng);
            const r = pointToSegment(lat, lng, alat, alng, blat, blng);
            if (!best || r.dist < best.dist) {
              best = {
                seg,
                along: Math.min(g.segLen[seg], acc + d * r.t),
                dist: r.dist,
                lat: alat + (blat - alat) * r.t,
                lng: alng + (blng - alng) * r.t,
              };
            }
            acc += d;
          }
        }
      }
    }
    // Stop once the best hit is closer than the next ring could possibly be
    const found = best as Snap | null;
    if (found && found.dist < ring * GRID_DEG * 111_000 * Math.cos((lat * Math.PI) / 180)) break;
  }
  const result = best as Snap | null;
  return result && result.dist <= maxDistM ? result : null;
}

/** Segments whose geometry passes within radiusM of a point (coarse grid prefilter + exact test). */
export function segmentsNear(g: Graph, lat: number, lng: number, radiusM: number): number[] {
  const rDeg = radiusM / 111_000 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const y0 = Math.floor((lat - rDeg) / GRID_DEG);
  const y1 = Math.floor((lat + rDeg) / GRID_DEG);
  const x0 = Math.floor((lng - rDeg) / GRID_DEG);
  const x1 = Math.floor((lng + rDeg) / GRID_DEG);
  const out: number[] = [];
  const tested = new Set<number>();
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const segs = g.grid.get(gridKey(y, x));
      if (!segs) continue;
      for (const seg of segs) {
        if (tested.has(seg)) continue;
        tested.add(seg);
        for (let p = g.segGeomOff[seg]; p + 1 < g.segGeomOff[seg + 1]; p++) {
          const r = pointToSegment(lat, lng, g.geom[p * 2], g.geom[p * 2 + 1], g.geom[p * 2 + 2], g.geom[p * 2 + 3]);
          if (r.dist <= radiusM) {
            out.push(seg);
            break;
          }
        }
      }
    }
  return out;
}
