import { config } from '../config.js';
import { haversine } from '../geo.js';
import { REPORT_TYPES, type Report } from '../types.js';
import { CLASS_CAPACITY, segmentsNear, snap, type Graph } from './graph.js';

interface LivePos {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  ts: number;
  navigating: boolean;
}

interface NavSession {
  routeId: string;
  segKeys: string[];
  expires: number;
}

interface Observed {
  speed: number;
  ts: number;
  samples: number;
}

const HEAT_DEG = 0.002; // ≈220 m cells
const OBS_FRESH_MS = 5 * 60_000;
const POS_FRESH_MS = 2 * 60_000;

export interface HeatCell {
  lat: number;
  lng: number;
  count: number;
  avgSpeed: number;
  jam: boolean;
}

/**
 * Live, in-memory traffic picture. Nothing here is persisted: positions are anonymous and expire quickly.
 * Per-graph Float32Arrays are refreshed in the background so A* reads are O(1) array lookups.
 */
export class TrafficState {
  positions = new Map<string, LivePos>();
  sessions = new Map<string, NavSession>();
  private crowdByKey = new Map<string, number>();
  private observedByKey = new Map<string, Observed>();

  graph: Graph | null = null;
  crowd = new Float32Array(0);
  obsSpeed = new Float32Array(0);
  penalty = new Float32Array(0);
  /** seg -> report ids affecting it (for route warnings) */
  hazards = new Map<number, string[]>();
  private crowdDirty = true;
  private obsDirty = true;

  attach(g: Graph) {
    this.graph = g;
    this.crowd = new Float32Array(g.segCount);
    this.obsSpeed = new Float32Array(g.segCount);
    this.penalty = new Float32Array(g.segCount).fill(1);
    this.crowdDirty = true;
    this.obsDirty = true;
    this.recomputePenalties();
    this.refresh();
  }

  /** Called on GPS pings. Returns true if the device is moving slower than walking pace on a road. */
  updatePosition(deviceId: string, lat: number, lng: number, speedKmh: number, heading: number) {
    const now = Date.now();
    const navigating = this.sessions.has(deviceId);
    this.positions.set(deviceId, { lat, lng, speedKmh, heading, ts: now, navigating });
    const g = this.graph;
    if (!g || speedKmh < 0 || speedKmh > 160) return;
    const s = snap(g, lat, lng, null, 25);
    if (!s) return;
    const key = g.segKey[s.seg];
    const prev = this.observedByKey.get(key);
    if (prev && now - prev.ts < OBS_FRESH_MS) {
      prev.speed = prev.speed * 0.7 + speedKmh * 0.3;
      prev.samples = Math.min(prev.samples + 1, 50);
      prev.ts = now;
    } else {
      this.observedByKey.set(key, { speed: speedKmh, ts: now, samples: 1 });
    }
    this.obsDirty = true;
  }

  removeDevice(deviceId: string) {
    this.positions.delete(deviceId);
    this.endNav(deviceId);
  }

  startNav(deviceId: string, routeId: string, segKeys: string[]) {
    this.endNav(deviceId);
    this.sessions.set(deviceId, { routeId, segKeys, expires: Date.now() + config.navSessionTtlMs });
    for (const k of segKeys) this.crowdByKey.set(k, (this.crowdByKey.get(k) ?? 0) + 1);
    this.crowdDirty = true;
  }

  keepAliveNav(deviceId: string) {
    const s = this.sessions.get(deviceId);
    if (s) s.expires = Date.now() + config.navSessionTtlMs;
  }

  endNav(deviceId: string) {
    const s = this.sessions.get(deviceId);
    if (!s) return;
    this.sessions.delete(deviceId);
    for (const k of s.segKeys) {
      const v = (this.crowdByKey.get(k) ?? 0) - 1;
      if (v <= 0) this.crowdByKey.delete(k);
      else this.crowdByKey.set(k, v);
    }
    this.crowdDirty = true;
  }

  /** BPR congestion multiplier: 1 + 0.15 (v/c)^4 with v = app users × CROWD_SCALE. */
  crowdMultiplier(seg: number): number {
    const users = this.crowd[seg];
    if (!users || !this.graph) return 1;
    const len100 = Math.max(1, this.graph.segLen[seg] / 100);
    const v = (users * config.crowdScale) / len100;
    const c = CLASS_CAPACITY[this.graph.segClass[seg]] ?? 20;
    return 1 + 0.15 * Math.pow(v / c, 4);
  }

  /** Housekeeping + array refresh; call every ~2 s. */
  refresh() {
    const now = Date.now();
    for (const [id, p] of this.positions) if (now - p.ts > POS_FRESH_MS) this.positions.delete(id);
    for (const [id, s] of this.sessions) if (s.expires < now) this.endNav(id);
    const g = this.graph;
    if (!g) return;
    if (this.crowdDirty || this.obsDirty) {
      const keyIndex = this.keyIndex(g);
      if (this.crowdDirty) {
        this.crowd.fill(0);
        for (const [k, v] of this.crowdByKey) {
          const seg = keyIndex.get(k);
          if (seg !== undefined) this.crowd[seg] = v;
        }
        this.crowdDirty = false;
      }
      if (this.obsDirty) {
        this.obsSpeed.fill(0);
        for (const [k, o] of this.observedByKey) {
          if (now - o.ts > OBS_FRESH_MS) {
            this.observedByKey.delete(k);
            continue;
          }
          const seg = keyIndex.get(k);
          if (seg !== undefined && o.samples >= 3) this.obsSpeed[seg] = o.speed;
        }
        this.obsDirty = false;
      }
    }
  }

