import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';
import { METRO_PROJECTS, type MetroProject } from './metro-projects.js';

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
  /** colour of the line: for metro lines the one of its project in metro-projects.ts (the same as the progress panel),
   * otherwise OSM's, e.g. "#E30613" */
  colour: string | null;
  /** metro lines: construction status from metro-projects.ts, so the maps draw running, building and planned stretches
   * differently */
  status?: MetroProject['status'];
  /** metro lines: id of their project in metro-projects.ts (the progress panel points the map at it) */
  project?: string;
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

/** OSM metro line ref → project in metro-projects.ts */
const METRO_REF: Record<string, string> = { L1: 'line-1', L2: 'line-2' };
/** Line 2 east of Bến Thành (towards Thủ Thiêm) is a later phase, not the stretch being built now. */
const BEN_THANH_LNG = 106.6985;

/** Metro lines take the colour and status of their project; line 2's Thủ Thiêm extension becomes its own, planned line. */
export function withMetroStatus(lines: TransitLine[]): TransitLine[] {
  const out: TransitLine[] = [];
  for (const l of lines) {
    const p = l.mode === 'metro' ? METRO_PROJECTS.find((x) => x.id === METRO_REF[l.ref]) : undefined;
    if (!p) {
      out.push(l);
      continue;
    }
    if (l.ref === 'L2') {
      const east = (seg: [number, number][]) => seg.every(([, lng]) => lng >= BEN_THANH_LNG - 0.0025);
      const built = l.segs.filter((sg) => !east(sg));
      const later = l.segs.filter(east);
      out.push({ ...l, colour: p.colour, status: p.status, project: p.id, segs: built });
      if (later.length)
        out.push({ ...l, id: `${l.id}-east`, name: `${l.name} (Bến Thành – Thủ Thiêm)`, colour: p.colour, status: 'planned', project: p.id, segs: later });
      continue;
    }
    out.push({ ...l, colour: p.colour, status: p.status, project: p.id });
  }
  return out;
}

let data: (TransitData & { box: Map<string, { s: number; w: number; n: number; e: number }> }) | null = null;

function load() {
  if (data) return data;
  try {
    const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'transit.json.gz'))).toString('utf8')) as TransitData;
    d.lines = withMetroStatus(d.lines);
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
