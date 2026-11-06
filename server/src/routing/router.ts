import crypto from 'node:crypto';
import { angleDiff, bearing, haversine } from '../geo.js';
import type { LatLng, RouteProfile } from '../types.js';
import { type Lang, MSG, type Msg, t as tr } from '../i18n.js';
import { normalize } from '../search.js';
import { astar, type Goal, type Seed, type TurnCost } from './astar.js';
import {
  ACCESS_LOCAL,
  ACCESS_SEALED,
  barrierAt,
  barrierDelay,
  baseSpeedKmh,
  dirAllowed,
  HW_INDEX,
  MAJOR_MAX_HW,
  roadNetworks,
  tripNetwork,
  SEARCH_VMAX_MS,
  segAllowed,
  segPoints,
  sliceSeg,
  snapEnd,
  turnBanned,
  type Graph,
  type Snap,
} from './graph.js';
import { hourOfWeek, typicalFactor, type TrafficState } from './traffic.js';

export interface RouteStep {
  instruction: string;
  maneuver: 'depart' | 'straight' | 'slight_left' | 'left' | 'sharp_left' | 'slight_right' | 'right' | 'sharp_right' | 'uturn' | 'arrive';
  name: string;
  distance: number;
  duration: number;
  lat: number;
  lng: number;
}

export interface PlannedRoute {
  id: string;
  distance: number; // meters
  duration: number; // seconds incl. live traffic, hazards and crowd
  durationFreeFlow: number; // seconds without any live adjustments
  geometry: [number, number][];
  steps: RouteStep[];
  hazardReportIds: string[];
  crowd: { othersOnRoute: number; loadIndex: number; peakUsers: number };
  passesClosure: boolean;
  label: string;
  /** what makes this option different: fastest, least traffic, main roads, shortest, or another alternative */
  kind: RouteKind;
  /** the route split into stretches coloured by traffic: live GPS where measured, else the usual pattern for this hour */
  traffic: { p: [number, number][]; l: 0 | 1 | 2; live: boolean }[];
}

export type RouteKind = 'fastest' | 'least_traffic' | 'main_roads' | 'shortest' | 'alternative';

export interface PlanResult {
  routes: PlannedRoute[];
  recommendedIndex: number;
  shares: number[];
  computeMs: number;
  snapped: { from: LatLng; to: LatLng };
  graphVersion: number;
}

export class RouteError extends Error {
  constructor(
    public code: 'NO_ROAD_NEAR_START' | 'NO_ROAD_NEAR_END' | 'NO_ROUTE' | 'TOO_FAR' | 'GRAPH_UNAVAILABLE',
    public msg: Msg,
  ) {
    super(msg.en);
  }
}

interface CostCtx {
  g: Graph;
  t: TrafficState;
  profile: RouteProfile;
  live: boolean;
  extra?: Map<number, number>;
  /** variant shaping: avoid usual/live congestion, prefer main roads, or minimise distance */
  mode?: 'least_traffic' | 'main_roads' | 'shortest';
  /** one plan's cache of each segment's base travel time (speed, live data, penalties, crowd), shared by all its searches */
  memo?: CostMemo;
  /** long trips: lanes and alleys only near the start and the end, main roads in between (the road hierarchy navigation apps use) */
  near?: Near;
  /** the few hundred metres around each end, where service roads and driveways are how you get there */
  ends?: Near;
  /** the time a driver would really take: no route preferences, a shut gate counts only as the stop at it */
  eta?: boolean;
  /** a turn ban cut the destination off: the map must be wrong, so ignore bans rather than give no route */
  noRules?: boolean;
}

interface CostMemo {
  time: Float64Array;
  /** a slot holds this plan's value only when stamped with its generation */
  stamp: Uint32Array;
  /** the traffic level of a segment, same idea */
  level: Uint8Array;
  levelStamp: Uint32Array;
  gen: number;
}

const memoPool: CostMemo = { time: new Float64Array(0), stamp: new Uint32Array(0), level: new Uint8Array(0), levelStamp: new Uint32Array(0), gen: 0 };

/** A fresh cost cache for one plan; reuses the same buffers (plans run one at a time) instead of clearing a graph-sized array. */
function newMemo(segCount: number): CostMemo {
  if (memoPool.time.length < segCount) {
    const cap = Math.ceil(segCount * 1.25);
    memoPool.time = new Float64Array(cap);
    memoPool.stamp = new Uint32Array(cap);
    memoPool.level = new Uint8Array(cap);
    memoPool.levelStamp = new Uint32Array(cap);
    memoPool.gen = 0;
  }
  if (++memoPool.gen === 0xffffffff) {
    memoPool.stamp.fill(0);
    memoPool.levelStamp.fill(0);
    memoPool.gen = 1;
  }
  return { time: memoPool.time, stamp: memoPool.stamp, level: memoPool.level, levelStamp: memoPool.levelStamp, gen: memoPool.gen };
}

