import { config } from '../config.js';
import { haversine } from '../geo.js';
import { REPORT_TYPES } from '../types.js';
import { baseSpeedKmh, CLASS_CAPACITY, segmentsNear, segPoints, snap } from './graph.js';
const HEAT_DEG = 0.002; // ≈220 m cells
const OBS_FRESH_MS = 5 * 60_000;
const POS_FRESH_MS = 2 * 60_000;
/** Hour of the week in Vietnam time (UTC+7), 0 = Monday 00:00. */
export function hourOfWeek(ts = Date.now()) {
    const d = new Date(ts + 7 * 3_600_000);
    return ((d.getUTCDay() + 6) % 7) * 24 + d.getUTCHours();
}
/**
 * Colour rule shared with the clients' legend.
 * Red: crawling (< 8 km/h) or under 40 % of free flow. Yellow: clearly slower than what is normal on this road
 * at this hour (< 80 %), or under 65 % of free flow. Green otherwise.
 */
export function flowLevel(speed, freeFlow, typical) {
    if (speed < 8 || speed < 0.4 * freeFlow)
        return 2;
    if (speed < 0.8 * typical || speed < 0.65 * freeFlow)
        return 1;
    return 0;
}
/**
 * Typical Ho Chi Minh City congestion by road class and time, used until enough real GPS history exists for a road.
 * Returns the share of free-flow speed one can usually expect (1 = free flow). Weekday peaks 7–9 h and 16:30–19 h hit
 * the arterials hardest; weekends peak lighter in the late afternoon and evening.
 */
export function typicalFactor(hwClass, how) {
    const day = Math.floor(how / 24); // 0 = Monday
    const h = how % 24;
    const weekend = day >= 5;
    // HW_CLASSES order: motorway, motorway_link, trunk, trunk_link, primary, primary_link, secondary, secondary_link, tertiary, tertiary_link, …
    const arterial = hwClass >= 2 && hwClass <= 7; // trunk … secondary
    const collector = hwClass === 8 || hwClass === 9; // tertiary
    const weight = arterial ? 1 : collector ? 0.7 : hwClass <= 1 ? 0.6 : 0.35;
    let load; // 0 = empty roads, 1 = worst usual peak
    if (weekend)
        load = h >= 16 && h < 21 ? 0.55 : h >= 9 && h < 16 ? 0.35 : h >= 6 && h < 9 ? 0.25 : 0.05;
    else if ((h >= 7 && h < 9) || (h >= 17 && h < 19))
        load = 1;
    else if (h === 16 || h === 19 || h === 6 || h === 9)
        load = 0.65;
    else if (h >= 10 && h < 16)
        load = 0.35;
    else if (h >= 20 && h < 22)
        load = 0.3;
    else
        load = 0.05;
    return Math.max(0.3, 1 - 0.62 * load * weight);
}
const BASELINE_MIN_SAMPLES = 5;
const round5 = (x) => Math.round(x * 1e5) / 1e5;
/**
 * Live, in-memory traffic picture. Nothing here is persisted: positions are anonymous and expire quickly.
 * Per-graph Float32Arrays are refreshed in the background so A* reads are O(1) array lookups.
 */
