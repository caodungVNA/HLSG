import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from '../config.js';
import type { Bbox } from '../geo.js';
import { accessFromTags, buildGraph, HW_CLASSES, HW_INDEX, MAJOR_MAX_HW, onewayFromTags, parseMaxspeed, type Graph, type RawTurnRule, type WayRec } from './graph.js';

const TILE = config.graphTileDeg;
const CACHE_TTL_MS = Math.max(1, config.graphRefreshHours) * 3_600_000;

export const tileKey = (ty: number, tx: number) => `${ty}_${tx}`;

export function tilesForBbox(b: Bbox): string[] {
  const keys: string[] = [];
  for (let y = Math.floor(b.s / TILE); y <= Math.floor(b.n / TILE); y++)
    for (let x = Math.floor(b.w / TILE); x <= Math.floor(b.e / TILE); x++) keys.push(tileKey(y, x));
  return keys;
}

function tileBbox(key: string): Bbox {
  const [y, x] = key.split('_').map(Number);
  return { s: y * TILE, w: x * TILE, n: (y + 1) * TILE, e: (x + 1) * TILE };
}

interface OverpassWay {
  type: 'way';
  id: number;
  nodes: number[];
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

export function overpassToWays(json: { elements?: OverpassWay[] }): WayRec[] {
  const out: WayRec[] = [];
  for (const el of json.elements ?? []) {
    if (el.type !== 'way' || !el.geometry || !el.tags) continue;
    const hw = el.tags.highway;
    const hwIdx = HW_INDEX.get(hw);
    if (hwIdx === undefined) continue;
    if (el.tags.area === 'yes') continue;
    const coords: number[] = [];
    const nodes: number[] = [];
    for (let i = 0; i < el.geometry.length; i++) {
      const p = el.geometry[i];
      if (!p || el.nodes[i] === undefined) continue;
      coords.push(p.lat, p.lon);
      nodes.push(el.nodes[i]);
    }
    if (nodes.length < 2) continue;
    out.push({
      id: el.id,
      nodes,
      coords,
      hw: hwIdx,
      oneway: onewayFromTags(el.tags, hw),
      maxspeed: parseMaxspeed(el.tags.maxspeed),
      name: el.tags.name ?? el.tags['name:vi'] ?? el.tags.ref ?? '',
      access: accessFromTags(hw, el.tags),
    });
  }
  return out;
}

/**
 * Fetch a bbox; if every endpoint fails (public Overpass servers reject heavy queries with 5xx),
 * split it into quadrants and retry recursively. Ways spanning quadrants are deduplicated later by id.
 */
async function fetchOverpass(b: Bbox, depth = 0): Promise<WayRec[]> {
  try {
    return await fetchOverpassOnce(b);
  } catch (err) {
    if (depth >= 2) throw err;
    const midLat = (b.s + b.n) / 2;
    const midLng = (b.w + b.e) / 2;
    const quads: Bbox[] = [
      { s: b.s, w: b.w, n: midLat, e: midLng },
      { s: b.s, w: midLng, n: midLat, e: b.e },
      { s: midLat, w: b.w, n: b.n, e: midLng },
      { s: midLat, w: midLng, n: b.n, e: b.e },
    ];
    console.warn(`[graph] splitting bbox (depth ${depth + 1})`);
    const out: WayRec[] = [];
    for (const q of quads) out.push(...(await fetchOverpass(q, depth + 1)));
    return out;
  }
}

async function fetchOverpassOnce(b: Bbox): Promise<WayRec[]> {
  const query = `[out:json][timeout:90];
way["highway"~"^(${HW_CLASSES.join('|')})$"](${b.s},${b.w},${b.n},${b.e});
out body geom qt;`;
  let lastErr: unknown;
  // Two rounds over all endpoints with backoff: public servers answer 429/502/504 when busy.
  for (let round = 0; round < 2; round++) {
    for (const url of config.overpassUrls) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': config.userAgent },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(150_000),
        });
        if (!res.ok) throw new Error(`Overpass ${url} HTTP ${res.status}`);
        return overpassToWays((await res.json()) as { elements?: OverpassWay[] });
      } catch (err) {
        lastErr = err;
        console.warn(`[graph] overpass failed at ${url}:`, (err as Error).message);
        await sleep(1500 + round * 4000);
      }
    }
  }
  throw lastErr ?? new Error('No Overpass endpoint configured');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 'full' = every street; 'major' = motorway … tertiary only (used between the start and end areas of long trips). */
