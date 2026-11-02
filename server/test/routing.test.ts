import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { astar, MinHeap } from '../src/routing/astar.ts';
import { buildGraph, HW_INDEX, snap, type WayRec } from '../src/routing/graph.ts';
import { planRoutes, replanRoutes, RouteError } from '../src/routing/router.ts';
import { TrafficState } from '../src/routing/traffic.ts';
import { haversine } from '../src/geo.ts';
import type { Report } from '../src/types.ts';

const BASE_LAT = 10.77;
const BASE_LNG = 106.69;
const STEP = 0.002; // ~220 m

/** n x n street grid; every row and column is a two-way residential street. */
function gridWays(n: number, opts: { primaryRow?: number; onewayCol?: number } = {}): WayRec[] {
  const ways: WayRec[] = [];
  const nodeId = (r: number, c: number) => r * 1000 + c + 1;
  let id = 1;
  for (let r = 0; r < n; r++) {
    const nodes: number[] = [];
    const coords: number[] = [];
    for (let c = 0; c < n; c++) {
      nodes.push(nodeId(r, c));
      coords.push(BASE_LAT + r * STEP, BASE_LNG + c * STEP);
    }
    ways.push({
      id: id++,
      nodes,
      coords,
      hw: HW_INDEX.get(r === opts.primaryRow ? 'primary' : 'residential')!,
      oneway: 0,
      maxspeed: 0,
      name: `Row ${r}`,
      access: 0,
    });
  }
  for (let c = 0; c < n; c++) {
    const nodes: number[] = [];
    const coords: number[] = [];
    for (let r = 0; r < n; r++) {
      nodes.push(nodeId(r, c));
      coords.push(BASE_LAT + r * STEP, BASE_LNG + c * STEP);
    }
    ways.push({
      id: id++,
      nodes,
      coords,
      hw: HW_INDEX.get('residential')!,
      oneway: c === opts.onewayCol ? 1 : 0,
      maxspeed: 0,
      name: `Col ${c}`,
      access: 0,
    });
  }
  return ways;
}

const P = (r: number, c: number) => ({ lat: BASE_LAT + r * STEP, lng: BASE_LNG + c * STEP });

test('MinHeap pops in ascending order', () => {
  const h = new MinHeap(2);
  const vals = [5, 1, 9, 3, 7, 2, 8];
  vals.forEach((v) => h.push(v, v));
  const out: number[] = [];
  while (h.size) out.push(h.pop());
  assert.deepEqual(out, [...vals].sort((a, b) => a - b));
});

test('graph compresses to junctions', () => {
  const g = buildGraph(gridWays(5));
  assert.equal(g.nodeCount, 25);
  assert.equal(g.segCount, 2 * 5 * 4);
});

test('A* finds the same optimum as Dijkstra (h = 0)', () => {
  const g = buildGraph(gridWays(8));
  const cost = (seg: number) => g.segLen[seg];
  const src = 0;
  for (const dst of [7, 27, 63, 44]) {
    const tgt = { lat: g.lat[dst], lng: g.lng[dst] };
    const a = astar(g, [{ node: src, cost: 0 }], [{ node: dst, cost: 0 }], cost, tgt, 1)!;
    const d = astar(g, [{ node: src, cost: 0 }], [{ node: dst, cost: 0 }], cost, tgt, Infinity)!;
    assert.ok(Math.abs(a.cost - d.cost) < 1e-6, `dst ${dst}`);
    assert.ok(a.expanded <= d.expanded, 'heuristic should not expand more than Dijkstra');
    const manhattan = haversine(g.lat[src], g.lng[src], g.lat[src], g.lng[dst]) + haversine(g.lat[src], g.lng[dst], g.lat[dst], g.lng[dst]);
    assert.ok(Math.abs(a.cost - manhattan) < 2, 'grid shortest path equals manhattan distance');
  }
});

