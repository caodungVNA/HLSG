/**
 * Builds the bundled road-graph seed (gzip tiles in the same WayRec format as the Overpass cache) from an OSM
 * extract, so a fresh server can route instantly without waiting on public Overpass servers.
 *
 *   npm run graph:seed -- --bbox                 print the service-area bbox as w,s,e,n (for `osmium extract -b`)
 *   npm run graph:seed -- <ways.opl> <outDir> [--barriers f.opl] [--obstacles f.opl] [--restrictions f.opl]
 *                                                convert osmium OPL output into tile_<y>_<x>_<deg>.json.gz files
 *
 * CI pipeline (Geofabrik extract, refreshed daily upstream):
 *   osmium extract -b "$(npm run -s graph:seed -- --bbox)" -s complete_ways vietnam-latest.osm.pbf -o hcm.pbf
 *   osmium tags-filter hcm.pbf w/highway -o hw.pbf
 *   osmium add-locations-to-ways hw.pbf -f opl,add_metadata=false -o hw.opl
 *   osmium tags-filter -R hcm.pbf n/barrier -o bar.pbf && osmium cat -t node bar.pbf -f opl,add_metadata=false -o barriers.opl
 *   osmium tags-filter -R hcm.pbf w/building w/barrier=wall,fence,hedge,retaining_wall,city_wall -o obs.pbf
 *   osmium add-locations-to-ways obs.pbf -f opl,add_metadata=false -o obstacles.opl
 *   osmium tags-filter -R hcm.pbf r/type=restriction -o rel.pbf && osmium cat -t relation rel.pbf -f opl,add_metadata=false -o restrictions.opl
 *   npm run graph:seed -- hw.opl graph-seed --barriers barriers.opl --obstacles obstacles.opl --restrictions restrictions.opl
 *
 * On a machine without osmium, scripts/osm-extract.py writes the same four files from the same extract.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { config } from '../config.js';
import { haversine } from '../geo.js';
import { boxTouchesRegion, inRegion, REGION } from '../region.js';
import {
  ACCESS_SEALED,
  accessFromTags,
  barrierFromTags,
  HW_INDEX,
  MAJOR_MAX_HW,
  onewayFromTags,
  parseMaxspeed,
  RULE_BICYCLE,
  RULE_CAR,
  RULE_MOTORBIKE,
  type RawTurnRule,
  type RuleHours,
  type WayRec,
} from '../routing/graph.js';
import { tileKey } from '../routing/store.js';

/** OPL escapes every character outside a small safe set as %<hex codepoint>%. */
export function unescapeOpl(s: string): string {
  return s.replace(/%([0-9a-fA-F]+)%/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)));
}

function oplTags(raw: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const kv of raw.split(',')) {
    const eq = kv.indexOf('=');
    if (eq > 0) tags[unescapeOpl(kv.slice(0, eq))] = unescapeOpl(kv.slice(eq + 1));
  }
  return tags;
}

/** Parses one OPL way line ("w<id> T<k=v,...> N<n<id>x<lon>y<lat>,...>") into a WayRec, or null if not routable. */
export function parseOplWay(line: string, barriers?: Map<number, number>): WayRec | null {
  if (!line.startsWith('w')) return null;
  let id = 0;
  let tagsRaw = '';
  let nodesRaw = '';
  for (const field of line.split(' ')) {
    const k = field[0];
    if (k === 'w') id = Number(field.slice(1));
    else if (k === 'T') tagsRaw = field.slice(1);
    else if (k === 'N') nodesRaw = field.slice(1);
  }
  if (!id || !tagsRaw || !nodesRaw) return null;
  const tags = oplTags(tagsRaw);
  const hw = tags.highway;
  const hwIdx = HW_INDEX.get(hw);
  if (hwIdx === undefined || tags.area === 'yes') return null;
  const nodes: number[] = [];
  const coords: number[] = [];
  for (const ref of nodesRaw.split(',')) {
    const m = /^n(\d+)x(-?[\d.]+)y(-?[\d.]+)$/.exec(ref);
    if (!m) continue; // node without a location (outside the extract)
    nodes.push(Number(m[1]));
    coords.push(Number(m[3]), Number(m[2])); // lat, lng
  }
  if (nodes.length < 2) return null;
  const way: WayRec = {
    id,
    nodes,
    coords,
    hw: hwIdx,
    oneway: onewayFromTags(tags, hw),
    maxspeed: parseMaxspeed(tags.maxspeed),
    name: tags.name ?? tags['name:vi'] ?? tags.ref ?? '',
    access: accessFromTags(hw, tags),
  };
  if (barriers) {
    const bar: number[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const code = barriers.get(nodes[i]);
      if (code) bar.push(i, code);
    }
    if (bar.length) way.bar = bar;
  }
  return way;
}

