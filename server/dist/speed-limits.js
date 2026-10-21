import { haversine } from './geo.js';
import { GRID_DEG } from './routing/graph.js';
const MERGE_M = 300;
const CARRIAGEWAY_M = 120;
const OVERLAP_M = 40;
export function speedSignsIn(g, b, max = 250) {
    // segments of the box with a limit, grouped by OSM way
    const byWay = new Map();
    const y0 = Math.floor(b.s / GRID_DEG), y1 = Math.floor(b.n / GRID_DEG);
    const x0 = Math.floor(b.w / GRID_DEG), x1 = Math.floor(b.e / GRID_DEG);
    const gridKey = (y, x) => (y + 20000) * 80000 + (x + 40000);
    const seen = new Set();
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            for (const seg of g.grid.get(gridKey(y, x)) ?? []) {
                if (seen.has(seg) || !(g.segMaxspeed[seg] > 0))
                    continue;
                seen.add(seg);
                const way = g.segKey[seg].split(':')[0];
                const list = byWay.get(way);
                if (list)
                    list.push(seg);
                else
                    byWay.set(way, [seg]);
            }
        }
    }
    const out = [];
    // longest stretches first: they are the ones worth a sign when the box is busy
    const ways = [...byWay].map(([way, segs]) => ({ way, segs, len: segs.reduce((n, s) => n + g.segLen[s], 0) })).sort((a, c) => c.len - a.len);
    for (const { way, segs } of ways) {
        const mid = segs[Math.floor(segs.length / 2)];
        const o = g.segGeomOff[mid];
        const lat = (g.geom[o * 2] + g.geom[o * 2 + 2]) / 2;
        const lng = (g.geom[o * 2 + 1] + g.geom[o * 2 + 3]) / 2;
        if (lat < b.s || lat > b.n || lng < b.w || lng > b.e)
            continue;
        const limit = g.segMaxspeed[mid];
        const road = g.names[g.segName[mid]] || null;
        // same road and limit nearby, the other carriageway of a divided road (same limit, ~20–60 m apart, often named
        // differently in OSM), or any sign so close the two would overlap on screen
        if (out.some((x) => {
            const d = haversine(x.lat, x.lng, lat, lng);
            return d < OVERLAP_M || (x.limit === limit && (d < CARRIAGEWAY_M || (x.road === road && d < MERGE_M)));
        }))
            continue;
        out.push({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, limit, road, way });
        if (out.length >= max)
            break;
    }
    return out;
}
//# sourceMappingURL=speed-limits.js.map