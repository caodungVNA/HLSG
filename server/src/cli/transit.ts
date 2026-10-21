/**
 * Builds graph-seed/transit.json.gz: metro / rail lines with their stations and bus routes of the service area,
 * from OpenStreetMap public-transport route relations.
 *
 *   npm run build:transit -- vietnam.osm.pbf graph-seed
 *
 * Three streaming passes over the .osm.pbf (relations, then their ways, then those ways' nodes), so memory stays small.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { inRegion, REGION } from '../region.js';
import type { TransitData, TransitLine, TransitMode, TransitStop } from '../transit.js';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const parser = require('osm-pbf-parser') as () => NodeJS.ReadWriteStream;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const through = require('through2') as { obj: (fn: (items: OsmItem[], enc: string, next: () => void) => void) => NodeJS.ReadWriteStream };

interface OsmItem {
  type: 'node' | 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  refs?: number[];
  members?: { type: string; id: number; role: string }[];
}

const [input, outDir = 'graph-seed'] = process.argv.slice(2);
if (!input) {
  console.error('usage: build:transit <file.osm.pbf> [graph-seed]');
  process.exit(1);
}

const MODES: Record<string, TransitMode> = { subway: 'metro', light_rail: 'metro', monorail: 'metro', train: 'rail', bus: 'bus', trolleybus: 'bus' };

function pass(onItem: (it: OsmItem) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    fs.createReadStream(input)
      .pipe(parser())
      .pipe(
        through.obj((items, _enc, next) => {
          for (const it of items) onItem(it);
          next();
        }),
      )
      .on('finish', () => resolve())
      .on('error', reject);
  });
}

/** Douglas–Peucker in degrees (~8 m), keeps lines light. */
function simplify(pts: [number, number][], tol = 0.00008): [number, number][] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let best = -1;
    let dmax = 0;
    const [ay, ax] = pts[a];
    const [by, bx] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][1] - ax) - dx * (pts[i][0] - ay)) / len;
      if (d > dmax) (dmax = d), (best = i);
    }
    if (dmax > tol && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

const round = (x: number) => Math.round(x * 1e5) / 1e5;

async function main() {
  const t0 = Date.now();
  // 1) route relations
  const rels: { id: number; tags: Record<string, string>; ways: number[]; stops: number[] }[] = [];
  const wayIds = new Set<number>();
  const stopIds = new Set<number>();
  await pass((it) => {
    if (it.type !== 'relation' || it.tags?.type !== 'route' || !MODES[it.tags.route ?? '']) return;
    const ways: number[] = [];
    const stops: number[] = [];
    for (const m of it.members ?? []) {
      if (m.type === 'way' && !/platform/.test(m.role)) ways.push(m.id);
      // bus stops are usually mapped as the "platform" node (highway=bus_stop with the name)
      else if (m.type === 'node' && /stop|station|platform/.test(m.role || 'stop')) stops.push(m.id);
    }
    if (!ways.length) return;
    rels.push({ id: it.id, tags: it.tags, ways, stops });
    ways.forEach((w) => wayIds.add(w));
    stops.forEach((n) => stopIds.add(n));
  });
  console.log(`[transit] ${rels.length} route relations, ${wayIds.size} ways (${Math.round((Date.now() - t0) / 1000)} s)`);

  // 2) their ways
  const wayRefs = new Map<number, number[]>();
  const nodeIds = new Set<number>(stopIds);
  await pass((it) => {
    if (it.type !== 'way' || !wayIds.has(it.id) || !it.refs) return;
    wayRefs.set(it.id, it.refs);
    it.refs.forEach((n) => nodeIds.add(n));
  });

  // 3) those ways' nodes (+ stop names)
  const coord = new Map<number, [number, number]>();
  const stopName = new Map<number, string>();
  await pass((it) => {
    if (it.type !== 'node' || !nodeIds.has(it.id) || it.lat === undefined || it.lon === undefined) return;
    coord.set(it.id, [round(it.lat), round(it.lon)]);
    if (stopIds.has(it.id) && it.tags?.name) stopName.set(it.id, it.tags.name);
  });
  console.log(`[transit] ${coord.size} nodes located (${Math.round((Date.now() - t0) / 1000)} s)`);

  // one line per mode + ref (the two directions of a route share their ways)
  const groups = new Map<string, { line: TransitLine; ways: Set<number>; stops: Set<number> }>();
  for (const r of rels) {
    const mode = MODES[r.tags.route];
    const pts = r.ways.flatMap((w) => (wayRefs.get(w) ?? []).map((n) => coord.get(n)).filter((p): p is [number, number] => !!p));
    if (!pts.length) continue;
    const inside = pts.filter(([la, lo]) => inRegion(la, lo)).length;
    if (inside / pts.length < 0.5) continue; // a route of another city / mostly outside the area
    const ref = (r.tags.ref ?? '').trim();
    const key = `${mode}|${ref || r.tags.name || r.id}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        line: {
          id: `${mode}-${ref || r.id}`,
          mode,
          ref,
          name: r.tags.name ?? ref,
          colour: r.tags.colour ?? null,
          from: r.tags.from ?? null,
          to: r.tags.to ?? null,
          segs: [],
        },
        ways: new Set(),
        stops: new Set(),
      };
      groups.set(key, g);
    }
    r.ways.forEach((w) => g!.ways.add(w));
    r.stops.forEach((s) => g!.stops.add(s));
  }

  const lines: TransitLine[] = [];
  const stops = new Map<number, TransitStop>();
  for (const g of groups.values()) {
    for (const w of g.ways) {
      const pts = (wayRefs.get(w) ?? []).map((n) => coord.get(n)).filter((p): p is [number, number] => !!p);
      if (pts.length >= 2) g.line.segs.push(simplify(pts));
    }
    if (!g.line.segs.length) continue;
    lines.push(g.line);
    // stations / stops with the lines calling there (bus stops are served by box only, see transitStopsIn)
    for (const s of g.stops) {
      const c = coord.get(s);
      if (!c) continue;
      const st = stops.get(s) ?? { id: String(s), name: stopName.get(s) ?? '', lat: c[0], lng: c[1], mode: g.line.mode, lines: [] };
      if (st.mode === 'bus' && g.line.mode !== 'bus') st.mode = g.line.mode; // a metro station also served by buses
      if (!st.lines.includes(g.line.ref || g.line.name)) st.lines.push(g.line.ref || g.line.name);
      stops.set(s, st);
    }
  }
  // stations with the same name a few metres apart (one per direction / platform) -> one; bus stops: same name within ~60 m
  const merged: TransitStop[] = [];
  const cell = new Map<string, TransitStop[]>();
  const ck = (la: number, lo: number) => `${Math.floor(la / 0.002)}:${Math.floor(lo / 0.002)}`;
  for (const s of stops.values()) {
    const tol = s.mode === 'bus' ? 0.0006 : 0.002;
    const [cy, cx] = ck(s.lat, s.lng).split(':').map(Number);
    let same: TransitStop | undefined;
    for (let dy = -1; dy <= 1 && !same; dy++)
      for (let dx = -1; dx <= 1 && !same; dx++)
        same = cell.get(`${cy + dy}:${cx + dx}`)?.find((m) => m.name && m.name === s.name && (m.mode === 'bus') === (s.mode === 'bus') && Math.abs(m.lat - s.lat) < tol && Math.abs(m.lng - s.lng) < tol);
    if (same) s.lines.forEach((l) => same.lines.includes(l) || same.lines.push(l));
    else {
      merged.push(s);
      const k = ck(s.lat, s.lng);
      cell.set(k, [...(cell.get(k) ?? []), s]);
    }
  }
  const data: TransitData = { builtAt: Date.now(), bbox: REGION.bbox, lines, stops: merged };
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, 'transit.json.gz');
  fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(data), { level: 9 }));
  const byMode = lines.reduce<Record<string, number>>((acc, l) => ((acc[l.mode] = (acc[l.mode] ?? 0) + 1), acc), {});
  console.log(`[transit] ${JSON.stringify(byMode)} lines, ${merged.length} stations -> ${out} (${Math.round(fs.statSync(out).size / 1024)} KB, ${Math.round((Date.now() - t0) / 1000)} s)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