test('snap projects onto the nearest segment', () => {
  const g = buildGraph(gridWays(4));
  const s = snap(g, BASE_LAT + 0.00005, BASE_LNG + STEP * 0.5, 'car')!;
  assert.ok(s.dist < 10);
  assert.ok(Math.abs(s.along - g.segLen[s.seg] / 2) < 5);
});

test('planRoutes returns alternatives and localized steps', () => {
  const g = buildGraph(gridWays(8, { primaryRow: 4 }));
  const t = new TrafficState();
  t.attach(g);
  t.recomputePenalties([]);
  const res = planRoutes(g, t, P(0, 0), P(7, 7), { profile: 'car', alternatives: 3, random: () => 0, lang: 'en' });
  assert.ok(res.routes.length >= 2, 'expected at least one alternative');
  assert.ok(res.routes[0].duration <= res.routes[1].duration);
  assert.equal(res.routes[0].steps.at(-1)!.maneuver, 'arrive');
  assert.match(res.routes[0].steps[0].instruction, /^Head out on/);
  const sum = res.shares.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 0.01);
});

test('oneway streets are respected for vehicles but not pedestrians', () => {
  const g = buildGraph(gridWays(3, { onewayCol: 1 }));
  const t = new TrafficState();
  t.attach(g);
  t.recomputePenalties([]);
  // Col 1 is oneway northbound (row 0 -> row 2). Going south along it must detour for cars.
  const car = planRoutes(g, t, P(2, 1), P(0, 1), { profile: 'car', alternatives: 1 });
  const foot = planRoutes(g, t, P(2, 1), P(0, 1), { profile: 'foot', alternatives: 1 });
  assert.ok(car.routes[0].distance > foot.routes[0].distance + 300);
});

test('active construction report pushes the route away and is listed as a hazard', () => {
  const g = buildGraph(gridWays(6));
  const t = new TrafficState();
  t.attach(g);
  const now = Date.now();
  const block: Report = {
    id: 'r1', deviceId: 'd', type: 'closure', lat: P(0, 2.5).lat, lng: P(0, 2.5).lng, line: null, title: 'closed',
    description: '', photos: [], photoHashes: [], severity: 'high', status: 'active', verifiedBy: 'mod', ai: null, flags: [],
    upvotes: 0, downvotes: 0, score: 0, reporterLat: null, reporterLng: null, createdAt: now, updatedAt: now, expiresAt: null,
    reviewedBy: 'm', reviewNote: null, source: 'user',
  };
  const before = planRoutes(g, t, P(0, 0), P(0, 5), { profile: 'motorbike', alternatives: 1 });
  t.recomputePenalties([block]);
  const after = planRoutes(g, t, P(0, 0), P(0, 5), { profile: 'motorbike', alternatives: 1 });
  assert.ok(after.routes[0].distance > before.routes[0].distance, 'should detour around closure');
  assert.equal(after.routes[0].passesClosure, false);
});

test('crowded segments raise ETA (BPR) and shift recommendation', () => {
  const g = buildGraph(gridWays(6));
  const t = new TrafficState();
  t.attach(g);
  t.recomputePenalties([]);
  const first = planRoutes(g, t, P(0, 0), P(0, 5), { profile: 'car', alternatives: 1 });
  const id = first.routes[0].id;
  // Simulate 40 devices navigating the same route
  for (let i = 0; i < 40; i++) t.startNav(`dev${i}`, id, routeKeys(g, first.routes[0].geometry));
  t.refresh();
  const crowded = planRoutes(g, t, P(0, 0), P(0, 5), { profile: 'car', alternatives: 1 });
  assert.ok(crowded.routes[0].duration >= first.routes[0].duration);
});

function routeKeys(g: ReturnType<typeof buildGraph>, geometry: [number, number][]) {
  const keys = new Set<string>();
  for (const [lat, lng] of geometry) {
    const s = snap(g, lat, lng, null, 5);
    if (s) keys.add(g.segKey[s.seg]);
  }
  return [...keys];
}

