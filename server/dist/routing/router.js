import crypto from 'node:crypto';
import { angleDiff, bearing, haversine } from '../geo.js';
import { MSG, t as tr } from '../i18n.js';
import { astar } from './astar.js';
import { baseSpeedKmh, dirAllowed, mainNetwork, PROFILE_VMAX_MS, segAllowed, segPoints, sliceSeg, snap, } from './graph.js';
export class RouteError extends Error {
    code;
    msg;
    constructor(code, msg) {
        super(msg.en);
        this.code = code;
        this.msg = msg;
    }
}
function makeEdgeCost(ctx) {
    const { g, t, profile, live, extra } = ctx;
    const now = Date.now();
    const usesObs = profile === 'car' || profile === 'motorbike';
    return (seg, dir) => {
        if (!segAllowed(g, seg, profile) || !dirAllowed(g, seg, dir, profile))
            return Infinity;
        if (ctx.mode === 'shortest')
            return g.segLen[seg] * (extra?.get(seg) ?? 1);
        let speed = baseSpeedKmh(g, seg, profile);
        if (live && usesObs) {
            const obs = t.obsSpeed[seg];
            // Live GPS when someone is driving there now; otherwise the speed usually seen at this hour.
            if (obs > 0)
                speed = Math.min(speed, Math.max(3, obs * 1.1));
            else
                speed = Math.max(3, t.expectedSpeed(g, seg, speed, now).speed);
        }
        let time = g.segLen[seg] / (speed / 3.6);
        if (ctx.mode === 'least_traffic' && live && usesObs) {
            const { level } = t.levelOf(g, seg, now);
            time *= level === 2 ? 2.2 : level === 1 ? 1.45 : 1;
        }
        if (ctx.mode === 'main_roads' && g.segClass[seg] > 9)
            time *= 1.9; // below tertiary: lanes and alleys
        if (live) {
            time *= t.penalty[seg] || 1;
            if (usesObs)
                time *= t.crowdMultiplier(seg);
        }
        if (extra)
            time *= extra.get(seg) ?? 1;
        return time;
    };
}
function search(g, ctx, from, to) {
    const cost = makeEdgeCost(ctx);
    const part = (seg, dir, meters) => {
        const c = cost(seg, dir);
        return c === Infinity ? Infinity : (c * meters) / Math.max(0.01, g.segLen[seg]);
    };
    const S = from.seg;
    const T = to.seg;
    const lenS = g.segLen[S];
    const lenT = g.segLen[T];
    const seeds = [];
    const toA = part(S, 0, from.along);
    const toB = part(S, 1, lenS - from.along);
    if (toA < Infinity)
        seeds.push({ node: g.segA[S], cost: toA });
    if (toB < Infinity)
        seeds.push({ node: g.segB[S], cost: toB });
    const goals = [];
    const fromA = part(T, 1, to.along);
    const fromB = part(T, 0, lenT - to.along);
    if (fromA < Infinity)
        goals.push({ node: g.segA[T], cost: fromA });
    if (fromB < Infinity)
        goals.push({ node: g.segB[T], cost: fromB });
    let direct = Infinity;
    if (S === T)
        direct = to.along >= from.along ? part(S, 1, to.along - from.along) : part(S, 0, from.along - to.along);
    const res = seeds.length && goals.length ? astar(g, seeds, goals, cost, to, PROFILE_VMAX_MS[ctx.profile]) : null;
    if (direct < Infinity && (!res || direct <= res.cost)) {
        return { segs: [], dirs: [], startNode: -1, goalNode: -1, direct: true };
    }
    if (!res)
        return null;
    return { segs: res.segs, dirs: res.dirs, startNode: res.startNode, goalNode: res.goalNode, direct: false };
}
function evaluate(g, ctx, p, from, to) {
    const cost = makeEdgeCost(ctx);
    const part = (seg, dir, m) => (cost(seg, dir) * m) / Math.max(0.01, g.segLen[seg]);
    if (p.direct) {
        const dir = to.along >= from.along ? 1 : 0;
        const m = Math.abs(to.along - from.along);
        return { duration: part(from.seg, dir, m), distance: m };
    }
    const startIsA = p.startNode === g.segA[from.seg];
    const goalIsA = p.goalNode === g.segA[to.seg];
    let duration = startIsA ? part(from.seg, 0, from.along) : part(from.seg, 1, g.segLen[from.seg] - from.along);
    let distance = startIsA ? from.along : g.segLen[from.seg] - from.along;
    for (let i = 0; i < p.segs.length; i++) {
        duration += cost(p.segs[i], p.dirs[i]);
        distance += g.segLen[p.segs[i]];
    }
    duration += goalIsA ? part(to.seg, 1, to.along) : part(to.seg, 0, g.segLen[to.seg] - to.along);
    distance += goalIsA ? to.along : g.segLen[to.seg] - to.along;
    return { duration, distance };
}
function buildLegs(g, ctx, p, from, to) {
    const cost = makeEdgeCost(ctx);
    const name = (seg) => g.names[g.segName[seg]] || '';
    const legOf = (seg, dir, coords, meters) => ({
        name: name(seg),
        coords,
        length: meters,
        duration: (cost(seg, dir) * meters) / Math.max(0.01, g.segLen[seg]),
    });
    if (p.direct) {
        const dir = to.along >= from.along ? 1 : 0;
        return [legOf(from.seg, dir, sliceSeg(g, from.seg, from.along, to.along), Math.abs(to.along - from.along))];
    }
    const legs = [];
    const startIsA = p.startNode === g.segA[from.seg];
    const lenS = g.segLen[from.seg];
    legs.push(legOf(from.seg, startIsA ? 0 : 1, sliceSeg(g, from.seg, from.along, startIsA ? 0 : lenS), startIsA ? from.along : lenS - from.along));
    for (let i = 0; i < p.segs.length; i++) {
        const seg = p.segs[i];
        const pts = segPoints(g, seg);
        if (p.dirs[i] === 0)
            pts.reverse();
        legs.push(legOf(seg, p.dirs[i], pts, g.segLen[seg]));
    }
    const goalIsA = p.goalNode === g.segA[to.seg];
    const lenT = g.segLen[to.seg];
    legs.push(legOf(to.seg, goalIsA ? 1 : 0, sliceSeg(g, to.seg, goalIsA ? 0 : lenT, to.along), goalIsA ? to.along : lenT - to.along));
    return legs.filter((l) => l.coords.length >= 2 && l.length > 0.5);
}
const startBearing = (c) => bearing(c[0][0], c[0][1], c[Math.min(1, c.length - 1)][0], c[Math.min(1, c.length - 1)][1]);
const endBearing = (c) => bearing(c[Math.max(0, c.length - 2)][0], c[Math.max(0, c.length - 2)][1], c[c.length - 1][0], c[c.length - 1][1]);
function maneuverFor(delta) {
    const a = Math.abs(delta);
    if (a < 20)
        return 'straight';
    if (a > 160)
        return 'uturn';
    const side = delta < 0 ? 'left' : 'right';
    if (a < 45)
        return `slight_${side}`;
    if (a < 120)
        return side;
    return `sharp_${side}`;
}
const MANEUVER_EN = {
    depart: 'Depart',
    straight: 'Continue',
    slight_left: 'Bear left',
    left: 'Turn left',
    sharp_left: 'Sharp left',
    slight_right: 'Bear right',
    right: 'Turn right',
    sharp_right: 'Sharp right',
    uturn: 'Make a U-turn',
    arrive: 'Arrive',
};
const MANEUVER_VI = {
    depart: 'Xuất phát',
    straight: 'Đi thẳng',
    slight_left: 'Chếch trái',
    left: 'Rẽ trái',
    sharp_left: 'Quẹo gắt trái',
    slight_right: 'Chếch phải',
    right: 'Rẽ phải',
    sharp_right: 'Quẹo gắt phải',
    uturn: 'Quay đầu',
    arrive: 'Đến nơi',
};
function buildSteps(legs, lang) {
    const M = lang === 'en' ? MANEUVER_EN : MANEUVER_VI;
    const steps = [];
    let cur = null;
    let prevEnd = 0;
    for (let i = 0; i < legs.length; i++) {
        const leg = legs[i];
        const sb = startBearing(leg.coords);
        const delta = i === 0 ? 0 : angleDiff(prevEnd, sb);
        const sameRoad = cur && leg.name === cur.name && Math.abs(delta) < 40;
        const minorBend = cur && !leg.name && Math.abs(delta) < 25;
        if (cur && (sameRoad || minorBend)) {
            cur.distance += leg.length;
            cur.duration += leg.duration;
        }
        else {
            const maneuver = i === 0 ? 'depart' : maneuverFor(delta);
            const road = leg.name || tr(lang, 'đường không tên', 'unnamed road');
            cur = {
                maneuver,
                name: leg.name,
                instruction: maneuver === 'depart'
                    ? tr(lang, `Xuất phát theo ${road}`, `Head out on ${road}`)
                    : tr(lang, `${M[maneuver]} vào ${road}`, `${M[maneuver]} onto ${road}`),
                distance: leg.length,
                duration: leg.duration,
                lat: leg.coords[0][0],
                lng: leg.coords[0][1],
            };
            steps.push(cur);
        }
        prevEnd = endBearing(leg.coords);
    }
    const last = legs[legs.length - 1];
    if (last) {
        const end = last.coords[last.coords.length - 1];
        steps.push({ maneuver: 'arrive', name: '', instruction: tr(lang, 'Đã đến nơi', 'You have arrived'), distance: 0, duration: 0, lat: end[0], lng: end[1] });
    }
    for (const s of steps) {
        s.distance = Math.round(s.distance);
        s.duration = Math.round(s.duration);
    }
    return steps;
}
function pathSegs(p, from, to) {
    return p.direct ? [from.seg] : [from.seg, ...p.segs, to.seg];
}
function overlap(g, a, b) {
    const setB = new Set(b);
    let shared = 0;
    let lenA = 0;
    let lenB = 0;
    for (const s of a) {
        lenA += g.segLen[s];
        if (setB.has(s))
            shared += g.segLen[s];
    }
    for (const s of b)
        lenB += g.segLen[s];
    return shared / Math.max(1, Math.min(lenA, lenB));
}
/** Route ids -> segment keys so a client can start a navigation session without resending geometry. */
const routeCache = new Map();
export function lookupRoute(id) {
    return routeCache.get(id) ?? null;
}
function remember(id, segKeys, graphVersion) {
    routeCache.set(id, { segKeys, graphVersion, created: Date.now() });
    if (routeCache.size > 5000) {
        const oldest = routeCache.keys().next().value;
        if (oldest)
            routeCache.delete(oldest);
    }
}
export function planRoutes(g, t, from, to, opts) {
    const t0 = performance.now();
    const profile = opts.profile;
    const lang = opts.lang ?? 'vi';
    // Snap to the connected road network of this vehicle; a nearer road cut off from it would give "no route".
    const net = mainNetwork(g, profile);
    const onNet = (seg) => net[seg] === 1;
    const s1 = snap(g, from.lat, from.lng, profile, 1500, onNet) ?? snap(g, from.lat, from.lng, profile, 1500);
    if (!s1)
        throw new RouteError('NO_ROAD_NEAR_START', MSG.noRoadStart);
    const s2 = snap(g, to.lat, to.lng, profile, 1500, onNet) ?? snap(g, to.lat, to.lng, profile, 1500);
    if (!s2)
        throw new RouteError('NO_ROAD_NEAR_END', MSG.noRoadEnd);
    const live = opts.avoidHazards !== false;
    const baseCtx = { g, t, profile, live };
    const freeCtx = { g, t, profile, live: false };
    const wanted = Math.max(1, Math.min(5, opts.alternatives ?? 4));
    const best = search(g, baseCtx, s1, s2);
    if (!best)
        throw new RouteError('NO_ROUTE', MSG.noRoute);
    const found = [{ p: best, kind: 'fastest' }];
    const bestEval = evaluate(g, baseCtx, best, s1, s2);
    const distinct = (alt, maxOverlap) => {
        const altSegs = pathSegs(alt, s1, s2);
        return !found.some((f) => overlap(g, pathSegs(f.p, s1, s2), altSegs) > maxOverlap);
    };
    const acceptable = (alt, slack) => evaluate(g, baseCtx, alt, s1, s2).duration <= bestEval.duration * slack + 180;
    // Purpose-built options first (each must really differ from what we have), then penalty-method alternatives.
    if (!best.direct) {
        for (const mode of ['least_traffic', 'main_roads', 'shortest']) {
            if (found.length >= wanted)
                break;
            const alt = search(g, { ...baseCtx, mode }, s1, s2);
            if (alt && !alt.direct && distinct(alt, 0.85) && acceptable(alt, mode === 'shortest' ? 1.5 : 1.45))
                found.push({ p: alt, kind: mode });
        }
    }
    const extra = new Map();
    for (let attempt = 0; attempt < wanted * 2 && found.length < wanted && !best.direct; attempt++) {
        for (const f of found)
            for (const s of f.p.segs)
                extra.set(s, (extra.get(s) ?? 1) * 1.45);
        const alt = search(g, { ...baseCtx, extra }, s1, s2);
        if (!alt || alt.direct)
            break;
        if (!distinct(alt, 0.72) || !acceptable(alt, 1.6))
            continue;
        found.push({ p: alt, kind: 'alternative' });
    }
    const routes = found.map(({ p, kind }) => {
        const ev = evaluate(g, baseCtx, p, s1, s2);
        const free = evaluate(g, freeCtx, p, s1, s2);
        const legs = buildLegs(g, baseCtx, p, s1, s2);
        const geometry = [[s1.lat, s1.lng]];
        for (const l of legs)
            for (const c of l.coords) {
                const lastPt = geometry[geometry.length - 1];
                if (lastPt[0] !== c[0] || lastPt[1] !== c[1])
                    geometry.push(c);
            }
        const segs = pathSegs(p, s1, s2);
        const segKeys = segs.map((s) => g.segKey[s]);
        const keySet = new Set(segKeys);
        let othersOnRoute = 0;
        for (const sess of t.sessions.values()) {
            let hit = 0;
            for (const k of sess.segKeys)
                if (keySet.has(k))
                    hit++;
            if (hit >= Math.max(2, segKeys.length * 0.3))
                othersOnRoute++;
        }
        let weighted = 0;
        let total = 0;
        let peak = 0;
        let passesClosure = false;
        const hazardIds = new Set();
        for (const s of segs) {
            const users = t.crowd[s] || 0;
            weighted += users * g.segLen[s];
            total += g.segLen[s];
            if (users > peak)
                peak = users;
            if ((t.penalty[s] || 1) >= 1000)
                passesClosure = true;
            for (const id of t.hazards.get(s) ?? [])
                hazardIds.add(id);
        }
        // Traffic colours along the route, merged into runs of the same level.
        const traffic = [];
        const now = Date.now();
        for (const sg of segs) {
            const { level, live: isLive } = t.levelOf(g, sg, now);
            const pts = segPoints(g, sg);
            const last = traffic[traffic.length - 1];
            const tail = last?.p[last.p.length - 1];
            const same = (x, y) => !!x && !!y && x[0] === y[0] && x[1] === y[1];
            // Segments are stored A->B; the route may drive them B->A, so orient each one to continue the run.
            const oriented = tail && same(tail, pts[pts.length - 1]) ? [...pts].reverse() : pts;
            if (last && last.l === level && last.live === isLive && same(tail, oriented[0]))
                last.p.push(...oriented.slice(1));
            else
                traffic.push({ p: [...oriented], l: level, live: isLive });
        }
        for (const run of traffic)
            run.p = run.p.map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5]);
        const id = crypto.randomBytes(9).toString('base64url');
        remember(id, segKeys, g.version);
        return {
            id,
            distance: Math.round(ev.distance),
            duration: Math.round(ev.duration),
            durationFreeFlow: Math.round(free.duration),
            geometry,
            steps: buildSteps(legs, lang),
            hazardReportIds: [...hazardIds],
            crowd: { othersOnRoute, loadIndex: Math.round((weighted / Math.max(1, total)) * 100) / 100, peakUsers: peak },
            passesClosure,
            label: '',
            kind,
            traffic,
        };
    });
    // Sort by live duration; closures always last.
    routes.sort((a, b) => Number(a.passesClosure) - Number(b.passesClosure) || a.duration - b.duration);
    const fastest = routes[0].duration;
    const KIND_LABEL = {
        fastest: ['Nhanh nhất', 'Fastest'],
        least_traffic: ['Ít kẹt xe nhất', 'Least traffic'],
        main_roads: ['Đường lớn, dễ đi', 'Main roads'],
        shortest: ['Ngắn nhất', 'Shortest'],
        alternative: ['Tuyến khác', 'Alternative'],
    };
    const shortestDist = Math.min(...routes.map((r) => r.distance));
    routes.forEach((r, i) => {
        const via = r.steps.filter((s) => s.name).sort((a, b) => b.distance - a.distance)[0]?.name;
        const viaTxt = via ? tr(lang, ' · qua ', ' · via ') + via : '';
        // After sorting, the quickest option is first whatever search produced it.
        if (i === 0)
            r.kind = 'fastest';
        else if (r.kind === 'fastest')
            r.kind = 'alternative';
        if (r.kind !== 'shortest' && r.distance === shortestDist && i > 0)
            r.kind = 'shortest';
        r.label = tr(lang, ...KIND_LABEL[r.kind]) + viaTxt;
    });
    // Load-balancing recommendation: softmax over routes within 15% of the fastest.
    const shares = routes.map((r) => {
        if (opts.balanceCrowd === false || r.passesClosure || r.duration > fastest * 1.15 + 60)
            return 0;
        const crowdPenalty = 1 + r.crowd.othersOnRoute * 0.02;
        return Math.exp(-((r.duration * crowdPenalty - fastest) / Math.max(30, fastest * 0.05)));
    });
    const sum = shares.reduce((a, b) => a + b, 0) || 1;
    const norm = shares.map((s) => Math.round((s / sum) * 1000) / 1000);
    let recommendedIndex = 0;
    if (opts.balanceCrowd !== false) {
        let r = (opts.random ?? Math.random)();
        for (let i = 0; i < norm.length; i++) {
            r -= norm[i];
            if (r <= 0 && norm[i] > 0) {
                recommendedIndex = i;
                break;
            }
        }
    }
    return {
        routes,
        recommendedIndex,
        shares: norm,
        computeMs: Math.round((performance.now() - t0) * 10) / 10,
        snapped: { from: { lat: s1.lat, lng: s1.lng }, to: { lat: s2.lat, lng: s2.lng } },
        graphVersion: g.version,
    };
}
export function bboxForTrip(from, to, maxKm) {
    const d = haversine(from.lat, from.lng, to.lat, to.lng);
    if (d > maxKm * 1000)
        throw new RouteError('TOO_FAR', { vi: `Khoảng cách vượt quá ${maxKm} km`, en: `Trips longer than ${maxKm} km are not supported` });
    const pad = Math.min(0.08, 0.015 + (d / 111_000) * 0.25);
    return {
        s: Math.min(from.lat, to.lat) - pad,
        n: Math.max(from.lat, to.lat) + pad,
        w: Math.min(from.lng, to.lng) - pad,
        e: Math.max(from.lng, to.lng) + pad,
    };
}
//# sourceMappingURL=router.js.map