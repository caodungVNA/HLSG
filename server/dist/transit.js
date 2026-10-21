import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';
let data = null;
function load() {
    if (data)
        return data;
    try {
        const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(config.graphSeedDir, 'transit.json.gz'))).toString('utf8'));
        const box = new Map();
        for (const l of d.lines) {
            let s = 90, n = -90, w = 180, e = -180;
            for (const seg of l.segs)
                for (const [la, lo] of seg)
                    (s = Math.min(s, la)), (n = Math.max(n, la)), (w = Math.min(w, lo)), (e = Math.max(e, lo));
            box.set(l.id, { s, w, n, e });
        }
        data = { ...d, box };
        console.log(`[transit] ${d.lines.length} lines, ${d.stops.length} stations`);
    }
    catch {
        data = { builtAt: 0, bbox: { s: 0, w: 0, n: 0, e: 0 }, lines: [], stops: [], box: new Map() };
    }
    return data;
}
/** Lines of the given modes crossing the box, and the stations in it. */
export function transitIn(bbox, modes) {
    const d = load();
    const hit = (b) => !bbox || !(b.n < bbox.s || b.s > bbox.n || b.e < bbox.w || b.w > bbox.e);
    return {
        lines: d.lines.filter((l) => modes.includes(l.mode) && hit(d.box.get(l.id))),
        // bus stops (thousands) only for a box: see transitStopsIn
        stops: d.stops.filter((s) => s.mode !== 'bus' && modes.includes(s.mode) && (!bbox || (s.lat >= bbox.s && s.lat <= bbox.n && s.lng >= bbox.w && s.lng <= bbox.e))),
    };
}
/** Bus stops (and stations) in a box, at most [max]. */
export function transitStopsIn(bbox, max = 600) {
    return load()
        .stops.filter((s) => s.lat >= bbox.s && s.lat <= bbox.n && s.lng >= bbox.w && s.lng <= bbox.e)
        .slice(0, max);
}
/** One line by id (the popup of a tapped bus route). */
export function transitLine(id) {
    return load().lines.find((l) => l.id === id) ?? null;
}
export function transitLoaded() {
    return load().lines.length;
}
//# sourceMappingURL=transit.js.map