/** Measured against 300 real trips at rush hour, noon and night; see docs/ARCHITECTURE.md. */
const TUNING = { nearTripM: 5_000, nearMin: 1_500, nearShare: 0.2, loose: 0.6, maxPenaltyTries: 3, rushFloor: 0.5 };

interface Near {
  lat0: number;
  lng0: number;
  lat1: number;
  lng1: number;
  /** squared radius in degrees of latitude */
  r2: number;
  /** degrees of longitude -> degrees of latitude at this latitude */
  kx: number;
}

/** Trips longer than this search lanes and alleys only within nearRadiusM of either end. */
const nearRadiusM = (tripM: number) => (tripM <= 24_000 ? Math.min(6_000, Math.max(TUNING.nearMin, tripM * TUNING.nearShare)) : Math.max(3_000, 6_000 - (tripM - 24_000) * 0.1));

function makeNear(from: LatLng, to: LatLng, tripM: number): Near | undefined {
  if (tripM <= TUNING.nearTripM) return undefined;
  const r = nearRadiusM(tripM) / 111_320;
  return { lat0: from.lat, lng0: from.lng, lat1: to.lat, lng1: to.lng, r2: r * r, kx: Math.cos((((from.lat + to.lat) / 2) * Math.PI) / 180) };
}

function isNear(g: Graph, n: Near, seg: number): boolean {
  const node = g.segA[seg];
  const la = g.lat[node];
  const lo = g.lng[node];
  let dy = la - n.lat0;
  let dx = (lo - n.lng0) * n.kx;
  if (dy * dy + dx * dx < n.r2) return true;
  dy = la - n.lat1;
  dx = (lo - n.lng1) * n.kx;
  return dy * dy + dx * dx < n.r2;
}

const END_ZONE_M = 350;
const HW_SERVICE = HW_INDEX.get('service')!;
const HW_TRACK = HW_INDEX.get('track')!;
const HW_RESIDENTIAL = HW_INDEX.get('residential')!;
const HW_TRUNK = HW_INDEX.get('trunk')!;

function makeEnds(from: LatLng, to: LatLng): Near {
  const r = END_ZONE_M / 111_320;
  return { lat0: from.lat, lng0: from.lng, lat1: to.lat, lng1: to.lng, r2: r * r, kx: Math.cos((((from.lat + to.lat) / 2) * Math.PI) / 180) };
}

/**
 * How unwilling a route is to use a road, on top of its travel time. Unnamed service roads on this map are mostly driveways and
 * lanes inside compounds, joined at gates nobody mapped: fine for leaving or reaching a place on them, not a short cut. These
 * factors shape the choice only and never reach the time shown (see `eta`).
 */
function makePreference(ctx: CostCtx) {
  const { g, profile, ends } = ctx;
  if (profile === 'foot') return (seg: number) => (g.segAccess[seg] & ACCESS_SEALED ? 3 : 1);
  const car = profile === 'car';
  return (seg: number) => {
    const acc = g.segAccess[seg];
    const cls = g.segClass[seg];
    const unnamed = g.segName[seg] === 0;
    if (!(acc & (ACCESS_LOCAL | ACCESS_SEALED)) && cls !== HW_SERVICE && cls !== HW_TRACK && !(car && cls === HW_RESIDENTIAL && unnamed)) return 1;
    const atEnd = !!ends && isNear(g, ends, seg);
    let f = 1;
    if (acc & ACCESS_SEALED) f = 8;
    if (acc & ACCESS_LOCAL) f = Math.max(f, atEnd ? 1.5 : 5);
    if (cls === HW_SERVICE) f *= unnamed ? (atEnd ? 1.2 : 2.5) : 1.1;
    else if (cls === HW_TRACK) f *= 1.5;
    // a car does not fit down most of the city's lanes, and the map rarely says which
    if (car && (cls === HW_SERVICE || (cls === HW_RESIDENTIAL && unnamed))) f *= cls === HW_SERVICE ? 1.6 : 1.3;
    return f;
  };
}