test('routing far outside the graph reports a clear error', () => {
  const g = buildGraph(gridWays(3));
  const t = new TrafficState();
  t.attach(g);
  assert.throws(
    () => planRoutes(g, t, { lat: 21.0, lng: 105.8 }, P(1, 1), { profile: 'car' }),
    (e: unknown) => e instanceof RouteError && e.code === 'NO_ROAD_NEAR_START',
  );
});

test('traffic colours: red when crawling, yellow when slower than normal for the hour, green otherwise', async () => {
  const { flowLevel, hourOfWeek } = await import('../src/routing/traffic.ts');
  assert.equal(flowLevel(5, 35, 30), 2, 'crawling is red');
  assert.equal(flowLevel(12, 35, 30), 2, 'under 40 % of free flow is red');
  assert.equal(flowLevel(20, 35, 30), 1, 'slower than usual for this hour is yellow');
  assert.equal(flowLevel(20, 35, 20), 1, 'under 65 % of free flow is yellow even if that is normal');
  assert.equal(flowLevel(30, 35, 30), 0, 'normal speed is green');
  // Monday 07:30 in Vietnam = Monday 00:30 UTC
  assert.equal(hourOfWeek(Date.UTC(2026, 9, 19, 0, 30)), 7);
  // Sunday 23:00 Vietnam -> last bucket
  assert.equal(hourOfWeek(Date.UTC(2026, 9, 25, 16, 0)), 167);
});

test('baseline learning: "normal for this hour" appears after enough samples and survives export/import', async () => {
  const { TrafficState } = await import('../src/routing/traffic.ts');
  const t = new TrafficState();
  const priv = t as unknown as { learnBaseline(k: string, v: number, ts: number): void };
  const ts = Date.UTC(2026, 9, 19, 1, 0);
  for (let i = 0; i < 4; i++) priv.learnBaseline('w1:1', 30, ts);
  assert.equal(t.typicalSpeed('w1:1', ts), null, 'not enough history yet');
  priv.learnBaseline('w1:1', 20, ts);
  assert.equal(Math.round(t.typicalSpeed('w1:1', ts)!), 28);
  const t2 = new TrafficState();
  t2.importBaseline(JSON.parse(JSON.stringify(t.exportBaseline())));
  assert.equal(Math.round(t2.typicalSpeed('w1:1', ts)!), 28);
});

test('rush-hour pattern: arterials slow down at 8:00 and 17:30 on weekdays, roads are free at night', async () => {
  const { typicalFactor } = await import('../src/routing/traffic.ts');
  const PRIMARY = 4;
  const RESIDENTIAL = 11;
  const mon = (h: number) => h; // Monday hour-of-week
  assert.ok(typicalFactor(PRIMARY, mon(8)) < 0.5, 'Monday 8:00 on a primary road is congested');
  assert.ok(typicalFactor(PRIMARY, mon(17)) < 0.5);
  assert.equal(typicalFactor(PRIMARY, mon(3)), 1 - 0.62 * 0.05);
  assert.ok(typicalFactor(RESIDENTIAL, mon(8)) > typicalFactor(PRIMARY, mon(8)), 'side streets suffer less');
  assert.ok(typicalFactor(PRIMARY, 6 * 24 + 8) > typicalFactor(PRIMARY, mon(8)), 'Sunday morning is lighter than Monday morning');
});

test('options are labelled by purpose and carry traffic colours along the whole route', () => {
  const g = buildGraph(gridWays(8, { primaryRow: 3 }));
  const t = new TrafficState();
  t.attach(g);
  const res = planRoutes(g, t, P(0, 0), P(7, 7), { profile: 'motorbike', alternatives: 5, random: () => 0, lang: 'vi' });
  assert.ok(res.routes.length >= 2);
  assert.equal(res.routes[0].kind, 'fastest');
  assert.match(res.routes[0].label, /^Nhanh nhất/);
  for (const r of res.routes) {
    assert.ok(['fastest', 'least_traffic', 'main_roads', 'shortest', 'alternative'].includes(r.kind));
    assert.ok(r.traffic.length >= 1 && r.traffic.every((run) => run.p.length >= 2 && [0, 1, 2].includes(run.l)));
    assert.ok(r.traffic.every((run) => run.live === false), 'no GPS in this test: colours are the hourly pattern, flagged as not live');
  }
});

