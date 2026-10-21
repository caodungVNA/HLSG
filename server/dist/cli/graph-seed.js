/**
 * Builds the bundled road-graph seed (gzip tiles in the same WayRec format as the Overpass cache) from an OSM
 * extract, so a fresh server can route instantly without waiting on public Overpass servers.
 *
 *   npm run graph:seed -- --bbox                 print the service-area bbox as w,s,e,n (for `osmium extract -b`)
 *   npm run graph:seed -- <ways.opl> <outDir>    convert osmium OPL output into tile_<y>_<x>_<deg>.json.gz files
 *
 * CI pipeline (Geofabrik extract, refreshed daily upstream):
 *   osmium extract -b "$(npm run -s graph:seed -- --bbox)" -s complete_ways vietnam-latest.osm.pbf -o hcm.pbf
 *   osmium tags-filter hcm.pbf w/highway -o hw.pbf
 *   osmium add-locations-to-ways hw.pbf -f opl,add_metadata=false -o hw.opl
 *   npm run graph:seed -- hw.opl graph-seed
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { config } from '../config.js';
import { boxTouchesRegion, inRegion, REGION } from '../region.js';
import { accessFromTags, HW_INDEX, MAJOR_MAX_HW, onewayFromTags, parseMaxspeed } from '../routing/graph.js';
import { tileKey } from '../routing/store.js';
/** OPL escapes every character outside a small safe set as %<hex codepoint>%. */
export function unescapeOpl(s) {
    return s.replace(/%([0-9a-fA-F]+)%/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}
/** Parses one OPL way line ("w<id> T<k=v,...> N<n<id>x<lon>y<lat>,...>") into a WayRec, or null if not routable. */
export function parseOplWay(line) {
    if (!line.startsWith('w'))
        return null;
    let id = 0;
    let tagsRaw = '';
    let nodesRaw = '';
    for (const field of line.split(' ')) {
        const k = field[0];
        if (k === 'w')
            id = Number(field.slice(1));
        else if (k === 'T')
            tagsRaw = field.slice(1);
        else if (k === 'N')
            nodesRaw = field.slice(1);
    }
    if (!id || !tagsRaw || !nodesRaw)
        return null;
    const tags = {};
    for (const kv of tagsRaw.split(',')) {
        const eq = kv.indexOf('=');
        if (eq > 0)
            tags[unescapeOpl(kv.slice(0, eq))] = unescapeOpl(kv.slice(eq + 1));
    }
    const hw = tags.highway;
    const hwIdx = HW_INDEX.get(hw);
    if (hwIdx === undefined || tags.area === 'yes')
        return null;
    const nodes = [];
    const coords = [];
    for (const ref of nodesRaw.split(',')) {
        const m = /^n(\d+)x(-?[\d.]+)y(-?[\d.]+)$/.exec(ref);
        if (!m)
            continue; // node without a location (outside the extract)
        nodes.push(Number(m[1]));
        coords.push(Number(m[3]), Number(m[2])); // lat, lng
    }
    if (nodes.length < 2)
        return null;
    return {
        id,
        nodes,
        coords,
        hw: hwIdx,
        oneway: onewayFromTags(tags, hw),
        maxspeed: parseMaxspeed(tags.maxspeed),
        name: tags.name ?? tags['name:vi'] ?? tags.ref ?? '',
        access: accessFromTags(hw, tags),
    };
}
/** Every tile a way touches gets the whole way (same as an Overpass bbox query with `out geom`). */
export function tilesOfWay(w, deg = config.graphTileDeg) {
    const keys = new Set();
    for (let i = 0; i < w.coords.length; i += 2)
        keys.add(tileKey(Math.floor(w.coords[i] / deg), Math.floor(w.coords[i + 1] / deg)));
    return keys;
}
async function build(input, outDir) {
    const deg = config.graphTileDeg;
    const tiles = new Map();
    const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
    let ways = 0;
    // Street names for search: one point per name per ~2 km cell, inside the city.
    const streets = new Map();
    for await (const line of rl) {
        const w = parseOplWay(line);
        if (!w)
            continue;
        ways++;
        if (w.name && w.hw <= HW_INDEX.get('living_street')) {
            const mid = Math.floor(w.coords.length / 4) * 2;
            const lat = w.coords[mid];
            const lng = w.coords[mid + 1];
            const key = `${w.name.toLowerCase()}|${Math.floor(lat / 0.02)}|${Math.floor(lng / 0.02)}`;
            if (!streets.has(key) && inRegion(lat, lng))
                streets.set(key, [w.name, '', 'street', Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, 'Đường']);
        }
        for (const k of tilesOfWay(w, deg)) {
            let list = tiles.get(k);
            if (!list)
                tiles.set(k, (list = []));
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
        if (box.n < cover.s || box.s > cover.n || box.e < cover.w || box.w > cover.e)
            continue;
        // Inside the city: every street. Around it (routes that briefly leave the city): main roads only, keeps the seed small.
        let out = list;
        if (!boxTouchesRegion(box)) {
            out = list.filter((w) => w.hw <= MAJOR_MAX_HW);
            majorOnly++;
            if (!out.length)
                continue;
        }
        const gz = zlib.gzipSync(JSON.stringify(out), { level: 9 });
        fs.writeFileSync(path.join(outDir, `tile_${k}_${deg}.json.gz`), gz);
        bytes += gz.length;
    }
    fs.writeFileSync(path.join(outDir, 'streets.json.gz'), zlib.gzipSync(JSON.stringify([...streets.values()]), { level: 9 }));
    console.log(`[graph-seed] ${streets.size} street name points for search`);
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
}
else if (args.length === 2) {
    build(args[0], args[1]).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
else if (args.length) {
    console.error('usage: graph-seed --bbox | graph-seed <ways.opl> <outDir>');
    process.exit(2);
}
//# sourceMappingURL=graph-seed.js.map