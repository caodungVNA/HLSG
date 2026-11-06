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

/**
 * The speed the search assumes for its straight-line estimate. Lower than the real maximum on purpose: nobody crosses this
 * city at the expressway limit, and a realistic estimate looks at far fewer roads. Measured on 300 real trips (see
 * docs/ARCHITECTURE.md): routes stay within a few percent of the exact optimum at a fraction of the work.
 */
export const SEARCH_VMAX_MS: Record<RouteProfile, number> = {
  car: 50 / 3.6,
  motorbike: 32 / 3.6,
  bicycle: 18 / 3.6,
  foot: 5.5 / 3.6,
};

/** Rough per-direction capacity (vehicles in a ~100 m stretch) used by the BPR congestion function. */
export const CLASS_CAPACITY = [120, 40, 100, 35, 80, 30, 60, 25, 45, 20, 25, 15, 6, 8, 15, 5, 5];

export const ACCESS_NO_CAR = 1;
export const ACCESS_NO_MOTORBIKE = 2;
export const ACCESS_NO_BICYCLE = 4;
export const ACCESS_NO_FOOT = 8;
/** Only for reaching something on it, never a short cut: a driveway, a parking aisle, access=destination / customers / permit. */
export const ACCESS_LOCAL = 16;
/** The line runs through a building or across a wall on the map (set when the seed is built): the last thing to choose. */
export const ACCESS_SEALED = 32;
/** A bridge or a tunnel: a road you pass along, not one you stop on to reach a place beside it. */
export const ACCESS_STRUCTURE = 64;

/** Barriers standing on a road, by what they mean for a trip. */
export const BAR_SOFT = 1; // open to everyone: a short stop at most (permissive gate, toll booth)
export const BAR_GATE = 2; // a gate of unknown state: may well be shut
export const BAR_CLOSED = 3; // shut to vehicles (access=no / private, concrete blocks)
export const BAR_NO_CAR = 4; // a motorbike fits, a car does not (bollards, stone blocks)
const BAR_MASK = 7;
/** Flag in nodeBar: this junction has turn rules. */
const NODE_HAS_RULE = 8;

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
  /** Barriers on this way: flat pairs of [index into nodes, BAR_* code]. */
  bar?: number[];
}

export const RULE_CAR = 1;
export const RULE_MOTORBIKE = 2;
export const RULE_BICYCLE = 4;

/** One period a turn rule holds: [day mask (bit 0 = Monday), start minute, end minute], in Vietnam time. */
export type RuleHours = [number, number, number][];

/** A turn rule from the map, in OSM ids: no_left_turn and friends (`only` false), only_straight_on and friends (`only` true). */
export interface RawTurnRule {
  from: number;
  via: number;
  to: number;
  only: boolean;
  /** RULE_* bits: which vehicles it binds (most bans here exempt motorbikes). */
  mask: number;
  hours?: RuleHours | null;
}

interface TurnRule {
  from: number; // way index
  to: number; // way index
  only: boolean;
  mask: number;
  hours: RuleHours | null;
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
  /** Which way each segment came from (dense index), for turn rules. */
  segWay: Int32Array;
  /** Heading in degrees when leaving each end of a segment along it. */
  segOutA: Int16Array;
  segOutB: Int16Array;
  /** Per node: a BAR_* code, plus NODE_HAS_RULE. */
  nodeBar: Uint8Array;
  rules: Map<number, TurnRule[]>;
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
  const local = (v: string | undefined) => v === 'destination' || v === 'customers' || v === 'delivery' || v === 'permit' || v === 'employees';
  if (local(tags.access) || local(tags.vehicle) || local(tags.motor_vehicle)) bits |= ACCESS_LOCAL;
  if (hw === 'service' && (tags.service === 'driveway' || tags.service === 'parking_aisle' || tags.service === 'drive-through' || tags.service === 'emergency_access')) bits |= ACCESS_LOCAL;
  if (tags.indoor === 'yes') bits |= ACCESS_SEALED;
  const raised = (v: string | undefined) => !!v && v !== 'no';
  if (raised(tags.bridge) || (raised(tags.tunnel) && tags.tunnel !== 'building_passage')) bits |= ACCESS_STRUCTURE;
  return bits;
}

