/**
 * Builds graph-seed/cameras.json.gz from OpenStreetMap traffic cameras.
 *
 *   osmium tags-filter vietnam.osm.pbf n/highway=speed_camera n/man_made=surveillance n/enforcement -o cams.osm.pbf
 *   osmium export cams.osm.pbf -f geojsonseq -o cams.geojsonseq
 *   npm run build:cameras -- cams.geojsonseq graph-seed
 *
 * Also accepts a JSON array of { id, lat, lng, tags } nodes.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { cameraKind, type Camera } from '../cameras.js';
import { inRegion } from '../region.js';

const [input, outDir = 'graph-seed'] = process.argv.slice(2);
if (!input) {
  console.error('usage: build:cameras <cams.geojsonseq | nodes.json> [graph-seed]');
  process.exit(1);
}
const text = fs.readFileSync(input, 'utf8');
const nodes: { id: string; lat: number; lng: number; tags: Record<string, string> }[] = [];
if (text.trimStart().startsWith('[')) {
  for (const n of JSON.parse(text) as { id: number | string; lat: number; lng: number; tags: Record<string, string> }[]) nodes.push({ ...n, id: String(n.id) });
} else {
  for (const line of text.split(/\r?\n/)) {
    const l = line.replace(/^\x1e/, '').trim();
    if (!l) continue;
    const f = JSON.parse(l) as { id?: string; geometry?: { type: string; coordinates: number[] }; properties?: Record<string, string> };
    if (f.geometry?.type !== 'Point') continue;
    nodes.push({ id: String(f.id ?? f.properties?.['@id'] ?? nodes.length), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], tags: f.properties ?? {} });
  }
}
const num = (v: unknown) => {
  const n = Number.parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : null;
};
const cams: Camera[] = [];
for (const n of nodes) {
  const kind = cameraKind(n.tags);
  if (!kind || !inRegion(n.lat, n.lng)) continue;
  cams.push({
    id: `osm-${n.id}`,
    lat: Math.round(n.lat * 1e6) / 1e6,
    lng: Math.round(n.lng * 1e6) / 1e6,
    kind,
    maxspeed: num(n.tags.maxspeed),
    direction: num(n.tags.direction ?? n.tags['camera:direction']),
    name: n.tags.name,
    source: 'osm',
  });
}
const out = path.join(outDir, 'cameras.json.gz');
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(cams)));
console.log(`[cameras] ${cams.length} camera(s) -> ${out}`);