function makeEdgeCost(ctx: CostCtx) {
  const { g, t, profile, live, extra, memo, near, eta } = ctx;
  const now = Date.now();
  const prefer = makePreference(ctx);
  const usesObs = profile === 'car' || profile === 'motorbike';
  const baseTime = (seg: number): number => {
    let speed = baseSpeedKmh(g, seg, profile);
    if (live && usesObs) {
      const obs = t.obsSpeed[seg];
      // Live GPS when someone is driving there now; otherwise the speed usually seen at this hour.
      if (obs > 0) speed = Math.min(speed, Math.max(3, obs * 1.1));
      else speed = Math.max(3, t.expectedSpeed(g, seg, speed, now).speed);
    }
    let time = g.segLen[seg] / (speed / 3.6);
    if (live) {
      time *= t.penalty[seg] || 1;
      if (usesObs) time *= t.crowdMultiplier(seg);
    }
    return time;
  };
  return (seg: number, dir: number): number => {
    if (!segAllowed(g, seg, profile) || !dirAllowed(g, seg, dir, profile)) return Infinity;
    if (near && g.segClass[seg] > MAJOR_MAX_HW && !isNear(g, near, seg)) return Infinity;
    if (ctx.mode === 'shortest') return g.segLen[seg] * prefer(seg) * (extra?.get(seg) ?? 1);
    let time: number;
    if (memo) {
      if (memo.stamp[seg] === memo.gen) time = memo.time[seg];
      else {
        time = memo.time[seg] = baseTime(seg);
        memo.stamp[seg] = memo.gen;
      }
    } else time = baseTime(seg);
    if (ctx.mode === 'least_traffic' && live && usesObs) {
      let level: number;
      if (memo && memo.levelStamp[seg] === memo.gen) level = memo.level[seg];
      else {
        level = t.levelOf(g, seg, now).level;
        if (memo) {
          memo.level[seg] = level;
          memo.levelStamp[seg] = memo.gen;
        }
      }
      time *= level === 2 ? 2.2 : level === 1 ? 1.45 : 1;
    }
    if (ctx.mode === 'main_roads' && g.segClass[seg] > MAJOR_MAX_HW) time *= 1.9; // below tertiary: lanes and alleys
    if (extra) time *= extra.get(seg) ?? 1;
    return eta ? time : time * prefer(seg);
  };
}

/** Seconds at a junction, by how sharp the turn is (traffic drives on the right, so a left turn crosses the oncoming lanes). */
const TURN_S: Record<RouteProfile, { right: number; left: number; sharp: number; uturn: number }> = {
  car: { right: 5, left: 12, sharp: 18, uturn: 45 },
  motorbike: { right: 3, left: 8, sharp: 12, uturn: 30 },
  bicycle: { right: 2, left: 5, sharp: 8, uturn: 20 },
  foot: { right: 0, left: 0, sharp: 0, uturn: 0 },
};

/** What it costs to pass a node from one road to the next: the turn, any barrier, and Infinity for a banned turn. */
function makeTurn(ctx: CostCtx): TurnCost | undefined {
  const { g, profile, eta, noRules } = ctx;
  if (profile === 'foot') return undefined;
  const { adjStart, segOutA, segOutB, nodeBar } = g;
  const S = TURN_S[profile];
  // 'shortest' counts metres: a turn is worth what the time would have covered
  const unit = ctx.mode === 'shortest' ? 5 : 1;
  const now = Date.now();
  return (inSeg, inDir, node, outSeg, outDir) => {
    let t = 0;
    if (nodeBar[node] !== 0) {
      const code = barrierAt(g, node);
      if (code) t += barrierDelay(code, profile, eta);
      if (!noRules && turnBanned(g, node, inSeg, outSeg, profile, now)) return Infinity;
    }
    if (outSeg === inSeg) t += S.uturn;
    else if (adjStart[node + 1] - adjStart[node] > 2) {
      // heading on arrival is the way back along the road, turned round
      const back = inDir === 1 ? segOutB[inSeg] : segOutA[inSeg];
      const out = outDir === 1 ? segOutA[outSeg] : segOutB[outSeg];
      let d = (out - back - 180) % 360;
      if (d > 180) d -= 360;
      else if (d <= -180) d += 360;
      const a = d < 0 ? -d : d;
      if (a >= 30) t += a > 150 ? S.uturn : a > 120 ? S.sharp : d < 0 ? S.left : S.right;
    }
    return t * unit;
  };
}

interface RawPath {
  segs: number[];
  dirs: number[];
  startNode: number;
  goalNode: number;
  direct: boolean;
}

function search(g: Graph, ctx: CostCtx, from: Snap, to: Snap): RawPath | null {
  const cost = makeEdgeCost(ctx);
  const part = (seg: number, dir: number, meters: number) => {
    const c = cost(seg, dir);
    return c === Infinity ? Infinity : (c * meters) / Math.max(0.01, g.segLen[seg]);
  };
  const S = from.seg;
  const T = to.seg;
  const lenS = g.segLen[S];
  const lenT = g.segLen[T];

  const seeds: Seed[] = [];
  const toA = part(S, 0, from.along);
  const toB = part(S, 1, lenS - from.along);
  if (toA < Infinity) seeds.push({ node: g.segA[S], cost: toA, seg: S, dir: 0 });
  if (toB < Infinity) seeds.push({ node: g.segB[S], cost: toB, seg: S, dir: 1 });

  const goals: Goal[] = [];
  const fromA = part(T, 1, to.along);
  const fromB = part(T, 0, lenT - to.along);
  if (fromA < Infinity) goals.push({ node: g.segA[T], cost: fromA, seg: T, dir: 1 });
  if (fromB < Infinity) goals.push({ node: g.segB[T], cost: fromB, seg: T, dir: 0 });

  let direct = Infinity;
  if (S === T) direct = to.along >= from.along ? part(S, 1, to.along - from.along) : part(S, 0, from.along - to.along);

  // 'shortest' costs are metres, so its straight-line heuristic is in metres too (1 m per cost unit). The options after the
  // best route need not be exact, only different and sensible, so they may look at fewer roads still.
  const loose = ctx.mode || ctx.extra ? TUNING.loose : 1;
  // At rush hour every road is slower, so the estimate slows with them: the arterials' usual share of free flow at this hour.
  const rush = ctx.live ? Math.max(TUNING.rushFloor, typicalFactor(HW_TRUNK, hourOfWeek())) : 1;
  const vmax = ctx.mode === 'shortest' ? 0.85 : SEARCH_VMAX_MS[ctx.profile] * loose * rush;
  const res = seeds.length && goals.length ? astar(g, seeds, goals, cost, to, vmax, undefined, makeTurn(ctx)) : null;
  if (direct < Infinity && (!res || direct <= res.cost)) {
    return { segs: [], dirs: [], startNode: -1, goalNode: -1, direct: true };
  }
  if (!res) return null;
  return { segs: res.segs, dirs: res.dirs, startNode: res.startNode, goalNode: res.goalNode, direct: false };
}

