import type { Graph } from './graph.js';

/** Binary min-heap keyed by float priority, storing int32 ids. Lazy deletion is handled by the caller. */
export class MinHeap {
  private keys: Float64Array;
  private vals: Int32Array;
  size = 0;

  constructor(capacity = 1024) {
    this.keys = new Float64Array(capacity);
    this.vals = new Int32Array(capacity);
  }

  push(key: number, val: number) {
    if (this.size === this.keys.length) {
      const k = new Float64Array(this.size * 2);
      k.set(this.keys);
      this.keys = k;
      const v = new Int32Array(this.size * 2);
      v.set(this.vals);
      this.vals = v;
    }
    let i = this.size++;
    const keys = this.keys;
    const vals = this.vals;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }

  peekKey(): number {
    return this.keys[0];
  }

  pop(): number {
    const keys = this.keys;
    const vals = this.vals;
    const top = vals[0];
    const lastK = keys[--this.size];
    const lastV = vals[this.size];
    let i = 0;
    const n = this.size;
    while (true) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && keys[c + 1] < keys[c]) c++;
      if (keys[c] >= lastK) break;
      keys[i] = keys[c];
      vals[i] = vals[c];
      i = c;
    }
    keys[i] = lastK;
    vals[i] = lastV;
    return top;
  }
}

export interface Seed {
  node: number;
  /** Cost (seconds) to reach the node from the true start point. */
  cost: number;
  /** The road the trip arrives at `node` on, so the first junction can charge its turn. */
  seg?: number;
  dir?: number;
}

export interface Goal {
  node: number;
  /** Cost (seconds) from the node to the true end point. */
  cost: number;
  /** The road the trip leaves `node` on to reach the end point, so the last junction can charge its turn. */
  seg?: number;
  dir?: number;
}

/** Cost (seconds) of traversing `seg` in direction `dir` (1 = A->B). Return Infinity if not allowed. */
export type EdgeCost = (seg: number, dir: number) => number;

/** Cost (seconds) of passing `node` from one road to the next: the turn and any barrier. Infinity = forbidden. */
export type TurnCost = (inSeg: number, inDir: number, node: number, outSeg: number, outDir: number) => number;

export interface AStarResult {
  cost: number;
  /** Node sequence from first seed node to last goal node. */
  nodes: number[];
  segs: number[];
  dirs: number[];
  startNode: number;
  goalNode: number;
  expanded: number;
}

/**
 * Search state shared by every A* run (the server searches one at a time). A state's slots count as fresh (cost Infinity,
 * open, no parent) until this run's generation stamps them, so a run costs what it explores, not the size of the graph:
 * a 3 km trip in a 500k-segment graph no longer clears graph-sized arrays first.
 */
const pool = {
  cap: 0,
  gen: 0,
  stamp: new Uint32Array(0),
  gScore: new Float64Array(0),
  closed: new Uint8Array(0),
  prev: new Int32Array(0),
};

function claim(size: number) {
  if (pool.cap < size) {
    const cap = Math.ceil(size * 1.25);
    pool.cap = cap;
    pool.gen = 0;
    pool.stamp = new Uint32Array(cap);
    pool.gScore = new Float64Array(cap);
    pool.closed = new Uint8Array(cap);
    pool.prev = new Int32Array(cap);
  }
  if (++pool.gen === 0xffffffff) {
    pool.stamp.fill(0);
    pool.gen = 1;
  }
  return pool;
}

const DEG_M = 111_195 * 0.999;

/**
 * A* over directed road pieces rather than junctions:
 *   f(s) = g(s) + h(s),  h(s) = straightLineDistance(head of s, target) / vmax
 *
 * A state is "just drove half-edge p", so a junction can be reached several ways at once. That is what makes turns and turn
 * bans exact: when the left turn from one road is banned, the way round the block can still come back to the same junction
 * from another road and turn there, which a search over junctions would have thrown away as already visited.
 *
 * Seeds and goals let the search start/end in the middle of a road segment: seeds are extra states after the half-edges,
 * and a virtual goal state (the last one) is reached from every goal node with its extra cost.
 *
 * With vmaxMs at or above every real speed the heuristic is admissible and the result optimal; a lower vmaxMs trades a
 * little optimality for far fewer states (weighted A*).
 */