test('TomTom live speeds: fetched per road point, cached, and shown as live red/yellow on the route', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { tomtomKey: 'tt-test', tomtomDailyLimit: 100 });
  const { tomtomSpeeds } = await import('../src/routing/live-sources.ts');
  let calls = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(JSON.stringify({ flowSegmentData: { currentSpeed: 8, freeFlowSpeed: 40 } }));
  }) as typeof fetch;
  try {
    const g = buildGraph(gridWays(8, { primaryRow: 3 }));
    const t = new TrafficState();
    t.attach(g);
    const plan = planRoutes(g, t, P(0, 0), P(7, 7), { profile: 'motorbike', alternatives: 1, random: () => 0 });
    const { lookupRoute } = await import('../src/routing/router.ts');
    const pts = t.samplePoints(lookupRoute(plan.routes[0].id)!.segKeys, 4);
    assert.ok(pts.length >= 1 && pts.length <= 4);
    const speeds = await tomtomSpeeds(pts);
    assert.equal(speeds.size, pts.length);
    await tomtomSpeeds(pts);
    assert.equal(calls, pts.length, 'second request served from cache');
    for (const [k, v] of speeds) t.injectExternal(k, v.current, v.free);
    t.refresh();
    const seg = g.segKey.indexOf(pts[0].key);
    assert.deepEqual(t.levelOf(g, seg), { level: 2, live: true }, '8 of 40 km/h is a live jam');
    const again = planRoutes(g, t, P(0, 0), P(7, 7), { profile: 'motorbike', alternatives: 1, random: () => 0 });
    const usedKeys = new Set(lookupRoute(again.routes[0].id)!.segKeys);
    const stillJammed = pts.filter((p) => usedKeys.has(p.key)).length;
    assert.ok(stillJammed < pts.length || again.routes[0].traffic.some((r) => r.live && r.l === 2), 'the new plan avoids the jam or shows it in red');
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(config, { tomtomKey: '' });
  }
});

test('a start next to an isolated road (compound, cut-off piece) still routes: it snaps onto the connected network', () => {
  const ways = gridWays(4);
  // a short service road 15 m from the query point, not connected to anything
  ways.push({
    id: 999,
    nodes: [900001, 900002],
    coords: [BASE_LAT - 0.0006, BASE_LNG + 0.0005, BASE_LAT - 0.0006, BASE_LNG + 0.0025],
    hw: HW_INDEX.get('service')!,
    oneway: 0,
    maxspeed: 0,
    name: 'Isolated',
    access: 0,
  });
  const g = buildGraph(ways);
  const t = new TrafficState();
  t.attach(g);
  const from = { lat: BASE_LAT - 0.00075, lng: BASE_LNG + 0.0015 };
  const nearest = snap(g, from.lat, from.lng, 'car', 1500)!;
  assert.equal(g.names[g.segName[nearest.seg]], 'Isolated', 'the plain nearest road is the cut-off one');
  const res = planRoutes(g, t, from, P(3, 3), { profile: 'car' });
  assert.ok(res.routes.length >= 1);
});

test('a trip inside an area cut off from the biggest loaded network (tiles in between unloaded) still routes', () => {
  // big network far away + a small separate grid where the whole trip is
  const far = gridWays(8).map((w) => ({ ...w, id: w.id + 5000, nodes: w.nodes.map((n) => n + 500_000), coords: w.coords.map((c, i) => (i % 2 ? c + 0.2 : c)) }));
  const g = buildGraph([...gridWays(3), ...far]);
  const t = new TrafficState();
  t.attach(g);
  const res = planRoutes(g, t, P(0, 0), P(2, 2), { profile: 'motorbike' });
  assert.ok(res.routes.length >= 1);
});