/** The time and length of a found path, as the driver would see them. */
function evaluate(g: Graph, ctx: CostCtx, p: RawPath, from: Snap, to: Snap) {
  const shown: CostCtx = { ...ctx, eta: true, noRules: true };
  const cost = makeEdgeCost(shown);
  const turn = makeTurn(shown);
  const part = (seg: number, dir: number, m: number) => (cost(seg, dir) * m) / Math.max(0.01, g.segLen[seg]);
  if (p.direct) {
    const dir = to.along >= from.along ? 1 : 0;
    const m = Math.abs(to.along - from.along);
    return { duration: part(from.seg, dir, m), distance: m };
  }
  const startIsA = p.startNode === g.segA[from.seg];
  const goalIsA = p.goalNode === g.segA[to.seg];
  let duration = startIsA ? part(from.seg, 0, from.along) : part(from.seg, 1, g.segLen[from.seg] - from.along);
  let distance = startIsA ? from.along : g.segLen[from.seg] - from.along;
  let inSeg = from.seg;
  let inDir = startIsA ? 0 : 1;
  let node = p.startNode;
  for (let i = 0; i < p.segs.length; i++) {
    const seg = p.segs[i];
    const dir = p.dirs[i];
    if (turn) duration += turn(inSeg, inDir, node, seg, dir);
    duration += cost(seg, dir);
    distance += g.segLen[seg];
    inSeg = seg;
    inDir = dir;
    node = dir === 1 ? g.segB[seg] : g.segA[seg];
  }
  if (turn) duration += turn(inSeg, inDir, node, to.seg, goalIsA ? 1 : 0);
  duration += goalIsA ? part(to.seg, 1, to.along) : part(to.seg, 0, g.segLen[to.seg] - to.along);
  distance += goalIsA ? to.along : g.segLen[to.seg] - to.along;
  return { duration, distance };
}

interface Leg {
  name: string;
  coords: [number, number][];
  length: number;
  duration: number;
}

function buildLegs(g: Graph, ctx: CostCtx, p: RawPath, from: Snap, to: Snap): Leg[] {
  const shown: CostCtx = { ...ctx, eta: true, noRules: true };
  const cost = makeEdgeCost(shown);
  const turn = makeTurn(shown);
  const name = (seg: number) => g.names[g.segName[seg]] || '';
  const legOf = (seg: number, dir: number, coords: [number, number][], meters: number): Leg => ({
    name: name(seg),
    coords,
    length: meters,
    duration: (cost(seg, dir) * meters) / Math.max(0.01, g.segLen[seg]),
  });
  if (p.direct) {
    const dir = to.along >= from.along ? 1 : 0;
    return [legOf(from.seg, dir, sliceSeg(g, from.seg, from.along, to.along), Math.abs(to.along - from.along))];
  }
  const legs: Leg[] = [];
  const startIsA = p.startNode === g.segA[from.seg];
  const lenS = g.segLen[from.seg];
  legs.push(
    legOf(from.seg, startIsA ? 0 : 1, sliceSeg(g, from.seg, from.along, startIsA ? 0 : lenS), startIsA ? from.along : lenS - from.along),
  );
  let inSeg = from.seg;
  let inDir = startIsA ? 0 : 1;
  let node = p.startNode;
  for (let i = 0; i < p.segs.length; i++) {
    const seg = p.segs[i];
    const pts = segPoints(g, seg);
    if (p.dirs[i] === 0) pts.reverse();
    const leg = legOf(seg, p.dirs[i], pts, g.segLen[seg]);
    if (turn) leg.duration += turn(inSeg, inDir, node, seg, p.dirs[i]);
    legs.push(leg);
    inSeg = seg;
    inDir = p.dirs[i];
    node = inDir === 1 ? g.segB[seg] : g.segA[seg];
  }
  const goalIsA = p.goalNode === g.segA[to.seg];
  const lenT = g.segLen[to.seg];
  const last = legOf(to.seg, goalIsA ? 1 : 0, sliceSeg(g, to.seg, goalIsA ? 0 : lenT, to.along), goalIsA ? to.along : lenT - to.along);
  if (turn) last.duration += turn(inSeg, inDir, node, to.seg, goalIsA ? 1 : 0);
  legs.push(last);
  return legs.filter((l) => l.coords.length >= 2 && l.length > 0.5);
}

