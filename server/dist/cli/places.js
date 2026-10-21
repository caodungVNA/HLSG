/**
 * Builds the offline place index (places.json.gz) from `osmium export -f geojsonseq` output of points of interest.
 *   npm run places -- <poi.geojsonseq> <outDir>
 * Each row: [name, alternative names joined by "|", kind, lat, lng, short address]. Only places inside the city.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { inRegion } from '../region.js';
const KIND_KEYS = ['amenity', 'tourism', 'leisure', 'shop', 'office', 'public_transport', 'railway', 'aeroway', 'historic', 'building', 'place'];
const KIND_VI = {
    university: 'Trường đại học', college: 'Trường cao đẳng', school: 'Trường học', hospital: 'Bệnh viện', clinic: 'Phòng khám',
    marketplace: 'Chợ', mall: 'Trung tâm thương mại', supermarket: 'Siêu thị', park: 'Công viên', stadium: 'Sân vận động',
    townhall: 'UBND', place_of_worship: 'Nơi thờ tự', museum: 'Bảo tàng', attraction: 'Điểm tham quan', station: 'Nhà ga',
    aerodrome: 'Sân bay', bus_station: 'Bến xe', police: 'Công an', fuel: 'Cây xăng', bank: 'Ngân hàng', hotel: 'Khách sạn',
    restaurant: 'Nhà hàng', cafe: 'Quán cà phê', pharmacy: 'Nhà thuốc', post_office: 'Bưu điện', library: 'Thư viện',
    suburb: 'Phường / khu vực', quarter: 'Khu phố', neighbourhood: 'Khu phố', village: 'Làng', town: 'Thị trấn', city: 'Thành phố',
};
function centre(geom) {
    let s = 90, n = -90, w = 180, e = -180;
    const walk = (c) => {
        if (Array.isArray(c) && typeof c[0] === 'number') {
            const [lng, lat] = c;
            s = Math.min(s, lat);
            n = Math.max(n, lat);
            w = Math.min(w, lng);
            e = Math.max(e, lng);
        }
        else if (Array.isArray(c))
            c.forEach(walk);
    };
    walk(geom.coordinates);
    return s <= n ? [(s + n) / 2, (w + e) / 2] : null;
}
async function build(input, outDir) {
    const rows = [];
    const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
    for await (const raw of rl) {
        const line = raw.replace(/^\x1e/, '').trim();
        if (!line)
            continue;
        let f;
        try {
            f = JSON.parse(line);
        }
        catch {
            continue;
        }
        const p = f.properties ?? {};
        const name = p['name:vi'] || p.name;
        if (!name || !f.geometry)
            continue;
        const c = centre(f.geometry);
        if (!c || !inRegion(c[0], c[1]))
            continue;
        const kindKey = KIND_KEYS.find((k) => p[k]);
        const kind = kindKey ? (kindKey === 'building' && p.building === 'yes' ? 'building' : p[kindKey]) : 'place';
        const alt = [p.name, p['name:en'], p.short_name, p['short_name:vi'], p['short_name:en'], p.alt_name, p.official_name, p['official_name:vi'], p.old_name, p.int_name]
            .flatMap((v) => (v ? v.split(';') : []))
            .map((v) => v.trim())
            .filter((v) => v && v !== name);
        // no district: Ho Chi Minh City has none since 2025 (the new ward is added when results are shown)
        const addr = [p['addr:housenumber'], p['addr:street']].filter(Boolean).join(' ');
        rows.push([name, [...new Set(alt)].join('|'), kind, Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5, addr || KIND_VI[kind] || '']);
    }
    fs.mkdirSync(outDir, { recursive: true });
    const gz = zlib.gzipSync(JSON.stringify(rows), { level: 9 });
    fs.writeFileSync(path.join(outDir, 'places.json.gz'), gz);
    console.log(`[places] ${rows.length} places -> ${(gz.length / 1024 / 1024).toFixed(1)} MB gzip`);
}
const [input, outDir] = process.argv.slice(2);
if (input && outDir) {
    build(input, outDir).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
//# sourceMappingURL=places.js.map