/** A straight way north from BASE, `n` steps of STEP, at a longitude offset (in steps). */
function lineWay(id: number, hw: string, col: number, n: number, firstNode: number): WayRec {
  const nodes: number[] = [];
  const coords: number[] = [];
  for (let r = 0; r <= n; r++) {
    nodes.push(firstNode + r);
    coords.push(BASE_LAT + r * STEP, BASE_LNG + col * STEP);
  }
  return { id, nodes, coords, hw: HW_INDEX.get(hw)!, oneway: 0, maxspeed: 0, name: `${hw} ${id}`, access: 0 };
}

const link = (id: number, a: number, b: number, r: number, hw = 'residential'): WayRec => ({
  id,
  nodes: [a, b],
  coords: [BASE_LAT + r * STEP, BASE_LNG, BASE_LAT + r * STEP, BASE_LNG + 2 * STEP],
  hw: HW_INDEX.get(hw)!,
  oneway: 0,
  maxspeed: 0,
  name: `link ${id}`,
  access: 0,
});

test('long trips use lanes only near the start and the end, main roads in between', () => {
  // A 13 km residential street with a primary road beside it; rungs every ~2 km join the two. The primary is signed
  // 20 km/h, so the lane would be quicker: a search over every street takes the lane, the road hierarchy keeps to the primary.
  const N = 60;
  const ways = [lineWay(1, 'residential', 0, N, 1), { ...lineWay(2, 'primary', 2, N, 1001), maxspeed: 20 }];
  for (let r = 0, id = 10; r <= N; r += 10, id++) ways.push(link(id, 1 + r, 1001 + r, r));
  const g = buildGraph(ways);
  const t = new TrafficState();
  t.attach(g);
  const res = planRoutes(g, t, P(0, 0), P(N, 0), { profile: 'motorbike', alternatives: 1, random: () => 0 });
  const r = res.routes[0];
  const mid = r.geometry.filter(([lat]) => Math.abs(lat - (BASE_LAT + (N / 2) * STEP)) < 0.01);
  assert.ok(mid.length > 0 && mid.every(([, lng]) => Math.abs(lng - (BASE_LNG + 2 * STEP)) < 1e-6), 'the middle of the trip is on the primary road');
});

test('a long trip that only has lanes still routes (no main road to keep to)', () => {
  const g = buildGraph([lineWay(1, 'residential', 0, 60, 1)]);
  const t = new TrafficState();
  t.attach(g);
  const res = planRoutes(g, t, P(0, 0), P(60, 0), { profile: 'motorbike', alternatives: 1, random: () => 0 });
  assert.ok(res.routes[0].distance > 12_000);
});

test('replanning with fresh traffic keeps the options and follows a new jam', () => {
  const g = buildGraph(gridWays(8, { primaryRow: 3 }));
  const t = new TrafficState();
  t.attach(g);
  t.recomputePenalties([]);
  const opts = { profile: 'motorbike' as const, alternatives: 3, random: () => 0 };
  const plan = planRoutes(g, t, P(0, 0), P(7, 7), opts);
  const same = replanRoutes(g, t, plan, P(0, 0), P(7, 7), opts);
  assert.equal(same.routes.length, plan.routes.length);
  assert.equal(same.routes[0].duration, plan.routes[0].duration);
  // the primary row jams (live 3 km/h): the replan must not stay on it as the fastest way
  for (let s = 0; s < g.segCount; s++) if (g.segClass[s] === HW_INDEX.get('primary')) t.injectExternal(g.segKey[s], 3, 40);
  t.refresh();
  const jammed = replanRoutes(g, t, plan, P(0, 0), P(7, 7), opts);
  const fresh = planRoutes(g, t, P(0, 0), P(7, 7), opts);
  assert.equal(jammed.routes[0].duration, fresh.routes[0].duration, 'the fastest way is searched again with the new speeds');
  assert.ok(jammed.routes.length >= 2, 'the earlier options are kept as alternatives');
});