const startBearing = (c: [number, number][]) => bearing(c[0][0], c[0][1], c[Math.min(1, c.length - 1)][0], c[Math.min(1, c.length - 1)][1]);
const endBearing = (c: [number, number][]) =>
  bearing(c[Math.max(0, c.length - 2)][0], c[Math.max(0, c.length - 2)][1], c[c.length - 1][0], c[c.length - 1][1]);

function maneuverFor(delta: number): RouteStep['maneuver'] {
  const a = Math.abs(delta);
  if (a < 20) return 'straight';
  if (a > 160) return 'uturn';
  const side = delta < 0 ? 'left' : 'right';
  if (a < 45) return `slight_${side}` as RouteStep['maneuver'];
  if (a < 120) return side;
  return `sharp_${side}` as RouteStep['maneuver'];
}

const MANEUVER_EN: Record<RouteStep['maneuver'], string> = {
  depart: 'Depart',
  straight: 'Continue',
  slight_left: 'Bear left',
  left: 'Turn left',
  sharp_left: 'Sharp left',
  slight_right: 'Bear right',
  right: 'Turn right',
  sharp_right: 'Sharp right',
  uturn: 'Make a U-turn',
  arrive: 'Arrive',
};

const MANEUVER_VI: Record<RouteStep['maneuver'], string> = {
  depart: 'Xuất phát',
  straight: 'Đi thẳng',
  slight_left: 'Chếch trái',
  left: 'Rẽ trái',
  sharp_left: 'Quẹo gắt trái',
  slight_right: 'Chếch phải',
  right: 'Rẽ phải',
  sharp_right: 'Quẹo gắt phải',
  uturn: 'Quay đầu',
  arrive: 'Đến nơi',
};

function buildSteps(legs: Leg[], lang: Lang): RouteStep[] {
  const M = lang === 'en' ? MANEUVER_EN : MANEUVER_VI;
  const steps: RouteStep[] = [];
  let cur: RouteStep | null = null;
  let prevEnd = 0;
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    const sb = startBearing(leg.coords);
    const delta = i === 0 ? 0 : angleDiff(prevEnd, sb);
    const sameRoad = cur && leg.name === cur.name && Math.abs(delta) < 40;
    const minorBend = cur && !leg.name && Math.abs(delta) < 25;
    if (cur && (sameRoad || minorBend)) {
      cur.distance += leg.length;
      cur.duration += leg.duration;
    } else {
      const maneuver: RouteStep['maneuver'] = i === 0 ? 'depart' : maneuverFor(delta);
      const road = leg.name || tr(lang, 'đường không tên', 'unnamed road');
      cur = {
        maneuver,
        name: leg.name,
        instruction:
          maneuver === 'depart'
            ? tr(lang, `Xuất phát theo ${road}`, `Head out on ${road}`)
            : tr(lang, `${M[maneuver]} vào ${road}`, `${M[maneuver]} onto ${road}`),
        distance: leg.length,
        duration: leg.duration,
        lat: leg.coords[0][0],
        lng: leg.coords[0][1],
      };
      steps.push(cur);
    }
    prevEnd = endBearing(leg.coords);
  }
  const last = legs[legs.length - 1];
  if (last) {
    const end = last.coords[last.coords.length - 1];
    steps.push({ maneuver: 'arrive', name: '', instruction: tr(lang, 'Đã đến nơi', 'You have arrived'), distance: 0, duration: 0, lat: end[0], lng: end[1] });
  }
  for (const s of steps) {
    s.distance = Math.round(s.distance);
    s.duration = Math.round(s.duration);
  }
  return steps;
}

function pathSegs(p: RawPath, from: Snap, to: Snap): number[] {
  return p.direct ? [from.seg] : [from.seg, ...p.segs, to.seg];
}

function overlap(g: Graph, a: number[], b: number[]): number {
  const setB = new Set(b);
  let shared = 0;
  let lenA = 0;
  let lenB = 0;
  for (const s of a) {
    lenA += g.segLen[s];
    if (setB.has(s)) shared += g.segLen[s];
  }
  for (const s of b) lenB += g.segLen[s];
  return shared / Math.max(1, Math.min(lenA, lenB));
}

