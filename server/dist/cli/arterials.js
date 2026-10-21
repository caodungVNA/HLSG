/**
 * Builds graph-seed/arterials.json.gz: the main roads (motorway … secondary) of the whole service area, simplified,
 * so city-wide traffic colours can be drawn without loading the full routing graph (the server keeps only a few
 * dozen road tiles in memory).
 *
 *   npm run build:arterials -- [graphSeedDir]
 *
 * Row: [wayId, hwClass, lat0, lng0, lat1, lng1, …] (5 decimals).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { inRegion } from '../region.js';
const dir = path.resolve(process.argv[2] ?? path.join(process.cwd(), 'graph-seed'));
const MAX_CLASS = 7; // secondary_link
const TOLERANCE_M = 12;
/** Douglas–Peucker on a flat lat,lng array, tolerance in metres. */
export function simplify(coords, tol = TOLERANCE_M) {
    const n = coords.length / 2;
    if (n <= 2)
        return coords;
    const k = 111_320;
    const cos = Math.cos((coords[0] * Math.PI) / 180);
    const keep = new Uint8Array(n);
    keep[0] = keep[n - 1] = 1;
    const stack = [[0, n - 1]];
    while (stack.length) {
        const [a, b] = stack.pop();
        const ax = coords[a * 2 + 1] * k * cos, ay = coords[a * 2] * k;
        const bx = coords[b * 2 + 1] * k * cos, by = coords[b * 2] * k;
        const dx = bx - ax, dy = by - ay;
        const len2 = dx * dx + dy * dy || 1e-9;
        let worst = -1, worstD = 0;
        for (let i = a + 1; i < b; i++) {
            const px = coords[i * 2 + 1] * k * cos, py = coords[i * 2] * k;
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
            const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
            if (d > worstD)
                (worstD = d), (worst = i);
        }
        if (worst > 0 && worstD > tol) {
            keep[worst] = 1;
            stack.push([a, worst], [worst, b]);
        }
    }
    const out = [];
    for (let i = 0; i < n; i++)
        if (keep[i])
            out.push(coords[i * 2], coords[i * 2 + 1]);
    return out;
}
function main() {
    const files = fs.readdirSync(dir).filter((f) => /^tile_.*\.json\.gz$/.test(f));
    const seen = new Set();
    const rows = [];
    let points = 0;
    for (const f of files) {
        const ways = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8'));
        for (const w of ways) {
            if (w.hw > MAX_CLASS || seen.has(w.id) || w.coords.length < 4)
                continue;
            // keep the way if any part of it is inside the city
            let inside = false;
            for (let i = 0; i < w.coords.length && !inside; i += 2)
                inside = inRegion(w.coords[i], w.coords[i + 1]);
            if (!inside)
                continue;
            seen.add(w.id);
            const c = simplify(w.coords).map((x) => Math.round(x * 1e5) / 1e5);
            points += c.length / 2;
            rows.push([w.id, w.hw, ...c]);
        }
    }
    const out = path.join(dir, 'arterials.json.gz');
    fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(rows), { level: 9 }));
    console.log(`[arterials] ${rows.length} main-road ways, ${points} points from ${files.length} tiles -> ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
}
if (process.argv[1] && path.basename(process.argv[1]).startsWith('arterials'))
    main();
//# sourceMappingURL=arterials.js.map