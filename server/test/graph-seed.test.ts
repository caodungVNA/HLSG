import './setup.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { parseOplWay, tilesOfWay, unescapeOpl } from '../src/cli/graph-seed.ts';
import { HW_INDEX } from '../src/routing/graph.ts';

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
    const g = await new GraphStore().ensure({ s: 10.771, w: 106.701, n: 10.773, e: 106.703 });
    assert.ok(g.segCount >= 1);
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
