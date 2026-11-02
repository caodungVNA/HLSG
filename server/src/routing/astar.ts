import { haversine } from '../geo.js';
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
}

export interface Goal {
  node: number;
  /** Cost (seconds) from the node to the true end point. */
  cost: number;
}

/** Cost (seconds) of traversing `seg` in direction `dir` (1 = A->B). Return Infinity if not allowed. */
export type EdgeCost = (seg: number, dir: number) => number;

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
 * Search state shared by every A* run (the server searches one at a time). A node's slots count as fresh (cost Infinity,
 * open, no parent) until this run's generation stamps them, so a run costs what it explores, not the size of the graph:
 * a 3 km trip in a 500k-segment graph no longer clears seven graph-sized arrays first.
 */
const pool = {
  cap: 0,
  gen: 0,
  stamp: new Uint32Array(0),
  gScore: new Float64Array(0),
  closed: new Uint8Array(0),
  prevNode: new Int32Array(0),
  prevSeg: new Int32Array(0),
  prevDir: new Uint8Array(0),
  goalCost: new Float64Array(0),
};

function claim(size: number) {
  if (pool.cap < size) {
    const cap = Math.ceil(size * 1.25);
    pool.cap = cap;
    pool.gen = 0;
    pool.stamp = new Uint32Array(cap);
    pool.gScore = new Float64Array(cap);
    pool.closed = new Uint8Array(cap);
    pool.prevNode = new Int32Array(cap);
    pool.prevSeg = new Int32Array(cap);
    pool.prevDir = new Uint8Array(cap);
    pool.goalCost = new Float64Array(cap);
  }
  if (++pool.gen === 0xffffffff) {
    pool.stamp.fill(0);
    pool.gen = 1;
  }
  return pool;
}

/**
 * A* search (Dijkstra's uniform-cost expansion guided by a greedy, admissible distance heuristic):
 *   f(n) = g(n) + h(n),  h(n) = straightLineDistance(n, target) / vmax
 *
 * Multiple seeds and goals let the search start/end in the middle of a road segment:
 * a virtual goal node (index = nodeCount) is reached from every goal node with its extra cost.
 */
export function astar(
  g: Graph,
  seeds: Seed[],
  goals: Goal[],
  edgeCost: EdgeCost,
  target: { lat: number; lng: number },
  vmaxMs: number,
  maxExpanded = 2_000_000,
): AStarResult | null {
  const N = g.nodeCount;
  const GOAL = N;
  const { gen, stamp, gScore, closed, prevNode, prevSeg, prevDir, goalCost } = claim(N + 1);
  const touch = (n: number) => {
    if (stamp[n] !== gen) {
      stamp[n] = gen;
      gScore[n] = Infinity;
      closed[n] = 0;
      prevNode[n] = -1;
      prevSeg[n] = -1;
      goalCost[n] = Infinity;
    }
  };
  touch(GOAL);
  for (const gl of goals) {
    touch(gl.node);
    if (gl.cost < goalCost[gl.node]) goalCost[gl.node] = gl.cost;
  }

  const invV = 1 / vmaxMs;
  const h = (n: number) => (n === GOAL ? 0 : haversine(g.lat[n], g.lng[n], target.lat, target.lng) * invV);

  const heap = new MinHeap(4096);
  for (const s of seeds) {
    touch(s.node);
    if (s.cost < gScore[s.node]) {
      gScore[s.node] = s.cost;
      heap.push(s.cost + h(s.node), s.node);
    }
  }

  let expanded = 0;
  while (heap.size > 0) {
    const u = heap.pop();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === GOAL) break;
    if (++expanded > maxExpanded) return null;
    const gu = gScore[u];

    const gc = goalCost[u];
    if (gc < Infinity && gu + gc < gScore[GOAL]) {
      gScore[GOAL] = gu + gc;
      prevNode[GOAL] = u;
      prevSeg[GOAL] = -1;
      heap.push(gScore[GOAL], GOAL);
    }

    for (let p = g.adjStart[u], end = g.adjStart[u + 1]; p < end; p++) {
      const seg = g.adjSeg[p];
      const dir = g.adjDir[p];
      const v = dir === 1 ? g.segB[seg] : g.segA[seg];
      touch(v);
      if (closed[v]) continue;
      const c = edgeCost(seg, dir);
      if (!(c < Infinity)) continue;
      const ng = gu + c;
      if (ng < gScore[v]) {
        gScore[v] = ng;
        prevNode[v] = u;
        prevSeg[v] = seg;
        prevDir[v] = dir;
        heap.push(ng + h(v), v);
      }
    }
  }

  if (!(gScore[GOAL] < Infinity)) return null;

  const goalNode = prevNode[GOAL];
  const nodes: number[] = [];
  const segs: number[] = [];
  const dirs: number[] = [];
  let cur = goalNode;
  while (cur !== -1) {
    nodes.push(cur);
    if (prevSeg[cur] === -1) break;
    segs.push(prevSeg[cur]);
    dirs.push(prevDir[cur]);
    cur = prevNode[cur];
  }
  nodes.reverse();
  segs.reverse();
  dirs.reverse();
  return { cost: gScore[GOAL], nodes, segs, dirs, startNode: nodes[0], goalNode, expanded };
}