/** Parses an OPL node line with a barrier tag: its id and what it means for a trip (null if nothing). */
export function parseOplBarrier(line: string): [number, number] | null {
  if (!line.startsWith('n')) return null;
  const parts = line.split(' ');
  const raw = parts.find((f) => f[0] === 'T');
  if (!raw) return null;
  const code = barrierFromTags(oplTags(raw.slice(1)));
  return code ? [Number(parts[0].slice(1)), code] : null;
}

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * The periods of a conditional rule ("06:00-09:00,16:00-19:30", "Fr 19:00-23:59, Sa-Su 00:00-23:59"). Null when it cannot be read
 * (holidays, sunset…): the rule then counts as always on, the careful reading for a ban.
 */
export function parseRuleHours(text: string): RuleHours | null {
  const out: RuleHours = [];
  let days = 0x7f;
  for (const token of text.replace(/[()]/g, '').split(/[,;]/)) {
    const m = /^\s*(?:([A-Z][a-z])(?:-([A-Z][a-z]))?\s+)?(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\s*$/.exec(token);
    if (!m) return null;
    if (m[1]) {
      const a = DAYS.indexOf(m[1]);
      const b = m[2] ? DAYS.indexOf(m[2]) : a;
      if (a < 0 || b < 0) return null;
      days = 0;
      for (let d = a; ; d = (d + 1) % 7) {
        days |= 1 << d;
        if (d === b) break;
      }
    }
    out.push([days, Number(m[3]) * 60 + Number(m[4]), Number(m[5]) * 60 + Number(m[6])]);
  }
  return out.length ? out : null;
}

/**
 * A turn restriction relation ("r<id> T<k=v,...> M<w1@from,n2@via,w3@to>"). Rules through a way (via = w…) are skipped; most bans
 * here exempt motorbikes and bicycles (except=motorcycle;bicycle…), which is kept in `mask`.
 */
export function parseOplRestriction(line: string): RawTurnRule | null {
  if (!line.startsWith('r')) return null;
  const parts = line.split(' ');
  const rawTags = parts.find((f) => f[0] === 'T');
  const rawMembers = parts.find((f) => f[0] === 'M');
  if (!rawTags || !rawMembers) return null;
  const tags = oplTags(rawTags.slice(1));
  let from = 0;
  let via = 0;
  let to = 0;
  for (const m of rawMembers.slice(1).split(',')) {
    const hit = /^([nwr])(\d+)@(.*)$/.exec(m);
    if (!hit) continue;
    const role = unescapeOpl(hit[3]);
    if (role === 'from' && hit[1] === 'w' && !from) from = Number(hit[2]);
    else if (role === 'to' && hit[1] === 'w' && !to) to = Number(hit[2]);
    else if (role === 'via') {
      if (hit[1] !== 'n') return null;
      via = Number(hit[2]);
    }
  }
  if (!from || !via || !to) return null;
  // which tag says it, and so which vehicles it binds
  const sources: [string, number][] = [
    ['restriction', RULE_CAR | RULE_MOTORBIKE | RULE_BICYCLE],
    ['restriction:motorcar', RULE_CAR],
    ['restriction:motorcycle', RULE_MOTORBIKE],
    ['restriction:conditional', RULE_CAR | RULE_MOTORBIKE | RULE_BICYCLE],
    ['restriction:motorcar:conditional', RULE_CAR],
    ['restriction:motorcycle:conditional', RULE_MOTORBIKE],
  ];
  let kind = '';
  let mask = 0;
  let hours: RuleHours | null = null;
  for (const [key, bits] of sources) {
    const v = tags[key];
    if (!v) continue;
    const [what, when] = v.split('@').map((s) => s.trim());
    if (what === 'none' || !/^(no|only)_/.test(what)) continue;
    if (!kind) kind = what;
    mask |= bits;
    if (when) hours = parseRuleHours(when);
  }
  if (!kind) return null;
  const except = (tags.except ?? '').split(';').map((s) => s.trim());
  if (except.includes('motorcycle')) mask &= ~RULE_MOTORBIKE;
  if (except.includes('motorcar')) mask &= ~RULE_CAR;
  if (except.includes('bicycle')) mask &= ~RULE_BICYCLE;
  if (!mask) return null;
  return { from, via, to, only: kind.startsWith('only_'), mask, hours };
}

const OBST_CELL = 0.002;
const obstKey = (y: number, x: number) => y * 100_000 + x;

/** Buildings and walls of the city, for telling a road from a line that runs through them. */
export class Obstacles {
  private shapes: { p: number[]; solid: boolean; s: number; n: number; w: number; e: number }[] = [];
  private grid = new Map<number, number[]>();

  /** One OPL way with its node locations; ways with a `building` tag are solid, the rest (walls, fences) are lines. */
  addOplLine(line: string, keep: (lat: number, lng: number) => boolean = () => true) {
    if (!line.startsWith('w')) return;
    const parts = line.split(' ');
    const rawTags = parts.find((f) => f[0] === 'T');
    const rawNodes = parts.find((f) => f[0] === 'N');
    if (!rawTags || !rawNodes) return;
    const tags = oplTags(rawTags.slice(1));
    const p: number[] = [];
    for (const ref of rawNodes.slice(1).split(',')) {
      const m = /^n\d+x(-?[\d.]+)y(-?[\d.]+)$/.exec(ref);
      if (m) p.push(Number(m[2]), Number(m[1]));
    }
    if (p.length < 4 || !keep(p[0], p[1])) return;
    let s = 90;
    let n = -90;
    let w = 180;
    let e = -180;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] < s) s = p[i];
      if (p[i] > n) n = p[i];
      if (p[i + 1] < w) w = p[i + 1];
      if (p[i + 1] > e) e = p[i + 1];
    }
    // a building whose outline never closes, or that sits off the ground, says nothing about the road under it
    const solid = !!tags.building && tags.building !== 'no' && tags.building !== 'roof' && p[0] === p[p.length - 2] && p[1] === p[p.length - 1];
    if (tags.building && !solid) return;
    const id = this.shapes.length;
    this.shapes.push({ p, solid, s, n, w, e });
    for (let y = Math.floor(s / OBST_CELL); y <= Math.floor(n / OBST_CELL); y++)
      for (let x = Math.floor(w / OBST_CELL); x <= Math.floor(e / OBST_CELL); x++) {
        const k = obstKey(y, x);
        let list = this.grid.get(k);
        if (!list) this.grid.set(k, (list = []));
        list.push(id);
      }
  }

  get size() {
    return this.shapes.length;
  }

  private indoors(lat: number, lng: number): boolean {
    for (const id of this.grid.get(obstKey(Math.floor(lat / OBST_CELL), Math.floor(lng / OBST_CELL))) ?? []) {
      const q = this.shapes[id];
      if (!q.solid || lat < q.s || lat > q.n || lng < q.w || lng > q.e) continue;
      let inside = false;
      const p = q.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if (p[i] > lat !== p[j] > lat && lng < ((p[j + 1] - p[i + 1]) * (lat - p[i])) / (p[j] - p[i]) + p[i + 1]) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }

  /** Does a line on the map run through a building (at least `minIndoorM` metres of it) or cross a wall or fence? */
  blocks(coords: number[], minIndoorM = 12): boolean {
    let indoor = 0;
    for (let i = 0; i + 3 < coords.length; i += 2) {
      const a = coords[i];
      const b = coords[i + 1];
      const c = coords[i + 2];
      const d = coords[i + 3];
      const len = haversine(a, b, c, d);
      const steps = Math.max(1, Math.round(len / 4));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        if (this.indoors(a + (c - a) * t, b + (d - b) * t)) {
          indoor += len / steps;
          if (indoor >= minIndoorM) return true;
        }
      }
      if (this.crossesWall(a, b, c, d)) return true;
    }
    return false;
  }

  private crossesWall(a: number, b: number, c: number, d: number): boolean {
    const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    for (let y = Math.floor(Math.min(a, c) / OBST_CELL); y <= Math.floor(Math.max(a, c) / OBST_CELL); y++)
      for (let x = Math.floor(Math.min(b, d) / OBST_CELL); x <= Math.floor(Math.max(b, d) / OBST_CELL); x++)
        for (const id of this.grid.get(obstKey(y, x)) ?? []) {
          const q = this.shapes[id];
          if (q.solid) continue;
          for (let k = 0; k + 3 < q.p.length; k += 2) {
            const e = q.p[k];
            const f = q.p[k + 1];
            const g = q.p[k + 2];
            const h = q.p[k + 3];
            // strictly across: a road that shares a node with the wall passes through a mapped gate, and that node decides
            const o1 = side(a, b, c, d, e, f);
            const o2 = side(a, b, c, d, g, h);
            const o3 = side(e, f, g, h, a, b);
            const o4 = side(e, f, g, h, c, d);
            if (o1 * o2 < 0 && o3 * o4 < 0) return true;
          }
        }
    return false;
  }
}