/** What a barrier node means for a trip (0 = nothing: a kerb, a height limit, a border post). */
export function barrierFromTags(tags: Record<string, string>): number {
  const type = tags.barrier;
  if (!type) return 0;
  const closed = (v: string | undefined) => v === 'no' || v === 'private';
  const open = (v: string | undefined) => v === 'yes' || v === 'permissive' || v === 'designated';
  const bikeOk = open(tags.motorcycle);
  const carOk = open(tags.motorcar);
  const stated = tags.motor_vehicle ?? tags.vehicle ?? tags.access;
  let code: number;
  if (closed(stated)) code = BAR_CLOSED;
  else if (open(stated)) code = BAR_SOFT;
  else if (stated === 'destination' || stated === 'customers' || stated === 'permit' || stated === 'delivery') code = BAR_GATE;
  else if (type === 'gate' || type === 'lift_gate' || type === 'swing_gate' || type === 'sliding_gate' || type === 'hampshire_gate' || type === 'yes') code = BAR_GATE;
  else if (type === 'toll_booth' || type === 'entrance' || type === 'cattle_grid') code = BAR_SOFT;
  else if (type === 'bollard' || type === 'block' || type === 'chain' || type === 'cycle_barrier' || type === 'rope' || type === 'stile') code = BAR_NO_CAR;
  else if (type === 'jersey_barrier' || type === 'wall' || type === 'fence' || type === 'turnstile' || type === 'debris' || type === 'log' || type === 'full-height_turnstile') code = BAR_CLOSED;
  else return 0;
  if (carOk) return BAR_SOFT;
  if (bikeOk && code !== BAR_SOFT) return BAR_NO_CAR;
  return code;
}

/**
 * Seconds a barrier adds. For choosing a route a shut gate costs a quarter of an hour, so any real way round wins while a place
 * truly behind it stays reachable; for the time shown to the driver (`eta`) it is only the stop at the gate.
 */
export function barrierDelay(code: number, profile: RouteProfile, eta = false): number {
  if (profile === 'foot') return code === BAR_CLOSED ? (eta ? 15 : 120) : 0;
  switch (code) {
    case BAR_SOFT:
      return 5;
    case BAR_GATE:
      return eta ? 15 : 90;
    case BAR_CLOSED:
      return eta ? 30 : 900;
    case BAR_NO_CAR:
      return profile === 'car' ? (eta ? 60 : 3600) : 5;
    default:
      return 0;
  }
}

/** Does the rule hold at this moment? Periods are in Vietnam time (no daylight saving). */
function ruleHolds(hours: RuleHours | null, ts: number): boolean {
  if (!hours) return true;
  const vn = new Date(ts + 7 * 3_600_000);
  const day = (vn.getUTCDay() + 6) % 7; // Monday = 0
  const min = vn.getUTCHours() * 60 + vn.getUTCMinutes();
  for (const [days, a, b] of hours) {
    if (!(days & (1 << day))) continue;
    if (a <= b ? min >= a && min <= b : min >= a || min <= b) return true;
  }
  return false;
}

const PROFILE_RULE_BIT: Record<RouteProfile, number> = { car: RULE_CAR, motorbike: RULE_MOTORBIKE, bicycle: RULE_BICYCLE, foot: 0 };

/** Is it forbidden to go from one segment to the next at this node right now? */
export function turnBanned(g: Graph, node: number, inSeg: number, outSeg: number, profile: RouteProfile, ts: number): boolean {
  if (!(g.nodeBar[node] & NODE_HAS_RULE)) return false;
  const rules = g.rules.get(node);
  if (!rules) return false;
  const bit = PROFILE_RULE_BIT[profile];
  const from = g.segWay[inSeg];
  const to = g.segWay[outSeg];
  for (const r of rules) {
    if (!(r.mask & bit) || r.from !== from) continue;
    if (r.only ? r.to === to : r.to !== to) continue;
    if (ruleHolds(r.hours, ts)) return true;
  }
  return false;
}

