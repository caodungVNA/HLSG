import { z } from 'zod';
import { aiProvider, config } from './config.js';
import { cameraFrame } from './camera-live.js';
import { cameraById, cameraStatus, camerasWithSnapshots, setCameraStatus } from './cameras.js';
import { compatJson } from './moderation/ai-compat.js';
import { baseSpeedKmh, snap } from './routing/graph.js';
import { graphStore } from './routing/store.js';
import { traffic } from './routing/traffic.js';
/**
 * Camera AI: reads the latest frame of each live traffic camera, judges how congested the road under it is, and
 * feeds that into the live traffic model — on the camera's own road segment and, fading with distance, on the
 * segments it leads to (the jam a camera sees spreads back up the roads that feed it). The camera's card then lists
 * those roads with their state now, so a camera answers "is the road there OK, and the roads around it?".
 *
 * Budget: CAMERA_AI_DAILY frames per day, each camera at most every CAMERA_AI_EVERY_MIN minutes.
 */
const SPREAD_M = 500;
/** current / free-flow speed the AI's level stands for */
const RATIO = [0.95, 0.6, 0.35, 0.12];
const LEVEL_NAMES = ['free', 'slow', 'heavy', 'standstill'];
const SYSTEM = `You read one still frame from a road traffic camera in Ho Chi Minh City (Vietnam; mostly motorbikes).
Judge the traffic on the road in view right now:
- free: vehicles move freely, gaps between them
- slow: dense but moving
- heavy: packed, crawling, queues
- standstill: vehicles stopped bumper to bumper (not just waiting at a red light)
Count the vehicles you can see (rough number). If the image is dark, blurred, frozen, a placeholder / "no signal" picture, or shows no road,
set usable=false. Be conservative: confidence below 0.6 when unsure. reason: one short sentence in Vietnamese.`;
const SCHEMA = {
    type: 'object',
    properties: {
        usable: { type: 'boolean' },
        level: { type: 'string', enum: [...LEVEL_NAMES] },
        vehicles: { type: 'integer' },
        confidence: { type: 'number' },
        reason: { type: 'string' },
    },
    required: ['usable', 'level', 'vehicles', 'confidence', 'reason'],
    additionalProperties: false,
};
const Reading = z.object({
    usable: z.boolean(),
    level: z.enum(LEVEL_NAMES),
    vehicles: z.number().int().min(0).max(5000).nullable().catch(null),
    confidence: z.number().min(0).max(1),
    reason: z.string().catch(''),
});
export const cameraAiStats = { day: '', used: 0, ok: 0, unusable: 0, failed: 0, lastError: null, lastAt: 0 };
const lastRead = new Map();
/** what the camera reading put on the road graph, re-applied every minute while it is fresh */
const applied = new Map();
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
export function cameraAiEnabled() {
    return aiProvider() === 'compat' && config.cameraAiDaily > 0;
}
/** Segments reachable from `seg` within SPREAD_M metres along the road network, with their distance. */
function around(g, seg) {
    const dist = new Map([[seg, 0]]);
    const nodeDist = new Map();
    const half = g.segLen[seg] / 2;
    const queue = [
        [g.segA[seg], half],
        [g.segB[seg], half],
    ];
    while (queue.length) {
        queue.sort((a, b) => a[1] - b[1]);
        const [node, d] = queue.shift();
        if ((nodeDist.get(node) ?? Infinity) <= d)
            continue;
        nodeDist.set(node, d);
        for (let i = g.adjStart[node]; i < g.adjStart[node + 1]; i++) {
            const s = g.adjSeg[i];
            if (!dist.has(s) || dist.get(s) > d)
                dist.set(s, d);
            const other = g.segA[s] === node ? g.segB[s] : g.segA[s];
            const nd = d + g.segLen[s];
            if (nd <= SPREAD_M && (nodeDist.get(other) ?? Infinity) > nd)
                queue.push([other, nd]);
        }
        if (dist.size > 400)
            break;
    }
    return dist;
}
/** Puts one camera reading on the road graph and returns the roads it touches with their state now. */
export function applyReading(g, cam, level) {
    const sn = snap(g, cam.lat, cam.lng, null, 60);
    if (!sn)
        return [];
    const r0 = RATIO[level];
    const inj = [];
    const near = around(g, sn.seg);
    for (const [seg, d] of near) {
        const free = baseSpeedKmh(g, seg, 'motorbike') || baseSpeedKmh(g, seg, 'car');
        if (!free)
            continue;
        // full effect on the camera's road, fading to nothing at SPREAD_M
        const ratio = 1 - (1 - r0) * Math.max(0, 1 - d / SPREAD_M);
        if (seg !== sn.seg && ratio > 0.85)
            continue;
        inj.push({ key: g.segKey[seg], current: free * ratio, free });
    }
    for (const x of inj)
        traffic.injectExternal(x.key, x.current, x.free);
    applied.set(cam.id, { at: Date.now(), inj });
    const roads = new Map();
    for (const [seg, d] of [...near].sort((a, b) => a[1] - b[1])) {
        const name = g.names[g.segName[seg]];
        if (!name || roads.has(name))
            continue;
        roads.set(name, { name, level: traffic.levelOf(g, seg).level, m: Math.round(d) });
        if (roads.size >= 8)
            break;
    }
    return [...roads.values()];
}
/** Reads one camera now (moderators can trigger it; the scheduler uses it too). */
export async function analyzeCamera(id) {
    const cam = cameraById(id);
    if (!cam || !cameraAiEnabled())
        return null;
    if (cameraAiStats.day !== today())
        Object.assign(cameraAiStats, { day: today(), used: 0 });
    if (cameraAiStats.used >= config.cameraAiDaily)
        throw new Error('camera AI daily budget used up');
    const frame = await cameraFrame(id);
    if (!frame)
        return null;
    cameraAiStats.used++;
    lastRead.set(id, Date.now());
    try {
        const r = await compatJson({
            model: config.aiModel,
            system: SYSTEM,
            schema: SCHEMA,
            images: [{ mime: frame.mime, data: frame.data }],
            text: `Camera: ${cam.name ?? cam.kind}. Frame taken ${new Date(frame.at).toISOString()}.`,
        });
        const v = Reading.parse(JSON.parse(r.text));
        if (!v.usable || v.confidence < 0.6) {
            cameraAiStats.unusable++;
            return null;
        }
        const level = LEVEL_NAMES.indexOf(v.level);
        const d = 0.006;
        const g = await graphStore.ensure({ s: cam.lat - d, n: cam.lat + d, w: cam.lng - d, e: cam.lng + d }).catch(() => graphStore.graph);
        if (g && traffic.graph !== g)
            traffic.attach(g);
        const roads = g ? applyReading(g, cam, level) : [];
        const st = { level, vehicles: v.vehicles, confidence: Math.round(v.confidence * 100) / 100, reason: v.reason.slice(0, 200), at: frame.at, roads };
        setCameraStatus(id, st);
        cameraAiStats.ok++;
        cameraAiStats.lastAt = Date.now();
        return st;
    }
    catch (err) {
        cameraAiStats.failed++;
        cameraAiStats.lastError = err.message.slice(0, 200);
        throw err;
    }
}
let busy = false;
/** Every minute: keep fresh readings on the graph, and read the cameras that are due (a few per minute). */
export function startCameraAi() {
    setInterval(async () => {
        const now = Date.now();
        for (const [id, a] of applied) {
            if (now - a.at > 15 * 60_000 || !cameraStatus(id))
                applied.delete(id);
            else
                for (const x of a.inj)
                    traffic.injectExternal(x.key, x.current, x.free);
        }
        if (busy || !cameraAiEnabled())
            return;
        busy = true;
        try {
            const every = Math.max(2, config.cameraAiEveryMin) * 60_000;
            const due = camerasWithSnapshots()
                .filter((c) => now - (lastRead.get(c.id) ?? 0) >= every)
                .sort((a, b) => (lastRead.get(a.id) ?? 0) - (lastRead.get(b.id) ?? 0))
                .slice(0, 3);
            for (const c of due) {
                lastRead.set(c.id, now);
                await analyzeCamera(c.id).catch((err) => console.warn('[camera-ai]', c.id, err.message));
            }
        }
        finally {
            busy = false;
        }
    }, 60_000).unref();
}
//# sourceMappingURL=camera-ai.js.map