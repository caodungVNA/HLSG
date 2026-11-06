import './setup.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { Obstacles, parseOplBarrier, parseOplRestriction, parseOplWay, parseRuleHours, tilesOfWay, unescapeOpl } from '../src/cli/graph-seed.ts';
import { ACCESS_LOCAL, ACCESS_SEALED, ACCESS_STRUCTURE, BAR_CLOSED, BAR_GATE, buildGraph, HW_INDEX, RULE_BICYCLE, RULE_CAR, RULE_MOTORBIKE } from '../src/routing/graph.ts';

test('barrier nodes: what they mean, and that nothing else counts', () => {
  assert.deepEqual(parseOplBarrier('n5 Tbarrier=gate,access=no x106.7 y10.7'), [5, BAR_CLOSED]);
  assert.deepEqual(parseOplBarrier('n6 Tbarrier=gate x106.7 y10.7'), [6, BAR_GATE]);
  assert.equal(parseOplBarrier('n7 Tbarrier=kerb x106.7 y10.7'), null);
  assert.equal(parseOplBarrier('w8 Tbarrier=gate Nn1x1y1'), null);
});

test('a way picks up the barriers standing on it, and each becomes a node of the graph', () => {
  const barriers = new Map([[2, BAR_CLOSED]]);
  const w = parseOplWay('w1 Thighway=service Nn1x106.70y10.70,n2x106.71y10.70,n3x106.72y10.70', barriers)!;
  assert.deepEqual(w.bar, [1, BAR_CLOSED]);
  assert.equal(parseOplWay('w2 Thighway=service Nn1x106.70y10.70,n3x106.72y10.70', barriers)!.bar, undefined);
  const g = buildGraph([w]);
  assert.equal(g.nodeCount, 3, 'without its own node nothing could charge for passing the gate');
  assert.equal(g.segCount, 2);
});

test('road tags: local-only roads, bridges and tunnels', () => {
  const access = (tags: string) => parseOplWay(`w1 T${tags} Nn1x106.70y10.70,n2x106.71y10.70`)!.access;
  assert.ok(access('highway=service,service=driveway') & ACCESS_LOCAL);
  assert.ok(access('highway=service,service=parking_aisle') & ACCESS_LOCAL);
  assert.equal(access('highway=service,service=alley') & ACCESS_LOCAL, 0, 'an alley is a street here');
  assert.ok(access('highway=residential,access=customers') & ACCESS_LOCAL);
  assert.ok(access('highway=residential,motor_vehicle=destination') & ACCESS_LOCAL);
  assert.ok(access('highway=service,indoor=yes') & ACCESS_SEALED);
  assert.ok(access('highway=primary,bridge=yes') & ACCESS_STRUCTURE);
  assert.ok(access('highway=primary,tunnel=yes') & ACCESS_STRUCTURE);
  assert.equal(access('highway=primary,bridge=no') & ACCESS_STRUCTURE, 0);
  assert.equal(access('highway=service,tunnel=building_passage') & ACCESS_STRUCTURE, 0);
});

test('turn restrictions: who they bind, and through what', () => {
  const r = parseOplRestriction('r1 Trestriction=no_left_turn,type=restriction Mw10@from,n20@via,w30@to')!;
  assert.deepEqual(r, { from: 10, via: 20, to: 30, only: false, mask: RULE_CAR | RULE_MOTORBIKE | RULE_BICYCLE, hours: null });
  assert.equal(parseOplRestriction('r2 Trestriction=only_straight_on,type=restriction Mw10@to,n20@via,w30@from')!.only, true);
  assert.equal(parseOplRestriction('r2 Trestriction=only_straight_on,type=restriction Mw10@to,n20@via,w30@from')!.from, 30);
  // the common shape in this city: cars only
  const cars = parseOplRestriction('r3 Texcept=bicycle%3b%motorcycle%3b%mofa%3b%moped,restriction=no_left_turn,type=restriction Mw10@from,n20@via,w30@to')!;
  assert.equal(cars.mask, RULE_CAR);
  assert.equal(parseOplRestriction('r4 Trestriction:motorcycle=no_u_turn,type=restriction Mw10@from,n20@via,w30@to')!.mask, RULE_MOTORBIKE);
  assert.equal(parseOplRestriction('r5 Trestriction=no_left_turn,type=restriction Mw10@from,w20@via,w30@to'), null, 'through a way: not handled');
  assert.equal(parseOplRestriction('r6 Trestriction=no_left_turn,except=motorcar%3b%motorcycle%3b%bicycle,type=restriction Mw10@from,n20@via,w30@to'), null, 'binds nobody we route');
  const timed = parseOplRestriction('r7 Trestriction:conditional=no_left_turn%20%@%20%(06:00-22:00),type=restriction Mw10@from,n20@via,w30@to')!;
  assert.deepEqual(timed.hours, [[0x7f, 360, 1320]]);
});