/** The BAR_* code of a node. */
export const barrierAt = (g: Graph, node: number) => g.nodeBar[node] & BAR_MASK;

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
export function buildGraph(ways: Iterable<WayRec>, rawRules: RawTurnRule[] = []): Graph {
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
    // a barrier must be a node of its own, or nothing could charge for passing it
    if (w.bar) for (let b = 0; b < w.bar.length; b += 2) usage[idx[w.bar[b]]] += 2;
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
  const sWay: number[] = [];
  const sOutA: number[] = [];
  const sOutB: number[] = [];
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
        sWay.push(wi);
        sOutA.push(headingDeg(c[startI * 2], c[startI * 2 + 1], c[startI * 2 + 2], c[startI * 2 + 3]));
        sOutB.push(headingDeg(lat, lng, c[i * 2 - 2], c[i * 2 - 1]));
        for (let k = startI * 2, end = i * 2 + 2; k < end; k++) geomBuf[geomLen++] = c[k];
        geomOff.push(geomLen / 2);
      }
      startI = i;
      len = 0;
    }
  }

  const nodeCount = nLat.length;
  const segCount = sA.length;

  const nodeBar = new Uint8Array(nodeCount);
  for (let wi = 0; wi < wayList.length; wi++) {
    const bar = wayList[wi].bar;
    if (!bar) continue;
    for (let b = 0; b < bar.length; b += 2) {
      const n = junction[wayIdx[wi][bar[b]]];
      if (n >= 0) nodeBar[n] = Math.max(nodeBar[n], bar[b + 1]);
    }
  }
  const rules = new Map<number, TurnRule[]>();
  if (rawRules.length) {
    const wayOf = new Map<number, number>();
    for (let wi = 0; wi < wayList.length; wi++) wayOf.set(wayList[wi].id, wi);
    for (const r of rawRules) {
      const from = wayOf.get(r.from);
      const to = wayOf.get(r.to);
      const d = dense.get(r.via);
      if (from === undefined || to === undefined || d === undefined || junction[d] < 0) continue; // outside the loaded tiles
      const n = junction[d];
      let list = rules.get(n);
      if (!list) rules.set(n, (list = []));
      list.push({ from, to, only: r.only, mask: r.mask, hours: r.hours ?? null });
      nodeBar[n] |= NODE_HAS_RULE;
    }
  }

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
    segWay: Int32Array.from(sWay),
    segOutA: Int16Array.from(sOutA),
    segOutB: Int16Array.from(sOutB),
    nodeBar,
    rules,
    grid,
    bbox: { w, s, e, n },
  };
}

