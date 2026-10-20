import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from '../config.js';
import { hourOfWeek, typicalFactor, type FlowSegment } from './traffic.js';

/**
 * City-wide main roads (built by `npm run build:arterials`), used to colour the usual traffic of the whole city when
 * the map is zoomed out – the routing graph only holds the few road tiles around current trips.
 */
interface Arterial {
  id: number;
  cls: number;
  pts: [number, number][];
  s: number;
  w: number;
  n: number;
  e: number;
}

let list: Arterial[] | null = null;

function load(): Arterial[] {
  if (list) return list;
  list = [];
  try {
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'arterials.json.gz'))).toString('utf8')) as number[][];
    for (const r of rows) {
      const pts: [number, number][] = [];
      for (let i = 2; i + 1 < r.length; i += 2) pts.push([r[i], r[i + 1]]);
      if (pts.length < 2) continue;
      let s = 90, n = -90, w = 180, e = -180;
      for (const [la, lo] of pts) (s = Math.min(s, la)), (n = Math.max(n, la)), (w = Math.min(w, lo)), (e = Math.max(e, lo));
      list.push({ id: r[0], cls: r[1], pts, s, w, n, e });
    }
    console.log(`[traffic] ${list.length} city-wide main roads for zoomed-out traffic colours`);
  } catch {
    /* file not built (dev): zoomed-out views fall back to the loaded tiles */
  }
  return list;
}

/**
 * Usual state (green / yellow / red) of the main roads in a box at this hour. Wide views keep only the bigger roads so the answer
 * stays small (a whole-city view is a few hundred KB at most).
 */
export function predictedArterials(
  bbox: { s: number; w: number; n: number; e: number },
  ts = Date.now(),
  skip?: (lat: number, lng: number) => boolean,
  limit = 20000,
): FlowSegment[] {
  const span = Math.max(bbox.n - bbox.s, bbox.e - bbox.w);
  // Whole region: motorways, trunks, primaries; district views add secondaries; links only when zoomed in.
  const maxCls = span > 0.6 ? 4 : 7;
  const noLinks = span > 0.25;
  const how = hourOfWeek(ts);
  const out: FlowSegment[] = [];
  for (const a of load()) {
    if (a.cls > maxCls || (noLinks && a.cls % 2 === 1) || a.n < bbox.s || a.s > bbox.n || a.e < bbox.w || a.w > bbox.e) continue;
    const mid = a.pts[a.pts.length >> 1];
    if (skip?.(mid[0], mid[1])) continue; // already coloured from the detailed graph
    const f = typicalFactor(a.cls, how);
    // green too: the whole main-road network shows its state, also outside rush hours. This is the generic rush-hour
    // pattern, not a measurement, so it never shows red (red = someone is actually crawling there): at most yellow.
    const level = f < 0.7 ? 1 : 0;
    out.push({ k: `w${a.id}`, l: level, v: 0, n: 0, p: a.pts });
    if (out.length >= limit) break;
  }
  return out;
}

export function arterialsLoaded() {
  return load().length;
}