/** Small streets only: a main road clipped by a badly drawn building is a drawing error, not a road through a house. */
const canBeSealed = (w: WayRec, line: string) => w.hw > MAJOR_MAX_HW && !/[ ,T](bridge|tunnel|covered)=(?!no[, ])/.test(line.slice(0, line.indexOf(' N')));

/** Every tile a way touches gets the whole way (same as an Overpass bbox query with `out geom`). */
export function tilesOfWay(w: WayRec, deg = config.graphTileDeg): Set<string> {
  const keys = new Set<string>();
  for (let i = 0; i < w.coords.length; i += 2) keys.add(tileKey(Math.floor(w.coords[i] / deg), Math.floor(w.coords[i + 1] / deg)));
  return keys;
}

const lines = (file: string) => readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });

async function build(input: string, outDir: string, extra: { barriers?: string; obstacles?: string; restrictions?: string } = {}) {
  const deg = config.graphTileDeg;
  const tiles = new Map<string, WayRec[]>();
  const barriers = new Map<number, number>();
  if (extra.barriers) for await (const line of lines(extra.barriers)) {
    const b = parseOplBarrier(line);
    if (b) barriers.set(b[0], b[1]);
  }
  const obstacles = new Obstacles();
  if (extra.obstacles) {
    const b = REGION.bbox;
    for await (const line of lines(extra.obstacles)) obstacles.addOplLine(line, (lat, lng) => lat >= b.s && lat <= b.n && lng >= b.w && lng <= b.e);
  }
  console.log(`[graph-seed] ${barriers.size} barriers, ${obstacles.size} buildings and walls`);
  let ways = 0;
  let sealed = 0;
  let gated = 0;
  // Street names for search: one point per name per ~2 km cell, inside the city.
  const streets = new Map<string, [string, string, string, number, number, string]>();
  for await (const line of lines(input)) {
    const w = parseOplWay(line, barriers);
    if (!w) continue;
    ways++;
    if (w.bar) gated++;
    if (obstacles.size && canBeSealed(w, line) && obstacles.blocks(w.coords)) {
      w.access |= ACCESS_SEALED;
      sealed++;
    }
    if (w.name && w.hw <= HW_INDEX.get('living_street')!) {
      const mid = Math.floor(w.coords.length / 4) * 2;
      const lat = w.coords[mid];
      const lng = w.coords[mid + 1];
      const key = `${w.name.toLowerCase()}|${Math.floor(lat / 0.02)}|${Math.floor(lng / 0.02)}`;
      if (!streets.has(key) && inRegion(lat, lng)) streets.set(key, [w.name, '', 'street', Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, 'Đường']);
    }
    for (const k of tilesOfWay(w, deg)) {
      let list = tiles.get(k);
      if (!list) tiles.set(k, (list = []));
      list.push(w);
    }
  }
  fs.mkdirSync(outDir, { recursive: true });
  const cover = seedCoverage();
  let bytes = 0;
  let majorOnly = 0;
  for (const [k, list] of tiles) {
    const [ty, tx] = k.split('_').map(Number);
    const box = { s: ty * deg, w: tx * deg, n: (ty + 1) * deg, e: (tx + 1) * deg };
    if (box.n < cover.s || box.s > cover.n || box.e < cover.w || box.w > cover.e) continue;
    // Inside the city: every street. Around it (routes that briefly leave the city): main roads only, keeps the seed small.
    let out = list;
    if (!boxTouchesRegion(box)) {
      out = list.filter((w) => w.hw <= MAJOR_MAX_HW);
      majorOnly++;
      if (!out.length) continue;
    }
    const gz = zlib.gzipSync(JSON.stringify(out), { level: 9 });
    fs.writeFileSync(path.join(outDir, `tile_${k}_${deg}.json.gz`), gz);
    bytes += gz.length;
  }
  fs.writeFileSync(path.join(outDir, 'streets.json.gz'), zlib.gzipSync(JSON.stringify([...streets.values()]), { level: 9 }));
  console.log(`[graph-seed] ${streets.size} street name points for search`);
  console.log(`[graph-seed] ${gated} ways pass a barrier, ${sealed} ways run through a building or a wall`);
  if (extra.restrictions) {
    const rows: [number, number, number, number, number, RuleHours | 0][] = [];
    for await (const line of lines(extra.restrictions)) {
      const r = parseOplRestriction(line);
      if (r) rows.push([r.from, r.via, r.to, r.only ? 1 : 0, r.mask, r.hours ?? 0]);
    }
    fs.writeFileSync(path.join(outDir, 'restrictions.json.gz'), zlib.gzipSync(JSON.stringify(rows), { level: 9 }));
    console.log(`[graph-seed] ${rows.length} turn rules`);
  }
  // `cover`: tiles inside it that have no file are genuinely empty (sea, forest) – the server never asks Overpass for them.
  fs.writeFileSync(path.join(outDir, 'SEED.json'), JSON.stringify({ builtAt: new Date().toISOString(), ways, tiles: tiles.size, deg, cover }));
  console.log(`[graph-seed] ${ways} routable ways -> ${tiles.size} tiles (${majorOnly} outside the city: main roads only), ${(bytes / 1024 / 1024).toFixed(1)} MB gzip in ${outDir}`);
}

/** Area covered by the seed: the city plus a margin for trips that leave it briefly (e.g. via Dong Nai to Vung Tau). */
export function seedCoverage(margin = 0.25) {
  const b = REGION.bbox;
  return { s: b.s - margin, w: b.w - margin, n: b.n + margin, e: b.e + margin };
}

const args = process.argv.slice(2);
if (args[0] === '--bbox') {
  const b = seedCoverage();
  console.log(`${b.w},${b.s},${b.e},${b.n}`);
} else if (args.length >= 2) {
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i > 1 ? args[i + 1] : undefined;
  };
  build(args[0], args[1], { barriers: flag('--barriers'), obstacles: flag('--obstacles'), restrictions: flag('--restrictions') }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else if (args.length) {
  console.error('usage: graph-seed --bbox | graph-seed <ways.opl> <outDir> [--barriers f.opl] [--obstacles f.opl] [--restrictions f.opl]');
  process.exit(2);
}