/** Heading from one point to the next, in whole degrees: cheap, and exact enough to tell a turn from going straight on. */
function headingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round((Math.atan2((lng2 - lng1) * Math.cos((lat1 * Math.PI) / 180), lat2 - lat1) * 180) / Math.PI);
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
  // The grid cells around each end are enough to know which networks are there: no need to measure thousands of roads exactly.
  const near = (p: { lat: number; lng: number }) => {
    const ids = new Set<number>();
    const rDeg = radiusM / 111_000 / Math.max(0.2, Math.cos((p.lat * Math.PI) / 180));
    const y1 = Math.floor((p.lat + rDeg) / GRID_DEG);
    const x1 = Math.floor((p.lng + rDeg) / GRID_DEG);
    for (let y = Math.floor((p.lat - rDeg) / GRID_DEG); y <= y1; y++)
      for (let x = Math.floor((p.lng - rDeg) / GRID_DEG); x <= x1; x++) {
        const segs = g.grid.get(gridKey(y, x));
        if (segs) for (const s of segs) if (label[s] >= 0) ids.add(label[s]);
      }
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

const HW_SERVICE = HW_INDEX.get('service')!;
const HW_TRACK = HW_INDEX.get('track')!;
const HW_TRUNK = HW_INDEX.get('trunk')!;
const HW_SLIP_ROADS = new Set(['motorway', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link'].map((c) => HW_INDEX.get(c)!));
const MEAN_DEG_M = 111_195;

export interface SnapPrefs {
  accept?: (seg: number) => boolean;
  /** The road named in the place's address: it wins over any nearer road within SNAP_NEAR_M. */
  street?: (roadName: string) => boolean;
  /** The address says the place is down an alley (87/4 …): small lanes are then exactly where it is. */
  alley?: boolean;
  /** How much a lane must lose to a real street: 1 for a chosen place, less for a GPS position (the driver may really be in there). */
  weight?: number;
}

const SNAP_NEAR_M = 150;

/** Metres a road counts as farther away than it is when choosing where a trip attaches. */
function attachPenalty(g: Graph, seg: number, profile: RouteProfile, alley: boolean): number {
  const c = g.segClass[seg];
  const acc = g.segAccess[seg];
  const unnamed = g.segName[seg] === 0;
  let p = 0;
  if (acc & ACCESS_SEALED) p += 200;
  if (acc & ACCESS_LOCAL) p += 40;
  if (profile !== 'foot') {
    if (acc & ACCESS_STRUCTURE) p += 40;
    if (HW_SLIP_ROADS.has(c)) p += 80;
    else if (c === HW_TRUNK) p += 10;
  }
  if (!alley) {
    if (c === HW_SERVICE) p += unnamed ? 35 : 12;
    else if (c === HW_TRACK) p += 45;
    else if (unnamed) p += 12;
  }
  return p;
}

/**
 * Where a trip should attach to the road network. The nearest line on the map is often the wrong one: a driveway beside the
 * shop, the alley behind it, the flyover above it, and following it is what sends a route through the wall to get there.
 * So: the street in the address if it is close, else the nearest road that counts as a place to arrive at, with lanes, service
 * roads, slip roads and bridges counting as farther away than they are. Falls back to the plain nearest road.
 */
export function snapEnd(g: Graph, lat: number, lng: number, profile: RouteProfile, maxDistM: number, prefs: SnapPrefs = {}): Snap | null {
  const { accept, street, alley = false, weight = 1 } = prefs;
  const kx = Math.cos((lat * Math.PI) / 180);
  const rDeg = SNAP_NEAR_M / 111_000 / Math.max(0.2, kx);
  const y1 = Math.floor((lat + rDeg) / GRID_DEG);
  const x1 = Math.floor((lng + rDeg) / GRID_DEG);
  const tested = new Set<number>();
  let bestSeg = -1;
  let bestScore = Infinity;
  for (let y = Math.floor((lat - rDeg) / GRID_DEG); y <= y1; y++)
    for (let x = Math.floor((lng - rDeg) / GRID_DEG); x <= x1; x++) {
      const segs = g.grid.get(gridKey(y, x));
      if (!segs) continue;
      for (const seg of segs) {
        if (tested.has(seg)) continue;
        tested.add(seg);
        if (!segAllowed(g, seg, profile) || (accept && !accept(seg))) continue;
        let d2 = Infinity;
        for (let p = g.segGeomOff[seg], end = g.segGeomOff[seg + 1] - 1; p < end; p++) {
          const ax = (g.geom[p * 2 + 1] - lng) * kx;
          const ay = g.geom[p * 2] - lat;
          const dx = (g.geom[p * 2 + 3] - lng) * kx - ax;
          const dy = g.geom[p * 2 + 2] - lat - ay;
          const len = dx * dx + dy * dy;
          let t = len > 0 ? -(ax * dx + ay * dy) / len : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const cx = ax + t * dx;
          const cy = ay + t * dy;
          const dd = cx * cx + cy * cy;
          if (dd < d2) d2 = dd;
        }
        const dist = Math.sqrt(d2) * MEAN_DEG_M;
        if (dist > SNAP_NEAR_M) continue;
        const named = street && g.segName[seg] !== 0 && street(g.names[g.segName[seg]]);
        const score = named ? dist - 1000 : dist + attachPenalty(g, seg, profile, alley) * weight;
        if (score < bestScore) {
          bestScore = score;
          bestSeg = seg;
        }
      }
    }
  if (bestSeg < 0) return snap(g, lat, lng, profile, maxDistM, accept);
  // the chosen road: where on it, in metres from its start
  let best: Snap | null = null;
  let acc = 0;
  for (let p = g.segGeomOff[bestSeg], end = g.segGeomOff[bestSeg + 1] - 1; p < end; p++) {
    const alat = g.geom[p * 2];
    const alng = g.geom[p * 2 + 1];
    const blat = g.geom[p * 2 + 2];
    const blng = g.geom[p * 2 + 3];
    const r = pointToSegment(lat, lng, alat, alng, blat, blng);
    const d = haversine(alat, alng, blat, blng);
    if (!best || r.dist < best.dist) {
      best = { seg: bestSeg, along: Math.min(g.segLen[bestSeg], acc + d * r.t), dist: r.dist, lat: alat + (blat - alat) * r.t, lng: alng + (blng - alng) * r.t };
    }
    acc += d;
  }
  return best;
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
