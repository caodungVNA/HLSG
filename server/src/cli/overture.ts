/**
 * Builds graph-seed/overture.json.gz: named places of the service area from Overture Maps (open data, CDLA-Permissive-2.0
 * / ODbL: shops, apartment blocks, offices, clinics… that OpenStreetMap often lacks), in the same row format as
 * places.json.gz. Places already in OpenStreetMap (same name a few dozen metres away) are left out.
 *
 *   overturemaps download --bbox=106.35,10.3,107.2,11.2 -f geojsonseq --type=place -o overture.geojsonseq
 *   npm run build:overture -- overture.geojsonseq graph-seed
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { inRegion } from '../region.js';
import { normalize } from '../search.js';

const [input, outDir = 'graph-seed', minConf = '0.65'] = process.argv.slice(2);

/** Listings, ads and phone numbers posing as place names ("Cho thuê căn hộ … Hotline 09…"). */
const JUNK = /(cho thu[eê]|mua b[aá]n|b[aá]n (c[aă]n|nh[aà]|đ[aấ]t)|hotline|li[eê]n h[eệ]|zalo|\d{4}[ .]?\d{3}[ .]?\d{3}|sđt|sdt|www\.|https?:)/i;
/** Categories that are mostly listings or not places people go to. */
const SKIP = new Set(['real_estate_service', 'real_estate_agent', 'real_estate', 'professional_service', 'b2b_service', 'online_shop']);
if (!input) {
  console.error('usage: build:overture <places.geojsonseq> [graph-seed] [min confidence]');
  process.exit(1);
}

type Row = [string, string, string, number, number, string];

/** Overture categories -> our place kinds (ranked like OSM ones); anything else is a plain "place". */
const KINDS: Record<string, string> = {
  college_university: 'college',
  hospital: 'hospital',
  elementary_school: 'school',
  middle_school: 'school',
  high_school: 'school',
  shopping_mall: 'mall',
  park: 'park',
  train_station: 'station',
  farmers_market: 'marketplace',
  market: 'marketplace',
  government_office: 'townhall',
};

async function main() {
  const t0 = Date.now();
  // OSM names around each 0.001° cell, to skip duplicates
  const osm = new Set<string>();
  const cell = (lat: number, lng: number) => `${Math.round(lat * 1000)}:${Math.round(lng * 1000)}`;
  try {
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(outDir, 'places.json.gz'))).toString('utf8')) as Row[];
    for (const [name, , , lat, lng] of rows) {
      const n = normalize(name);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) osm.add(`${n}|${cell(lat + dy * 0.001, lng + dx * 0.001)}`);
    }
  } catch {
    console.warn('[overture] no places.json.gz yet: nothing to de-duplicate against');
  }
  const out: Row[] = [];
  const seen = new Set<string>();
  let total = 0;
  const rl = readline.createInterface({ input: fs.createReadStream(input) });
  for await (const line of rl) {
    if (!line.trim()) continue;
    total++;
    const f = JSON.parse(line.replace(/^\x1e/, '')) as {
      geometry?: { type?: string; coordinates?: number[] };
      properties?: {
        confidence?: number;
        names?: { primary?: string | null };
        basic_category?: string | null;
        addresses?: { freeform?: string | null; locality?: string | null }[] | null;
        operating_status?: string | null;
      };
    };
    const p = f.properties ?? {};
    const name = p.names?.primary?.trim();
    if (!name || name.length < 2 || name.length > 80 || (p.confidence ?? 0) < Number(minConf)) continue;
    if (!p.basic_category || SKIP.has(p.basic_category) || JUNK.test(name)) continue;
    if (p.operating_status && p.operating_status !== 'open') continue;
    if (f.geometry?.type !== 'Point' || !f.geometry.coordinates) continue;
    const [lng, lat] = f.geometry.coordinates;
    if (!inRegion(lat, lng)) continue;
    const n = normalize(name);
    if (!n || osm.has(`${n}|${cell(lat, lng)}`)) continue;
    const key = `${n}|${cell(lat, lng)}`;
    if (seen.has(key)) continue; // the same place listed twice
    seen.add(key);
    const a = p.addresses?.[0];
    const address = [a?.freeform, a?.locality].filter(Boolean).join(', ').slice(0, 160);
    out.push([name, '', KINDS[p.basic_category ?? ''] ?? 'place', Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, address]);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, 'overture.json.gz');
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
  console.log(`[overture] ${out.length} of ${total} places kept -> ${file} (${Math.round(fs.statSync(file).size / 1024)} KB, ${Math.round((Date.now() - t0) / 1000)} s)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
