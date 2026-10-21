import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';

/**
 * Public transport of the service area (metro, rail, bus routes), built from OpenStreetMap by `npm run build:transit`
 * into graph-seed/transit.json.gz and served to the map clients as an optional layer.
 */
export type TransitMode = 'metro' | 'rail' | 'bus';

export interface TransitLine {
  id: string;
  mode: TransitMode;
  /** route number / line name as signed ("1", "152") */
  ref: string;
  name: string;
  /** OSM colour of the line (metro lines have one), e.g. "#E30613" */
  colour: string | null;
  from: string | null;
  to: string | null;
  /** polylines [lat, lng][] */
  segs: [number, number][][];
}

export interface TransitStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  mode: TransitMode;
  /** refs of the lines calling here */
  lines: string[];
}

export interface TransitData {
  builtAt: number;
  bbox: { s: number; w: number; n: number; e: number };
  lines: TransitLine[];
  stops: TransitStop[];
}

let data: (TransitData & { box: Map<string, { s: number; w: number; n: number; e: number }> }) | null = null;

function load() {
  if (data) return data;
  try {
    const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'transit.json.gz'))).toString('utf8')) as TransitData;
    const box = new Map<string, { s: number; w: number; n: number; e: number }>();
    for (const l of d.lines) {
      let s = 90, n = -90, w = 180, e = -180;
      for (const seg of l.segs) for (const [la, lo] of seg) (s = Math.min(s, la)), (n = Math.max(n, la)), (w = Math.min(w, lo)), (e = Math.max(e, lo));
      box.set(l.id, { s, w, n, e });
    }
    data = { ...d, box };
    console.log(`[transit] ${d.lines.length} lines, ${d.stops.length} stations`);
  } catch {
    data = { builtAt: 0, bbox: { s: 0, w: 0, n: 0, e: 0 }, lines: [], stops: [], box: new Map() };
  }
  return data;
}

/** Lines of the given modes crossing the box, and the stations in it. */
export function transitIn(bbox: { s: number; w: number; n: number; e: number } | null, modes: TransitMode[]) {
  const d = load();
  const hit = (b: { s: number; w: number; n: number; e: number }) => !bbox || !(b.n < bbox.s || b.s > bbox.n || b.e < bbox.w || b.w > bbox.e);
  return {
    lines: d.lines.filter((l) => modes.includes(l.mode) && hit(d.box.get(l.id)!)),
    // bus stops (thousands) only for a box: see transitStopsIn
    stops: d.stops.filter((s) => s.mode !== 'bus' && modes.includes(s.mode) && (!bbox || (s.lat >= bbox.s && s.lat <= bbox.n && s.lng >= bbox.w && s.lng <= bbox.e))),
  };
}

/** Bus stops (and stations) in a box, at most [max]. */
export function transitStopsIn(bbox: { s: number; w: number; n: number; e: number }, max = 600) {
  return load()
    .stops.filter((s) => s.lat >= bbox.s && s.lat <= bbox.n && s.lng >= bbox.w && s.lng <= bbox.e)
    .slice(0, max);
}

/** One line by id (the popup of a tapped bus route). */
export function transitLine(id: string) {
  return load().lines.find((l) => l.id === id) ?? null;
}

export function transitLoaded() {
  return load().lines.length;
}