export class TrafficState {
    positions = new Map();
    sessions = new Map();
    crowdByKey = new Map();
    observedByKey = new Map();
    graph = null;
    crowd = new Float32Array(0);
    obsSpeed = new Float32Array(0);
    penalty = new Float32Array(0);
    /** seg -> report ids affecting it (for route warnings) */
    hazards = new Map();
    crowdDirty = true;
    obsDirty = true;
    attach(g) {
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
    updatePosition(deviceId, lat, lng, speedKmh, heading) {
        const now = Date.now();
        const navigating = this.sessions.has(deviceId);
        this.positions.set(deviceId, { lat, lng, speedKmh, heading, ts: now, navigating });
        const g = this.graph;
        if (!g || speedKmh < 0 || speedKmh > 160)
            return;
        const s = snap(g, lat, lng, null, 25);
        if (!s)
            return;
        const key = g.segKey[s.seg];
        const prev = this.observedByKey.get(key);
        if (prev && now - prev.ts < OBS_FRESH_MS) {
            prev.speed = prev.speed * 0.7 + speedKmh * 0.3;
            prev.samples = Math.min(prev.samples + 1, 50);
            prev.ts = now;
        }
        else {
            this.observedByKey.set(key, { speed: speedKmh, ts: now, samples: 1 });
        }
        this.learnBaseline(key, speedKmh, now);
        this.obsDirty = true;
    }
    // ---- live speeds from a third party (TomTom): treated like our own GPS measurements ----
    externalByKey = new Map();
    /** Store a live measurement from an external provider for a segment (expires like GPS samples). */
    injectExternal(key, current, free) {
        this.externalByKey.set(key, { current, free, ts: Date.now() });
        this.obsDirty = true;
    }
    /** Up to `max` sample points along a route, evenly spread, preferring main roads and skipping fresh measurements. */
    samplePoints(segKeys, max) {
        const g = this.graph;
        if (!g || !segKeys.length)
            return [];
        const idx = this.keyIndex(g);
        const now = Date.now();
        const candidates = segKeys
            .map((k) => ({ k, seg: idx.get(k) }))
            .filter((c) => c.seg !== undefined && g.segLen[c.seg] > 60)
            .filter((c) => {
            const ext = this.externalByKey.get(c.k);
            return !(ext && now - ext.ts < 3 * 60_000);
        });
        const main = candidates.filter((c) => g.segClass[c.seg] <= 9);
        const pool = main.length >= max ? main : candidates;
        const out = [];
        const step = Math.max(1, pool.length / max);
        for (let i = 0; i < pool.length && out.length < max; i += step) {
            const c = pool[Math.floor(i)];
            const pts = segPoints(g, c.seg);
            const [lat, lng] = pts[Math.floor(pts.length / 2)];
            out.push({ key: c.k, lat, lng });
        }
        return out;
    }
    // ---- "normal for this hour": per segment, per hour of the week, learned from every GPS sample ----
    /** segKey -> 168 hourly mean speeds + sample counts */
    baseline = new Map();
    baselineDirty = false;
    /** segKey -> day number (Vietnam time) -> [mean speed, samples]; the last 35 days, for weekly / monthly averages */
    daily = new Map();
    learnDaily(key, speedKmh, now) {
        const day = Math.floor((now + 7 * 3_600_000) / 86_400_000);
        let m = this.daily.get(key);
        if (!m)
            this.daily.set(key, (m = new Map()));
        const cur = m.get(day) ?? [0, 0];
        const n = Math.min(cur[1] + 1, 5000);
        m.set(day, [cur[0] + (speedKmh - cur[0]) / n, n]);
        if (m.size > 35)
            for (const d of [...m.keys()].sort((a, b) => a - b).slice(0, m.size - 35))
                m.delete(d);
    }
    learnBaseline(key, speedKmh, now) {
        this.learnDaily(key, speedKmh, now);
        let b = this.baseline.get(key);
        if (!b)
            this.baseline.set(key, (b = { s: new Float32Array(168), c: new Uint16Array(168) }));
        const h = hourOfWeek(now);
        const n = Math.min(b.c[h] + 1, 500); // capped running mean: adapts slowly as roads change
        b.s[h] += (speedKmh - b.s[h]) / n;
        b.c[h] = n;
        this.baselineDirty = true;
    }
    /** Normal speed on this segment at this hour (learned), or null when there is not enough history yet. */
    typicalSpeed(key, now = Date.now()) {
        const b = this.baseline.get(key);
        const h = hourOfWeek(now);
        return b && b.c[h] >= BASELINE_MIN_SAMPLES ? b.s[h] : null;
    }
    exportBaseline() {
        const out = {};
        for (const [k, b] of this.baseline) {
            const rows = [];
            for (let h = 0; h < 168; h++)
                if (b.c[h])
                    rows.push([h, Math.round(b.s[h] * 10) / 10, b.c[h]]);
            if (rows.length)
                out[k] = rows;
        }
        // daily means ride along in the same file, under "d:<segKey>"
        for (const [k, m] of this.daily)
            out[`d:${k}`] = [...m].map(([d, [s, n]]) => [d, Math.round(s * 10) / 10, n]);
        return out;
    }
    importBaseline(data) {
        for (const [k, rows] of Object.entries(data)) {
            if (k.startsWith('d:')) {
                this.daily.set(k.slice(2), new Map(rows.map(([d, s, n]) => [d, [s, n]])));
                continue;
            }
            const b = { s: new Float32Array(168), c: new Uint16Array(168) };
            for (const [h, s, c] of rows)
                if (h >= 0 && h < 168)
                    ((b.s[h] = s), (b.c[h] = c));
            this.baseline.set(k, b);
        }
    }
    /**
     * Everything known about one road segment for the road card: live state, the usual pattern by hour and weekday
     * (learned from GPS when there is enough history, otherwise the city model), the usual worst times, and the
     * measured daily averages of the last week / month.
     */
    roadInfo(g, seg, now = Date.now()) {
        const key = g.segKey[seg];
        const free = baseSpeedKmh(g, seg, 'motorbike') || baseSpeedKmh(g, seg, 'car') || 25;
        const b = this.baseline.get(key);
        const learnedHours = b ? b.c.reduce((n, c) => n + (c >= BASELINE_MIN_SAMPLES ? 1 : 0), 0) : 0;
        const ratioAt = (how) => {
            const learned = b && b.c[how] >= BASELINE_MIN_SAMPLES ? b.s[how] : null;
            return Math.max(0.05, Math.min(1, learned !== null ? learned / free : typicalFactor(g.segClass[seg], how)));
        };
        const lvl = (r) => (r < 0.5 ? 2 : r < 0.75 ? 1 : 0);
        const week = Array.from({ length: 168 }, (_, h) => Math.round(ratioAt(h) * 100) / 100);
        const today = Math.floor(hourOfWeek(now) / 24);
        // weekday average over waking hours (6 h – 22 h)
        const byDay = Array.from({ length: 7 }, (_, d) => {
            let s = 0;
            for (let h = 6; h < 22; h++)
                s += week[d * 24 + h];
            return Math.round((s / 16) * 100) / 100;
        });
        const peaks = week
            .map((r, how) => ({ day: Math.floor(how / 24), hour: how % 24, ratio: r }))
            .filter((p) => p.hour >= 6 && p.hour < 22)
            .sort((a, c) => a.ratio - c.ratio)
            .slice(0, 4)
            .map((p) => ({ ...p, level: lvl(p.ratio) }));
        const live = this.levelOf(g, seg, now);
        const obs = this.obsSpeed[seg];
        const dayNow = Math.floor((now + 7 * 3_600_000) / 86_400_000);
        const dm = this.daily.get(key);
        const avg = (days) => {
            if (!dm)
                return null;
            let s = 0, n = 0;
            for (const [d, [v, c]] of dm)
                if (d > dayNow - days)
                    (s += v * c), (n += c);
            return n ? { speed: Math.round(s / n), ratio: Math.round((s / n / free) * 100) / 100, samples: n } : null;
        };
        return {
            key,
            name: g.names[g.segName[seg]] || null,
            cls: g.segClass[seg],
            free: Math.round(free),
            now: { level: live.level, live: live.live, speed: obs > 0 ? Math.round(obs) : null, expected: Math.round(this.expectedSpeed(g, seg, free, now).speed) },
            learned: learnedHours >= 24,
            week,
            today,
            byDay,
            peaks,
            week7: avg(7),
            month30: avg(30),
            daily: dm ? [...dm].sort((a, c) => a[0] - c[0]).slice(-30).map(([d, [v, c]]) => ({ day: d, speed: Math.round(v), samples: c })) : [],
        };
    }
    /**
     * Expected speed on a segment at a given time (km/h) when nobody is measuring it right now:
     * learned history for that road and hour if available, otherwise the typical city pattern.
     */
    expectedSpeed(g, seg, free, ts = Date.now()) {
        const learned = this.typicalSpeed(g.segKey[seg], ts);
        if (learned !== null)
            return { speed: Math.min(free, learned), learned: true };
        return { speed: free * typicalFactor(g.segClass[seg], hourOfWeek(ts)), learned: false };
    }
    /**
     * Colour of a segment right now: live GPS if fresh (`live`), else the expected pattern for this hour (`predicted`).
     */
    levelOf(g, seg, ts = Date.now()) {
        const free = baseSpeedKmh(g, seg, 'motorbike') || baseSpeedKmh(g, seg, 'car') || 25;
        const ext = this.externalByKey.get(g.segKey[seg]);
        if (ext && ts - ext.ts < 5 * 60_000 && !this.observedByKey.has(g.segKey[seg])) {
            const r = ext.current / Math.max(1, ext.free);
            return { level: r < 0.4 ? 2 : r < 0.75 ? 1 : 0, live: true };
        }
        const obs = this.obsSpeed[seg];
        if (obs > 0) {
            const typical = this.typicalSpeed(g.segKey[seg], ts) ?? free * 0.75;
            return { level: flowLevel(obs, free, typical), live: true };
        }
        const e = this.expectedSpeed(g, seg, free, ts);
        const exp = e.speed / free;
        // Learned from real trips: the full scale. Only the generic rush-hour guess: never red (it would paint every main road
        // of the city "congested" at 8 am with no one actually reporting it) — at most "busier than usual".
        if (!e.learned)
            return { level: exp < 0.7 ? 1 : 0, live: false };
        return { level: exp < 0.5 ? 2 : exp < 0.75 ? 1 : 0, live: false };
    }
    /**
     * Usual state of the main roads in a box at this hour (green / yellow / red), for when no live data covers them.
     * Only trunk/primary/secondary roads, so the payload stays small.
     */
    predictedSegments(bbox, limit = 12000) {
        const g = this.graph;
        if (!g)
            return [];
        const out = [];
        const now = Date.now();
        for (let seg = 0; seg < g.segCount && out.length < limit; seg++) {
            const c = g.segClass[seg];
            if (c < 2 || c > 7 || this.obsSpeed[seg] > 0)
                continue;
            const a = g.segA[seg];
            const la = g.lat[a];
            const lo = g.lng[a];
            if (la < bbox.s || la > bbox.n || lo < bbox.w || lo > bbox.e)
                continue;
            const { level } = this.levelOf(g, seg, now);
            const free = baseSpeedKmh(g, seg, 'motorbike') || 25;
            out.push({ k: g.segKey[seg], l: level, v: 0, n: Math.round(this.expectedSpeed(g, seg, free, now).speed), p: segPoints(g, seg).map(([x, y]) => [round5(x), round5(y)]) });
        }
        return out;
    }
    /**
     * Road segments with live measurements, coloured green / yellow / red. Only segments that real users drove in
     * the last few minutes are returned – no guessing.
     */
    flowSegments(bbox) {
        const g = this.graph;
        if (!g)
            return [];
        const keyIndex = this.keyIndex(g);
        const now = Date.now();
        const out = [];
        for (const [k, o] of this.observedByKey) {
            if (now - o.ts > OBS_FRESH_MS || o.samples < 2)
                continue;
            const seg = keyIndex.get(k);
            if (seg === undefined)
                continue;
            const pts = segPoints(g, seg);
            if (bbox && !pts.some(([la, lo]) => la >= bbox.s && la <= bbox.n && lo >= bbox.w && lo <= bbox.e))
                continue;
            const free = baseSpeedKmh(g, seg, 'motorbike') || baseSpeedKmh(g, seg, 'car') || 25;
            const typical = this.typicalSpeed(k, now) ?? free * 0.75;
            out.push({
                k,
                l: flowLevel(o.speed, free, typical),
                v: Math.round(o.speed),
                n: Math.round(typical),
                p: pts.map(([la, lo]) => [round5(la), round5(lo)]),
            });
        }
        for (const [k, e] of this.externalByKey) {
            if (now - e.ts > 5 * 60_000 || this.observedByKey.has(k))
                continue;
            const seg = keyIndex.get(k);
            if (seg === undefined)
                continue;
            const pts = segPoints(g, seg);
            if (bbox && !pts.some(([la, lo]) => la >= bbox.s && la <= bbox.n && lo >= bbox.w && lo <= bbox.e))
                continue;
            const r = e.current / Math.max(1, e.free);
            out.push({ k, l: r < 0.4 ? 2 : r < 0.75 ? 1 : 0, v: Math.round(e.current), n: Math.round(e.free), p: pts.map(([la, lo]) => [round5(la), round5(lo)]) });
        }
        return out;
    }
    removeDevice(deviceId) {
        this.positions.delete(deviceId);
        this.endNav(deviceId);
    }
    startNav(deviceId, routeId, segKeys) {
        this.endNav(deviceId);
        this.sessions.set(deviceId, { routeId, segKeys, expires: Date.now() + config.navSessionTtlMs });
        for (const k of segKeys)
            this.crowdByKey.set(k, (this.crowdByKey.get(k) ?? 0) + 1);
        this.crowdDirty = true;
    }
    keepAliveNav(deviceId) {
        const s = this.sessions.get(deviceId);
        if (s)
            s.expires = Date.now() + config.navSessionTtlMs;
    }
    endNav(deviceId) {
        const s = this.sessions.get(deviceId);
        if (!s)
            return;
        this.sessions.delete(deviceId);
        for (const k of s.segKeys) {
            const v = (this.crowdByKey.get(k) ?? 0) - 1;
            if (v <= 0)
                this.crowdByKey.delete(k);
            else
                this.crowdByKey.set(k, v);
        }
        this.crowdDirty = true;
    }
    /** BPR congestion multiplier: 1 + 0.15 (v/c)^4 with v = app users × CROWD_SCALE. */
    crowdMultiplier(seg) {
        const users = this.crowd[seg];
        if (!users || !this.graph)
            return 1;
        const len100 = Math.max(1, this.graph.segLen[seg] / 100);
        const v = (users * config.crowdScale) / len100;
        const c = CLASS_CAPACITY[this.graph.segClass[seg]] ?? 20;
        return 1 + 0.15 * Math.pow(v / c, 4);
    }
    /** Housekeeping + array refresh; call every ~2 s. */
    refresh() {
        const now = Date.now();
        for (const [id, p] of this.positions)
            if (now - p.ts > POS_FRESH_MS)
                this.positions.delete(id);
        for (const [id, s] of this.sessions)
            if (s.expires < now)
                this.endNav(id);
        const g = this.graph;
        if (!g)
            return;
        if (this.crowdDirty || this.obsDirty) {
            const keyIndex = this.keyIndex(g);
            if (this.crowdDirty) {
                this.crowd.fill(0);
                for (const [k, v] of this.crowdByKey) {
                    const seg = keyIndex.get(k);
                    if (seg !== undefined)
                        this.crowd[seg] = v;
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
                    if (seg !== undefined && o.samples >= 3)
                        this.obsSpeed[seg] = o.speed;
                }
                for (const [k, e] of this.externalByKey) {
                    if (now - e.ts > 5 * 60_000) {
                        this.externalByKey.delete(k);
                        continue;
                    }
                    const seg = keyIndex.get(k);
                    if (seg !== undefined && !this.obsSpeed[seg])
                        this.obsSpeed[seg] = Math.max(1, e.current);
                }
                this.obsDirty = false;
            }
        }
    }
    cachedKeyIndex = null;
    keyIndex(g) {
        if (this.cachedKeyIndex?.version !== g.version) {
            const map = new Map();
            g.segKey.forEach((k, i) => map.set(k, i));
            this.cachedKeyIndex = { version: g.version, map };
        }
        return this.cachedKeyIndex.map;
    }
    /** Rebuild hazard penalties from active reports. Cheap enough to run on every approval/expiry. */
    /** Active hazard reports, kept in memory so penalties never wait on the database. */
    active = new Map();
    setActiveReports(list) {
        this.active = new Map(list.map((r) => [r.id, r]));
        this.recomputePenalties();
    }
    /** Incremental update from realtime events. */
    applyReport(r) {
        if (r.status === 'active')
            this.active.set(r.id, r);
        else
            this.active.delete(r.id);
        this.recomputePenalties();
    }
    recomputePenalties(reports) {
        const g = this.graph;
        if (!g)
            return;
        this.penalty.fill(1);
        this.hazards.clear();
        const active = reports ?? [...this.active.values()];
        for (const r of active) {
            const meta = REPORT_TYPES[r.type];
            if (!meta || meta.radiusM <= 0)
                continue;
            if (r.lat < g.bbox.s - 0.05 || r.lat > g.bbox.n + 0.05 || r.lng < g.bbox.w - 0.05 || r.lng > g.bbox.e + 0.05)
                continue;
            const sevFactor = r.severity === 'high' ? 1.3 : r.severity === 'low' ? 0.6 : 1;
            const mult = meta.multiplier >= 1000 ? meta.multiplier : 1 + (meta.multiplier - 1) * sevFactor;
            const segs = new Set();
            const pts = r.line && r.line.length ? densify(r.line, meta.radiusM) : [[r.lat, r.lng]];
            for (const [lat, lng] of pts)
                for (const s of segmentsNear(g, lat, lng, meta.radiusM))
                    segs.add(s);
            for (const s of segs) {
                if (mult > this.penalty[s])
                    this.penalty[s] = mult;
                const list = this.hazards.get(s);
                if (list)
                    list.push(r.id);
                else
                    this.hazards.set(s, [r.id]);
            }
        }
    }
    /**
     * Ground truth from live GPS: is traffic actually slow around this point?
     * true = measured speeds < 12 km/h, false = flowing (> 25 km/h), null = no / ambiguous data.
     */
    slowTrafficAt(lat, lng, radiusM = 150) {
        const g = this.graph;
        if (!g)
            return null;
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
        if (n === 0)
            return null;
        const avg = sum / n;
        if (avg < 12)
            return true;
        if (avg > 25)
            return false;
        return null;
    }
    heatmap() {
        const cells = new Map();
        const now = Date.now();
        for (const p of this.positions.values()) {
            if (now - p.ts > POS_FRESH_MS)
                continue;
            const y = Math.floor(p.lat / HEAT_DEG);
            const x = Math.floor(p.lng / HEAT_DEG);
            const k = `${y}:${x}`;
            let c = cells.get(k);
            if (!c)
                cells.set(k, (c = { lat: (y + 0.5) * HEAT_DEG, lng: (x + 0.5) * HEAT_DEG, count: 0, speedSum: 0, moving: 0 }));
            c.count++;
            c.speedSum += Math.max(0, p.speedKmh);
            if (p.navigating)
                c.moving++;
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
    sessionsThrough(segKeys) {
        const out = [];
        for (const [id, s] of this.sessions)
            if (s.segKeys.some((k) => segKeys.has(k)))
                out.push(id);
        return out;
    }
    get onlineCount() {
        return this.positions.size;
    }
}
/** Insert intermediate points so consecutive points are at most `step` meters apart. */
function densify(line, step) {
    if (line.length < 2)
        return line;
    const out = [line[0]];
    for (let i = 1; i < line.length; i++) {
        const [la, lo] = line[i - 1];
        const [lb, lob] = line[i];
        const d = haversine(la, lo, lb, lob);
        const n = Math.max(1, Math.ceil(d / Math.max(20, step)));
        for (let k = 1; k <= n; k++)
            out.push([la + ((lb - la) * k) / n, lo + ((lob - lo) * k) / n]);
    }
    return out;
}
export const traffic = new TrafficState();
//# sourceMappingURL=traffic.js.map