  private cachedKeyIndex: { version: number; map: Map<string, number> } | null = null;
  private keyIndex(g: Graph) {
    if (this.cachedKeyIndex?.version !== g.version) {
      const map = new Map<string, number>();
      g.segKey.forEach((k, i) => map.set(k, i));
      this.cachedKeyIndex = { version: g.version, map };
    }
    return this.cachedKeyIndex.map;
  }

  /** Rebuild hazard penalties from active reports. Cheap enough to run on every approval/expiry. */
  /** Active hazard reports, kept in memory so penalties never wait on the database. */
  private active = new Map<string, Report>();

  setActiveReports(list: Report[]) {
    this.active = new Map(list.map((r) => [r.id, r]));
    this.recomputePenalties();
  }

  /** Incremental update from realtime events. */
  applyReport(r: Report) {
    if (r.status === 'active') this.active.set(r.id, r);
    else this.active.delete(r.id);
    this.recomputePenalties();
  }

  recomputePenalties(reports?: Report[]) {
    const g = this.graph;
    if (!g) return;
    this.penalty.fill(1);
    this.hazards.clear();
    const active = reports ?? [...this.active.values()];
    for (const r of active) {
      const meta = REPORT_TYPES[r.type];
      if (!meta || meta.radiusM <= 0) continue;
      if (r.lat < g.bbox.s - 0.05 || r.lat > g.bbox.n + 0.05 || r.lng < g.bbox.w - 0.05 || r.lng > g.bbox.e + 0.05) continue;
      const sevFactor = r.severity === 'high' ? 1.3 : r.severity === 'low' ? 0.6 : 1;
      const mult = meta.multiplier >= 1000 ? meta.multiplier : 1 + (meta.multiplier - 1) * sevFactor;
      const segs = new Set<number>();
      const pts: [number, number][] = r.line && r.line.length ? densify(r.line, meta.radiusM) : [[r.lat, r.lng]];
      for (const [lat, lng] of pts) for (const s of segmentsNear(g, lat, lng, meta.radiusM)) segs.add(s);
      for (const s of segs) {
        if (mult > this.penalty[s]) this.penalty[s] = mult;
        const list = this.hazards.get(s);
        if (list) list.push(r.id);
        else this.hazards.set(s, [r.id]);
      }
    }
  }

  /**
   * Ground truth from live GPS: is traffic actually slow around this point?
   * true = measured speeds < 12 km/h, false = flowing (> 25 km/h), null = no / ambiguous data.
   */
  slowTrafficAt(lat: number, lng: number, radiusM = 150): boolean | null {
    const g = this.graph;
    if (!g) return null;
    this.refresh();
    let sum = 0;
    let n = 0;
    for (const s of segmentsNear(g, lat, lng, radiusM)) {
      const v = this.obsSpeed[s];
      if (v > 0) {
        sum += v;
        n++;
      }
    }
    if (n === 0) return null;
    const avg = sum / n;
    if (avg < 12) return true;
    if (avg > 25) return false;
    return null;
  }

  heatmap(): HeatCell[] {
    const cells = new Map<string, { lat: number; lng: number; count: number; speedSum: number; moving: number }>();
    const now = Date.now();
    for (const p of this.positions.values()) {
      if (now - p.ts > POS_FRESH_MS) continue;
      const y = Math.floor(p.lat / HEAT_DEG);
      const x = Math.floor(p.lng / HEAT_DEG);
      const k = `${y}:${x}`;
      let c = cells.get(k);
      if (!c) cells.set(k, (c = { lat: (y + 0.5) * HEAT_DEG, lng: (x + 0.5) * HEAT_DEG, count: 0, speedSum: 0, moving: 0 }));
      c.count++;
      c.speedSum += Math.max(0, p.speedKmh);
      if (p.navigating) c.moving++;
    }
    return [...cells.values()].map((c) => {
      const avg = c.speedSum / c.count;
      return {
        lat: c.lat,
        lng: c.lng,
        count: c.count,
        avgSpeed: Math.round(avg * 10) / 10,
        jam: c.count >= 4 && c.moving >= 2 && avg < 7,
      };
    });
  }

  /** Device ids whose active navigation passes through any of the given segments. */
  sessionsThrough(segKeys: Set<string>): string[] {
    const out: string[] = [];
    for (const [id, s] of this.sessions) if (s.segKeys.some((k) => segKeys.has(k))) out.push(id);
    return out;
  }

  get onlineCount() {
    return this.positions.size;
  }
}

/** Insert intermediate points so consecutive points are at most `step` meters apart. */
function densify(line: [number, number][], step: number): [number, number][] {
  if (line.length < 2) return line;
  const out: [number, number][] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [la, lo] = line[i - 1];
    const [lb, lob] = line[i];
    const d = haversine(la, lo, lb, lob);
    const n = Math.max(1, Math.ceil(d / Math.max(20, step)));
    for (let k = 1; k <= n; k++) out.push([la + ((lb - la) * k) / n, lo + ((lob - lo) * k) / n]);
  }
  return out;
}

export const traffic = new TrafficState();