test('the hours of a timed rule', () => {
  assert.deepEqual(parseRuleHours('(06:00-09:00,16:00-19:30)'), [[0x7f, 360, 540], [0x7f, 960, 1170]]);
  assert.deepEqual(parseRuleHours('Fr 19:00-23:59, Sa-Su 00:00-23:59'), [[1 << 4, 1140, 1439], [(1 << 5) | (1 << 6), 0, 1439]]);
  assert.equal(parseRuleHours('sunset-sunrise'), null, 'unreadable: the rule then counts as always on');
});

test('buildings and walls: telling a road from a line through them', () => {
  const o = new Obstacles();
  // a square building and a wall, 100 m on a side around 10.70, 106.70 / 106.71
  o.addOplLine('w1 Tbuilding=yes Nn1x106.7000y10.7000,n2x106.7010y10.7000,n3x106.7010y10.7010,n4x106.7000y10.7010,n1x106.7000y10.7000');
  o.addOplLine('w2 Tbarrier=wall Nn5x106.7100y10.7000,n6x106.7100y10.7010');
  const line = (a: number, b: number, c: number, d: number) => [a, b, c, d];
  assert.equal(o.blocks(line(10.7005, 106.6990, 10.7005, 106.7020)), true, 'straight through the building');
  assert.equal(o.blocks(line(10.7020, 106.6990, 10.7020, 106.7020)), false, 'past it');
  assert.equal(o.blocks(line(10.7000, 106.69995, 10.70005, 106.70005)), false, 'clipping a corner is a drawing error, not a road through a house');
  assert.equal(o.blocks(line(10.7005, 106.7090, 10.7005, 106.7110)), true, 'across the wall');
  assert.equal(o.blocks(line(10.7020, 106.7090, 10.7020, 106.7110)), false, 'beyond the end of the wall');
  // a building that is only a roof, or never closes, says nothing about the road under it
  const roofs = new Obstacles();
  roofs.addOplLine('w1 Tbuilding=roof Nn1x106.7000y10.7000,n2x106.7010y10.7000,n3x106.7010y10.7010,n1x106.7000y10.7000');
  roofs.addOplLine('w2 Tbuilding=yes Nn1x106.7000y10.7000,n2x106.7010y10.7000,n3x106.7010y10.7010');
  assert.equal(roofs.size, 0);
});

test('OPL way lines become routable WayRecs (tags unescaped, lat/lng order, non-roads dropped)', () => {
  const w = parseOplWay(
    'w42 Thighway=primary,name=%110%%1b0%%1edd%ng%20%L%1ea1%c%20%Long%20%Qu%e2%n,oneway=yes,maxspeed=60 Nn1x106.7000000y10.7700000,n2x106.7010000y10.7710000,n3x106.7020000y10.7720000',
  )!;
  assert.equal(w.id, 42);
  assert.equal(w.hw, HW_INDEX.get('primary'));
  assert.equal(w.name, 'Đường Lạc Long Quân');
  assert.equal(w.oneway, 1);
  assert.equal(w.maxspeed, 60);
  assert.deepEqual(w.nodes, [1, 2, 3]);
  assert.deepEqual(w.coords.slice(0, 2), [10.77, 106.7]);
  assert.equal(parseOplWay('w7 Tbuilding=yes Nn1x1y1,n2x2y2'), null);
  assert.equal(parseOplWay('w8 Thighway=pedestrian,area=yes Nn1x1y1,n2x2y2'), null);
  assert.equal(parseOplWay('n5 Tamenity=cafe x106.7 y10.7'), null);
  assert.equal(unescapeOpl('a%20%b%2c%c'), 'a b,c');
});

