import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from '../config.js';
import type { Bbox } from '../geo.js';
import { accessFromTags, buildGraph, HW_CLASSES, HW_INDEX, onewayFromTags, parseMaxspeed, type Graph, type WayRec } from './graph.js';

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

interface TileEntry {
  ways: WayRec[];
  lastUsed: number;
  fetchedAt?: number;
}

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

  /** When the bundled seed was built (its tiles count as fetched at that time). */
  private seedBuiltAt: number | null | undefined;
  private async seedTime(): Promise<number | null> {
    if (this.seedBuiltAt !== undefined) return this.seedBuiltAt;
    try {
      const meta = JSON.parse(await fs.promises.readFile(path.join(config.graphSeedDir, 'SEED.json'), 'utf8')) as { builtAt: string };
      this.seedBuiltAt = Date.parse(meta.builtAt) || null;
    } catch {
      this.seedBuiltAt = null;
    }
    return this.seedBuiltAt;
  }

  /** Overpass back-off per tile: public servers fail often; don't hammer them (and our CPU) every hour. */
  private retryAfter = new Map<string, number>();

  private async loadTile(key: string): Promise<void> {
    if (this.tiles.has(key)) return;
    let p = this.inflight.get(key);
    if (p) return p;
    p = (async () => {
      const file = this.cacheFile(key);
      let ways: WayRec[] | null = null;
      let fetchedAt = 0;
      // 1) our own cache (fresh downloads), 2) the bundled seed, 3) Overpass.
      try {
        const st = await fs.promises.stat(file);
        ways = JSON.parse(await fs.promises.readFile(file, 'utf8')) as WayRec[];
        fetchedAt = st.mtimeMs;
      } catch {
        /* not cached */
      }
      if (!ways) {
        try {
          const gz = await fs.promises.readFile(this.seedFile(key));
          ways = JSON.parse(zlib.gunzipSync(gz).toString('utf8')) as WayRec[];
          fetchedAt = (await this.seedTime()) ?? Date.now();
        } catch {
          /* tile not in the seed (outside the service area) */
        }
      }
      if (!ways) {
        const t0 = Date.now();
        ways = await fetchOverpass(tileBbox(key));
        await fs.promises.writeFile(file, JSON.stringify(ways));
        fetchedAt = Date.now();
        console.log(`[graph] tile ${key}: ${ways.length} ways fetched in ${Date.now() - t0} ms`);
      }
      this.tiles.set(key, { ways, lastUsed: Date.now(), fetchedAt });
    })().finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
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
    const g = buildGraph(ways);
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

  /** Ensure all tiles covering bbox are loaded; returns the (possibly rebuilt) graph. */
  async ensure(b: Bbox): Promise<Graph> {
    const keys = tilesForBbox(b);
    const missing = keys.filter((k) => !this.tiles.has(k));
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
          await this.loadTile(k);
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

  private evict(keep: Set<string>) {
    if (this.tiles.size <= config.maxLoadedTiles) return;
    const sorted = [...this.tiles.entries()].filter(([k]) => !keep.has(k)).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    while (this.tiles.size > config.maxLoadedTiles && sorted.length) this.tiles.delete(sorted.shift()![0]);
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
      if (now - (entry.fetchedAt ?? 0) < CACHE_TTL_MS) continue;
      if ((this.retryAfter.get(key) ?? 0) > now) continue;
      const file = this.cacheFile(key);
      try {
        const ways = await fetchOverpass(tileBbox(key));
        await fs.promises.writeFile(file, JSON.stringify(ways));
        const prev = this.tiles.get(key);
        this.tiles.set(key, { ways, lastUsed: prev?.lastUsed ?? Date.now(), fetchedAt: Date.now() });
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