/** Route ids -> segment keys so a client can start a navigation session without resending geometry. */
const routeCache = new Map<string, { segKeys: string[]; graphVersion: number; created: number }>();
export function lookupRoute(id: string) {
  return routeCache.get(id) ?? null;
}
function remember(id: string, segKeys: string[], graphVersion: number) {
  routeCache.set(id, { segKeys, graphVersion, created: Date.now() });
  if (routeCache.size > 5000) {
    const oldest = routeCache.keys().next().value;
    if (oldest) routeCache.delete(oldest);
  }
}

export interface PlanOptions {
  profile: RouteProfile;
  alternatives?: number;
  avoidHazards?: boolean;
  /** Probabilistic recommendation among near-equal routes to spread demand (load balancing). */
  balanceCrowd?: boolean;
  random?: () => number;
  lang?: Lang;
  /** What the chosen place's address says about where it is (see streetOfAddress). */
  fromPlace?: PlaceHint | null;
  toPlace?: PlaceHint | null;
}

export interface PlaceHint {
  /** normalised street name */
  street: string;
  /** the address puts it down an alley off that street */
  alley: boolean;
}

interface Found {
  p: RawPath;
  kind: RouteKind;
}

/** What a plan was built from, so it can be scored again with fresh traffic without searching the whole graph again. */
const planInputs = new WeakMap<PlanResult, { found: Found[]; s1: Snap; s2: Snap; near?: Near; ends: Near; noRules?: boolean }>();

/**
 * Is this road the street in the address? "Đường Nguyễn Văn Cừ" and "Đại lộ Nguyễn Văn Cừ" are; "Trần Văn Cừ" is not, and neither is
 * "Hẻm 459 Nguyễn Văn Cừ": a lane named after the street is exactly the wrong place for 503 Nguyễn Văn Cừ.
 */
function streetMatcher(street: string) {
  const memo = new Map<string, boolean>();
  return (road: string) => {
    let hit = memo.get(road);
    if (hit === undefined) {
      const r = normalize(road);
      hit = r === street || r === `duong ${street}` || r === `pho ${street}` || (street.length >= 8 && r.endsWith(` ${street}`) && !/^(hem|ngo|ngach|kiet)\s/.test(r));
      memo.set(road, hit);
    }
    return hit;
  };
}

export function planRoutes(g: Graph, t: TrafficState, from: LatLng, to: LatLng, opts: PlanOptions): PlanResult {
  const t0 = performance.now();
  const profile = opts.profile;
  // Snap both ends onto the same connected road network; a nearer road cut off from it would give "no route".
  const net = tripNetwork(g, profile, from, to);
  const { label } = roadNetworks(g, profile);
  const onNet = net === null ? undefined : (seg: number) => label[seg] === net;
  const attach = (p: LatLng, hint: PlaceHint | null | undefined, weight: number) => {
    const prefs = { street: hint && !hint.alley ? streetMatcher(hint.street) : undefined, alley: hint?.alley, weight };
    return snapEnd(g, p.lat, p.lng, profile, 1500, { ...prefs, accept: onNet }) ?? snapEnd(g, p.lat, p.lng, profile, 1500, prefs);
  };
  // A start with no address is usually a GPS position, and the driver may really be in that lane.
  const s1 = attach(from, opts.fromPlace, opts.fromPlace ? 1 : 0.5);
  if (!s1) throw new RouteError('NO_ROAD_NEAR_START', MSG.noRoadStart);
  const s2 = attach(to, opts.toPlace, 1);
  if (!s2) throw new RouteError('NO_ROAD_NEAR_END', MSG.noRoadEnd);

  const live = opts.avoidHazards !== false;
  const ends = makeEnds(from, to);
  const baseCtx: CostCtx = { g, t, profile, live, memo: newMemo(g.segCount), ends, near: makeNear(from, to, haversine(from.lat, from.lng, to.lat, to.lng)) };
  const wanted = Math.max(1, Math.min(5, opts.alternatives ?? 4));

  let best = search(g, baseCtx, s1, s2);
  // A main road may be missing from the data around a long trip's middle: search every street before giving up.
  if (!best && baseCtx.near) {
    baseCtx.near = undefined;
    best = search(g, baseCtx, s1, s2);
  }
  if (!best && g.rules.size) {
    baseCtx.noRules = true;
    best = search(g, baseCtx, s1, s2);
  }
  if (!best) throw new RouteError('NO_ROUTE', MSG.noRoute);

  const found: Found[] = [{ p: best, kind: 'fastest' }];
  const bestEval = evaluate(g, baseCtx, best, s1, s2);
  const distinct = (alt: RawPath, maxOverlap: number) => {
    const altSegs = pathSegs(alt, s1, s2);
    return !found.some((f) => overlap(g, pathSegs(f.p, s1, s2), altSegs) > maxOverlap);
  };
  // Not much slower – and no long detour either (a 150 km option for a 112 km trip is no real choice).
  const acceptable = (alt: RawPath, slack: number) => {
    const ev = evaluate(g, baseCtx, alt, s1, s2);
    return ev.duration <= bestEval.duration * slack + 180 && ev.distance <= bestEval.distance * 1.3 + 1500;
  };
  // Purpose-built options first (each must really differ from what we have), then penalty-method alternatives.
  if (!best.direct) {
    for (const mode of ['least_traffic', 'main_roads', 'shortest'] as const) {
      if (found.length >= wanted) break;
      const alt = search(g, { ...baseCtx, mode }, s1, s2);
      if (alt && !alt.direct && distinct(alt, 0.85) && acceptable(alt, mode === 'shortest' ? 1.5 : 1.45)) found.push({ p: alt, kind: mode });
    }
  }
  const extra = new Map<number, number>();
  for (let attempt = 0; attempt < TUNING.maxPenaltyTries && found.length < wanted && !best.direct; attempt++) {
    for (const f of found) for (const s of f.p.segs) extra.set(s, (extra.get(s) ?? 1) * 1.45);
    const alt = search(g, { ...baseCtx, extra }, s1, s2);
    if (!alt || alt.direct) break;
    if (!distinct(alt, 0.72) || !acceptable(alt, 1.6)) continue;
    found.push({ p: alt, kind: 'alternative' });
  }
  return buildPlan(g, t, found, s1, s2, baseCtx, opts, t0);
}