export type TileLevel = 'full' | 'major';

interface TileEntry {
  ways: WayRec[];
  lastUsed: number;
  fetchedAt?: number;
  level?: TileLevel;
  /** seed tiles are refreshed by redeploying (CI rebuilds them), not from Overpass */
  source?: 'seed' | 'cache' | 'overpass';
}

const tileWeight = (t: TileEntry) => (!t.ways.length ? 0 : t.level === 'major' ? 0.15 : 1);

const boxHit = (a: Bbox, b: Bbox) => a.s <= b.n && a.n >= b.s && a.w <= b.e && a.e >= b.w;

/**
 * Loads road data in fixed-size tiles (disk-cached for 14 days) and keeps one merged junction graph in memory.
 * Rebuilds are serialized; readers always see a complete, immutable Graph instance.
 */
export class GraphStore {
  private tiles = new Map<string, TileEntry>();
  private inflight = new Map<string, Promise<void>>();
  private rebuildChain: Promise<void> = Promise.resolve();
  graph: Graph | null = null;
  private listeners: ((g: Graph) => void)[] = [];

  onRebuild(fn: (g: Graph) => void) {
    this.listeners.push(fn);
  }

  /** For tests / offline use: inject ways directly. */
  loadWays(key: string, ways: WayRec[]) {
    this.tiles.set(key, { ways, lastUsed: Date.now() });
    this.rebuildNow();
  }

  private cacheFile(key: string) {
    return path.join(config.graphCacheDir, `tile_${key}_${TILE}.json`);
  }

  private seedFile(key: string) {
    return path.join(config.graphSeedDir, `tile_${key}_${TILE}.json.gz`);
  }

  /** Bundled seed metadata: build time (tiles count as fetched then) and the area it covers. */
  private seedMeta: { builtAt: number | null; cover: Bbox | null } | undefined;
  private async seed(): Promise<{ builtAt: number | null; cover: Bbox | null }> {
    if (this.seedMeta) return this.seedMeta;
    try {
      const meta = JSON.parse(await fs.promises.readFile(path.join(config.graphSeedDir, 'SEED.json'), 'utf8')) as { builtAt: string; cover?: Bbox };
      this.seedMeta = { builtAt: Date.parse(meta.builtAt) || null, cover: meta.cover ?? null };
    } catch {
      this.seedMeta = { builtAt: null, cover: null };
    }
    return this.seedMeta;
  }

  /** Overpass back-off per tile: public servers fail often; don't hammer them (and our CPU) every hour. */
  private retryAfter = new Map<string, number>();

  private async loadTile(key: string, level: TileLevel = 'full'): Promise<void> {
    const have = this.tiles.get(key);
    if (have && (have.level ?? 'full') === 'full') return;
    if (have && level === 'major') return;
    const flightKey = `${key}:${level}`;
    let p = this.inflight.get(flightKey);
    if (p) return p;
    p = (async () => {
      const file = this.cacheFile(key);
      let ways: WayRec[] | null = null;
      let fetchedAt = 0;
      let source: TileEntry['source'] = 'cache';
      // 1) our own cache (fresh downloads), 2) the bundled seed, 3) Overpass.
      try {
        const st = await fs.promises.stat(file);
        ways = JSON.parse(await fs.promises.readFile(file, 'utf8')) as WayRec[];
        fetchedAt = st.mtimeMs;
      } catch {
        /* not cached */
      }
      if (!ways) {
        const meta = await this.seed();
        try {
          const gz = await fs.promises.readFile(this.seedFile(key));
          ways = JSON.parse(zlib.gunzipSync(gz).toString('utf8')) as WayRec[];
          fetchedAt = meta.builtAt ?? Date.now();
          source = 'seed';
        } catch {
          // Inside the seed's coverage but no file: the tile has no roads (sea, forest). Never ask Overpass for it.
          if (meta.cover && boxHit(tileBbox(key), meta.cover)) {
            const t = tileBbox(key);
            const eps = 1e-9; // tile edges are k * 0.05 in floating point
            const inside = t.s >= meta.cover.s - eps && t.n <= meta.cover.n + eps && t.w >= meta.cover.w - eps && t.e <= meta.cover.e + eps;
            if (inside) {
              ways = [];
              fetchedAt = meta.builtAt ?? Date.now();
              source = 'seed';
            }
          }
        }
      }
      if (!ways) {
        const t0 = Date.now();
        ways = await fetchOverpass(tileBbox(key));
        await fs.promises.writeFile(file, JSON.stringify(ways));
        fetchedAt = Date.now();
        source = 'overpass';
        console.log(`[graph] tile ${key}: ${ways.length} ways fetched in ${Date.now() - t0} ms`);
      }
      // Main-roads-only tiles keep ~10-20 % of the ways: long trips stay fast and light on memory.
      const kept = level === 'major' ? ways.filter((w) => w.hw <= MAJOR_MAX_HW) : ways;
      this.tiles.set(key, { ways: kept, lastUsed: Date.now(), fetchedAt, level, source });
    })().finally(() => this.inflight.delete(flightKey));
    this.inflight.set(flightKey, p);
    return p;
  }