test('a way crossing a tile border is assigned to both tiles', () => {
  const w = parseOplWay('w9 Thighway=residential Nn1x106.749y10.77,n2x106.751y10.77')!;
  assert.deepEqual([...tilesOfWay(w, 0.05)].sort(), ['215_2134', '215_2135']);
});

test('GraphStore routes from the bundled seed without any network access', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trt-seed-'));
  process.env.GRAPH_SEED_DIR = dir;
  const ways = [parseOplWay('w1 Thighway=primary Nn1x106.7010y10.7710,n2x106.7020y10.7720,n3x106.7030y10.7730')!];
  fs.writeFileSync(path.join(dir, 'tile_215_2134_0.05.json.gz'), zlib.gzipSync(JSON.stringify(ways)));
  fs.writeFileSync(path.join(dir, 'SEED.json'), JSON.stringify({ builtAt: new Date().toISOString() }));
  const { config } = await import('../src/config.ts');
  (config as { graphSeedDir: string }).graphSeedDir = dir;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (() => Promise.reject(new Error('network must not be used'))) as typeof fetch;
  try {
    const { GraphStore } = await import('../src/routing/store.ts');
    const store = new GraphStore();
    assert.equal(store.covers({ lat: 10.771, lng: 106.701 }, { lat: 10.773, lng: 106.703 }), false, 'nothing loaded yet');
    const g = await store.ensure({ s: 10.771, w: 106.701, n: 10.773, e: 106.703 });
    assert.ok(g.segCount >= 1);
    assert.equal(store.covers({ lat: 10.771, lng: 106.701 }, { lat: 10.773, lng: 106.703 }), true, 'both ends in a loaded tile: no rebuild needed');
    assert.equal(store.covers({ lat: 10.771, lng: 106.701 }, { lat: 10.9, lng: 106.9 }), false, 'the other end is not');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('long trips: main roads only between the ends, and empty seed tiles never hit Overpass', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trt-seed2-'));
  const primary = parseOplWay('w11 Thighway=primary Nn11x106.7010y10.7710,n12x106.7020y10.7720,n13x106.7030y10.7730')!;
  const lane = parseOplWay('w12 Thighway=residential Nn13x106.7030y10.7730,n14x106.7040y10.7740')!;
  fs.writeFileSync(path.join(dir, 'tile_215_2134_0.05.json.gz'), zlib.gzipSync(JSON.stringify([primary, lane])));
  // cover spans the neighbouring (empty) tile 215_2135 too
  fs.writeFileSync(path.join(dir, 'SEED.json'), JSON.stringify({ builtAt: new Date().toISOString(), cover: { s: 10.7, w: 106.65, n: 10.85, e: 106.8 } }));
  const { config } = await import('../src/config.ts');
  (config as { graphSeedDir: string }).graphSeedDir = dir;
  let fetches = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    fetches++;
    return Promise.reject(new Error('network must not be used'));
  }) as typeof fetch;
  try {
    const { GraphStore } = await import('../src/routing/store.ts');
    const store = new GraphStore();
    const far = { s: 10.0, w: 106.0, n: 10.01, e: 106.01 }; // detail box elsewhere -> this tile loads as main roads only
    const g1 = await store.ensure({ s: 10.771, w: 106.701, n: 10.773, e: 106.755 }, [far]);
    assert.equal(g1.segCount, 1, 'only the primary road (one segment between junctions), not the residential lane');
    const g2 = await store.ensure({ s: 10.771, w: 106.701, n: 10.773, e: 106.703 });
    assert.equal(g2.segCount, 2, 'upgraded to full detail when needed (primary + lane)');
    assert.equal(fetches, 0, 'the empty neighbouring tile inside the coverage was not fetched');
  } finally {
    globalThis.fetch = realFetch;
  }
});