/**
 * The same trip again after fresh traffic arrived (TomTom): one new search for the fastest way, then the options found
 * before are scored with the new speeds – instead of every search again (the slow part of long trips).
 */
export function replanRoutes(g: Graph, t: TrafficState, prev: PlanResult, from: LatLng, to: LatLng, opts: PlanOptions): PlanResult {
  const inp = planInputs.get(prev);
  if (!inp || prev.graphVersion !== g.version) return planRoutes(g, t, from, to, opts);
  const t0 = performance.now();
  const { s1, s2 } = inp;
  const live = opts.avoidHazards !== false;
  const baseCtx: CostCtx = { g, t, profile: opts.profile, live, memo: newMemo(g.segCount), near: inp.near, ends: inp.ends, noRules: inp.noRules };
  const best = search(g, baseCtx, s1, s2);
  const found: Found[] = [];
  if (best) found.push({ p: best, kind: 'fastest' });
  const wanted = Math.max(1, Math.min(5, opts.alternatives ?? 4));
  for (const f of inp.found) {
    if (found.length >= wanted) break;
    const segs = pathSegs(f.p, s1, s2);
    if (!found.some((x) => overlap(g, pathSegs(x.p, s1, s2), segs) > 0.85)) found.push(f);
  }
  if (!found.length) return planRoutes(g, t, from, to, opts);
  return buildPlan(g, t, found, s1, s2, baseCtx, opts, t0);
}