  /** The map's turn rules, from the bundled seed (none when it has no such file: older seeds, Overpass-only setups). */
  private turnRules: RawTurnRule[] | undefined;
  private rules(): RawTurnRule[] {
    if (this.turnRules) return this.turnRules;
    try {
      const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'restrictions.json.gz'))).toString('utf8')) as [number, number, number, number, number, RawTurnRule['hours']][];
      this.turnRules = rows.map(([from, via, to, only, mask, hours]) => ({ from, via, to, only: only === 1, mask, hours }));
    } catch {
      this.turnRules = [];
    }
    return this.turnRules;
  }

  private rebuildNow() {
    const t0 = Date.now();
    const seen = new Set<number>();
    const ways: WayRec[] = [];
    for (const t of this.tiles.values())
      for (const w of t.ways) {
        if (seen.has(w.id)) continue;
        seen.add(w.id);
        ways.push(w);
      }
    const g = buildGraph(ways, this.rules());
    this.graph = g;
    console.log(
      `[graph] v${g.version}: ${this.tiles.size} tiles, ${g.nodeCount} junctions, ${g.segCount} segments (${Date.now() - t0} ms)`,
    );
    for (const fn of this.listeners) fn(g);
  }

  private scheduleRebuild(): Promise<void> {
    this.rebuildChain = this.rebuildChain
      .then(() => this.rebuildNow())
      .catch((err) => console.error('[graph] rebuild failed', err));
    return this.rebuildChain;
  }

  /**
   * Ensure all tiles covering bbox are loaded; returns the (possibly rebuilt) graph.
   * With `detail`, only tiles touching those boxes (the start and end areas) get every street; the rest of a long
   * trip's corridor loads main roads only – like the road hierarchy navigation apps use.
   */
  async ensure(b: Bbox, detail?: Bbox[]): Promise<Graph> {
    const keys = tilesForBbox(b);
    const levelOf = (k: string): TileLevel => (!detail || detail.some((d) => boxHit(tileBbox(k), d)) ? 'full' : 'major');
    const missing = keys.filter((k) => {
      const t = this.tiles.get(k);
      return !t || ((t.level ?? 'full') === 'major' && levelOf(k) === 'full');
    });
    const now = Date.now();
    for (const k of keys) {
      const t = this.tiles.get(k);
      if (t) t.lastUsed = now;
    }
    if (missing.length) {
      // Sequential fetches are friendlier to public Overpass servers and fail less often than parallel ones.
      const failed: string[] = [];
      for (const k of missing) {
        try {
          await this.loadTile(k, levelOf(k));
        } catch (err) {
          failed.push(k);
          console.warn(`[graph] tile ${k} unavailable: ${(err as Error).message}`);
        }
      }
      this.evict(new Set(keys));
      if (failed.length === missing.length && !this.graph) throw new Error('Overpass unavailable: no road data loaded');
      await this.scheduleRebuild();
    } else if (!this.graph) {
      await this.scheduleRebuild();
    } else {
      await this.rebuildChain;
    }
    return this.graph!;
  }

  /**
   * MAX_LOADED_TILES counts full city tiles: an empty tile (sea, forest) weighs nothing and a main-roads-only tile little,
   * so one long trip's corridor (hundreds of such tiles) no longer pushes the city out and forces a rebuild on the next trip.
   */
  private evict(keep: Set<string>) {
    let load = this.tileLoad;
    if (load <= config.maxLoadedTiles) return;
    const sorted = [...this.tiles.entries()].filter(([k]) => !keep.has(k) && !this.pinned.has(k)).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    while (load > config.maxLoadedTiles && sorted.length) {
      const [k, t] = sorted.shift()!;
      load -= tileWeight(t);
      this.tiles.delete(k);
    }
  }

  /**
   * Can this trip be planned on the graph as it is? Both ends need every street of their tile, the straight line between them
   * at least the main roads. Loading more would mean rebuilding the whole graph (10 s and more on the small host, with every
   * other request waiting) for a margin the route almost never uses; a trip that truly needs it still gets it when this fails.
   */
  covers(a: { lat: number; lng: number }, b: { lat: number; lng: number }): boolean {
    if (!this.graph) return false;
    const full = (p: { lat: number; lng: number }) => {
      const t = this.tiles.get(tilesForBbox({ s: p.lat, n: p.lat, w: p.lng, e: p.lng })[0]);
      return !!t && (t.level ?? 'full') === 'full';
    };
    if (!full(a) || !full(b)) return false;
    return tilesForBbox({ s: Math.min(a.lat, b.lat), n: Math.max(a.lat, b.lat), w: Math.min(a.lng, b.lng), e: Math.max(a.lng, b.lng) }).every((k) => this.tiles.has(k));
  }

  /** Is the road tile around this point part of the current routing graph? */
  hasTileAt(lat: number, lng: number): boolean {
    const key = tilesForBbox({ s: lat, n: lat, w: lng, e: lng })[0];
    return !!key && this.tiles.has(key);
  }

  /** Tiles that are never evicted (the preloaded city centre: every trip starts or ends near it). */
  private pinned = new Set<string>();
  pin(b: Bbox) {
    for (const k of tilesForBbox(b)) this.pinned.add(k);
  }

  /** What counts against MAX_LOADED_TILES: weighted, pinned tiles excluded. */
  get tileLoad() {
    let load = 0;
    for (const [k, t] of this.tiles) if (!this.pinned.has(k)) load += tileWeight(t);
    return Math.round(load * 10) / 10;
  }

  get loadedTiles() {
    return this.tiles.size;
  }

  /**
   * Keep road data current: re-download loaded tiles whose cache file is older than GRAPH_REFRESH_HOURS,
   * one at a time, then rebuild once. Runs in the background; routing keeps using the previous graph meanwhile.
   */
  async refreshStale(): Promise<number> {
    let refreshed = 0;
    const now = Date.now();
    for (const [key, entry] of [...this.tiles.entries()]) {
      if (entry.source === 'seed') continue; // refreshed by the next deploy, which rebuilds the seed from OSM
      if (now - (entry.fetchedAt ?? 0) < CACHE_TTL_MS) continue;
      if ((this.retryAfter.get(key) ?? 0) > now) continue;
      const file = this.cacheFile(key);
      try {
        const ways = await fetchOverpass(tileBbox(key));
        await fs.promises.writeFile(file, JSON.stringify(ways));
        const prev = this.tiles.get(key);
        const kept = prev?.level === 'major' ? ways.filter((w) => w.hw <= MAJOR_MAX_HW) : ways;
        this.tiles.set(key, { ways: kept, lastUsed: prev?.lastUsed ?? Date.now(), fetchedAt: Date.now(), level: prev?.level, source: 'overpass' });
        this.retryAfter.delete(key);
        refreshed++;
      } catch (err) {
        this.retryAfter.set(key, Date.now() + 6 * 3_600_000);
        console.warn(`[graph] refresh of ${key} failed, keeping current data (retry in 6 h): ${(err as Error).message}`);
      }
    }
    if (refreshed) await this.scheduleRebuild();
    return refreshed;
  }
}

export const graphStore = new GraphStore();