export function astar(
  g: Graph,
  seeds: Seed[],
  goals: Goal[],
  edgeCost: EdgeCost,
  target: { lat: number; lng: number },
  vmaxMs: number,
  maxExpanded = 2_000_000,
  turn?: TurnCost,
): AStarResult | null {
  const { adjStart, adjSeg, adjDir, segA, segB, lat, lng } = g;
  const H = adjSeg.length;
  const GOAL = H + seeds.length;
  const { gen, stamp, gScore, closed, prev } = claim(GOAL + 1);
  const touch = (s: number) => {
    if (stamp[s] !== gen) {
      stamp[s] = gen;
      gScore[s] = Infinity;
      closed[s] = 0;
      prev[s] = -1;
    }
  };
  touch(GOAL);

  // Equirectangular distance: as good as haversine at this scale, and this runs for every state pushed.
  const invV = DEG_M / vmaxMs;
  const kx = Math.cos((target.lat * Math.PI) / 180);
  const tLat = target.lat;
  const tLng = target.lng;
  const h = (n: number) => {
    const dy = lat[n] - tLat;
    const dx = (lng[n] - tLng) * kx;
    return Math.sqrt(dx * dx + dy * dy) * invV;
  };

  const heap = new MinHeap(4096);
  for (let i = 0; i < seeds.length; i++) {
    const st = H + i;
    touch(st);
    gScore[st] = seeds[i].cost;
    heap.push(seeds[i].cost + h(seeds[i].node), st);
  }

  let expanded = 0;
  let pick = -1;
  while (heap.size > 0) {
    const st = heap.pop();
    if (closed[st]) continue;
    closed[st] = 1;
    if (st === GOAL) break;
    if (++expanded > maxExpanded) return null;
    const gu = gScore[st];

    // where this state stands, and on which road it got there
    let u: number;
    let inSeg: number;
    let inDir: number;
    if (st >= H) {
      const s = seeds[st - H];
      u = s.node;
      inSeg = s.seg ?? -1;
      inDir = s.dir ?? 0;
    } else {
      inSeg = adjSeg[st];
      inDir = adjDir[st];
      u = inDir === 1 ? segB[inSeg] : segA[inSeg];
    }

    for (let i = 0; i < goals.length; i++) {
      const gl = goals[i];
      if (gl.node !== u) continue;
      const t = turn && inSeg >= 0 && gl.seg !== undefined ? turn(inSeg, inDir, u, gl.seg, gl.dir ?? 1) : 0;
      if (t === Infinity) continue;
      const total = gu + t + gl.cost;
      if (total < gScore[GOAL]) {
        gScore[GOAL] = total;
        prev[GOAL] = st;
        pick = i;
        heap.push(total, GOAL);
      }
    }

    const first = adjStart[u];
    const end = adjStart[u + 1];
    const deadEnd = end - first <= 1;
    for (let p = first; p < end; p++) {
      const seg = adjSeg[p];
      // no driving straight back down the road just driven, unless it is the only way out
      if (seg === inSeg && !deadEnd) continue;
      touch(p);
      if (closed[p]) continue;
      const dir = adjDir[p];
      const c = edgeCost(seg, dir);
      if (!(c < Infinity)) continue;
      const t = turn && inSeg >= 0 ? turn(inSeg, inDir, u, seg, dir) : 0;
      if (t === Infinity) continue;
      const ng = gu + c + t;
      if (ng < gScore[p]) {
        gScore[p] = ng;
        prev[p] = st;
        heap.push(ng + h(dir === 1 ? segB[seg] : segA[seg]), p);
      }
    }
  }

  if (pick < 0 || !(gScore[GOAL] < Infinity)) return null;

  const goalNode = goals[pick].node;
  const nodes: number[] = [];
  const segs: number[] = [];
  const dirs: number[] = [];
  let cur = prev[GOAL];
  while (cur < H) {
    const seg = adjSeg[cur];
    const dir = adjDir[cur];
    segs.push(seg);
    dirs.push(dir);
    nodes.push(dir === 1 ? segB[seg] : segA[seg]);
    cur = prev[cur];
  }
  const startNode = seeds[cur - H].node;
  nodes.push(startNode);
  nodes.reverse();
  segs.reverse();
  dirs.reverse();
  return { cost: gScore[GOAL], nodes, segs, dirs, startNode, goalNode, expanded };
}