function buildPlan(g: Graph, t: TrafficState, found: Found[], s1: Snap, s2: Snap, baseCtx: CostCtx, opts: PlanOptions, t0: number): PlanResult {
  const lang: Lang = opts.lang ?? 'vi';
  const freeCtx: CostCtx = { g, t, profile: opts.profile, live: false, ends: baseCtx.ends };
  const routes: PlannedRoute[] = found.map(({ p, kind }) => {
    const ev = evaluate(g, baseCtx, p, s1, s2);
    const free = evaluate(g, freeCtx, p, s1, s2);
    const legs = buildLegs(g, baseCtx, p, s1, s2);
    // ~1 m precision is plenty for drawing and following a route, and long trips send thousands of points.
    const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
    const geometry: [number, number][] = [[r5(s1.lat), r5(s1.lng)]];
    for (const l of legs) for (const c of l.coords) {
      const lastPt = geometry[geometry.length - 1];
      const p: [number, number] = [r5(c[0]), r5(c[1])];
      if (lastPt[0] !== p[0] || lastPt[1] !== p[1]) geometry.push(p);
    }
    const segs = pathSegs(p, s1, s2);
    const segKeys = segs.map((s) => g.segKey[s]);
    const keySet = new Set(segKeys);
    let othersOnRoute = 0;
    for (const sess of t.sessions.values()) {
      let hit = 0;
      for (const k of sess.segKeys) if (keySet.has(k)) hit++;
      if (hit >= Math.max(2, segKeys.length * 0.3)) othersOnRoute++;
    }
    let weighted = 0;
    let total = 0;
    let peak = 0;
    let passesClosure = false;
    const hazardIds = new Set<string>();
    for (const s of segs) {
      const users = t.crowd[s] || 0;
      weighted += users * g.segLen[s];
      total += g.segLen[s];
      if (users > peak) peak = users;
      if ((t.penalty[s] || 1) >= 1000) passesClosure = true;
      for (const id of t.hazards.get(s) ?? []) hazardIds.add(id);
    }
    // Traffic colours along the route, merged into runs of the same level.
    const traffic: PlannedRoute['traffic'] = [];
    const now = Date.now();
    for (const sg of segs) {
      const { level, live: isLive } = t.levelOf(g, sg, now);
      const pts = segPoints(g, sg) as [number, number][];
      const last = traffic[traffic.length - 1];
      const tail = last?.p[last.p.length - 1];
      const same = (x?: [number, number], y?: [number, number]) => !!x && !!y && x[0] === y[0] && x[1] === y[1];
      // Segments are stored A->B; the route may drive them B->A, so orient each one to continue the run.
      const oriented = tail && same(tail, pts[pts.length - 1]) ? [...pts].reverse() : pts;
      if (last && last.l === level && last.live === isLive && same(tail, oriented[0])) last.p.push(...oriented.slice(1));
      else traffic.push({ p: [...oriented], l: level, live: isLive });
    }
    for (const run of traffic) run.p = run.p.map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5]);
    const id = crypto.randomBytes(9).toString('base64url');
    remember(id, segKeys, g.version);
    return {
      id,
      distance: Math.round(ev.distance),
      duration: Math.round(ev.duration),
      durationFreeFlow: Math.round(free.duration),
      geometry,
      steps: buildSteps(legs, lang),
      hazardReportIds: [...hazardIds],
      crowd: { othersOnRoute, loadIndex: Math.round((weighted / Math.max(1, total)) * 100) / 100, peakUsers: peak },
      passesClosure,
      label: '',
      kind,
      traffic,
    };
  });

  // Sort by live duration; closures always last.
  routes.sort((a, b) => Number(a.passesClosure) - Number(b.passesClosure) || a.duration - b.duration);
  const fastest = routes[0].duration;
  const KIND_LABEL: Record<RouteKind, [string, string]> = {
    fastest: ['Nhanh nhất', 'Fastest'],
    least_traffic: ['Ít kẹt xe nhất', 'Least traffic'],
    main_roads: ['Đường lớn, dễ đi', 'Main roads'],
    shortest: ['Ngắn nhất', 'Shortest'],
    alternative: ['Tuyến khác', 'Alternative'],
  };
  const shortestDist = Math.min(...routes.map((r) => r.distance));
  routes.forEach((r, i) => {
    const via = r.steps.filter((s) => s.name).sort((a, b) => b.distance - a.distance)[0]?.name;
    const viaTxt = via ? tr(lang, ' · qua ', ' · via ') + via : '';
    // After sorting, the quickest option is first whatever search produced it.
    if (i === 0) r.kind = 'fastest';
    else if (r.kind === 'fastest') r.kind = 'alternative';
    if (r.kind !== 'shortest' && r.distance === shortestDist && i > 0) r.kind = 'shortest';
    r.label = tr(lang, ...KIND_LABEL[r.kind]) + viaTxt;
  });

  // Load-balancing recommendation: softmax over routes within 15% of the fastest.
  const shares = routes.map((r) => {
    if (opts.balanceCrowd === false || r.passesClosure || r.duration > fastest * 1.15 + 60) return 0;
    const crowdPenalty = 1 + r.crowd.othersOnRoute * 0.02;
    return Math.exp(-((r.duration * crowdPenalty - fastest) / Math.max(30, fastest * 0.05)));
  });
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const norm = shares.map((s) => Math.round((s / sum) * 1000) / 1000);
  let recommendedIndex = 0;
  if (opts.balanceCrowd !== false) {
    let r = (opts.random ?? Math.random)();
    for (let i = 0; i < norm.length; i++) {
      r -= norm[i];
      if (r <= 0 && norm[i] > 0) {
        recommendedIndex = i;
        break;
      }
    }
  }

  const plan: PlanResult = {
    routes,
    recommendedIndex,
    shares: norm,
    computeMs: Math.round((performance.now() - t0) * 10) / 10,
    snapped: { from: { lat: s1.lat, lng: s1.lng }, to: { lat: s2.lat, lng: s2.lng } },
    graphVersion: g.version,
  };
  planInputs.set(plan, { found, s1, s2, near: baseCtx.near, ends: baseCtx.ends ?? makeEnds(s1, s2), noRules: baseCtx.noRules });
  return plan;
}

export function bboxForTrip(from: LatLng, to: LatLng, maxKm: number) {
  const d = haversine(from.lat, from.lng, to.lat, to.lng);
  if (d > maxKm * 1000) throw new RouteError('TOO_FAR', { vi: `Khoảng cách vượt quá ${maxKm} km`, en: `Trips longer than ${maxKm} km are not supported` });
  // Very long trips get a much wider box (main roads only in the middle, see GraphStore.ensure): the legal way for a
  // motorbike often leaves the straight corridor – HCMC -> Vung Tau goes round via Bien Hoa on QL51 – and finding that only
  // after a failed search costs a second road-data rebuild.
  const pad = d > 40_000 ? 0.22 : Math.min(0.08, 0.015 + (d / 111_000) * 0.25);
  return {
    s: Math.min(from.lat, to.lat) - pad,
    n: Math.max(from.lat, to.lat) + pad,
    w: Math.min(from.lng, to.lng) - pad,
    e: Math.max(from.lng, to.lng) + pad,
  };
}
