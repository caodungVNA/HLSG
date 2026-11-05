import zlib from 'node:zlib';
import { CITY_CAMERA_ROWS, type CityCameraRow } from './city-cameras-data.js';
import { inRegion } from './region.js';

/**
 * The city's traffic cameras as a map layer: points and names only. The list comes from a CSV the team supplied
 * (`npm run import:city-cameras -- file.csv`); this server never contacts the city's portal. Tapping a point shows the
 * portal's own camera page, framed in the popup and loaded by the viewer's device, so the picture goes straight from the
 * city to that person: it does not pass through HLSG, is not stored, and no AI reads it (those would need the city's
 * permission). The page is framed whole, never its image handlers on their own. Moderators can turn the layer off at
 * once in /mod (site options).
 */
export const CITY_CAMERA_VIEWER = 'https://giaothong.hochiminhcity.gov.vn/expandcameraplayer/?camId=';
const ID_RE = /^[0-9a-f]{24}$/;

export interface CityCamera {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

const cameras: CityCamera[] = CITY_CAMERA_ROWS.map(([id, name, lat, lng]) => ({ id, name, lat, lng }));

/** What the map layer needs; an empty list when moderators switched the layer off. */
export function cityCameraLayer(enabled: boolean): { viewer: string; cameras: CityCamera[] } {
  return { viewer: CITY_CAMERA_VIEWER, cameras: enabled ? cameras : [] };
}

/** The list as sent: serialised and compressed once, so each request costs this small host nothing. */
let packed: { json: Buffer; br: Buffer; gz: Buffer; etag: string } | null = null;
export function packedCityCameras() {
  if (packed) return packed;
  const json = Buffer.from(JSON.stringify(cityCameraLayer(true)));
  const br = zlib.brotliCompressSync(json, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: json.length } });
  packed = { json, br, gz: zlib.gzipSync(json, { level: 9 }), etag: `"cams-${CITY_CAMERA_ROWS.length}-${json.length}"` };
  return packed;
}

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), (cell = '');
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

/** Camera list CSV (columns "Camera ID", "Intersection Name", "Latitude", "Longitude") -> rows; anything odd is skipped and named. */
export function parseCityCameraCsv(text: string): { rows: CityCameraRow[]; skipped: string[] } {
  const [head, ...lines] = csvRows(text.replace(/^﻿/, ''));
  const col = (name: string) => {
    const i = (head ?? []).findIndex((h) => h.trim().toLowerCase() === name);
    if (i < 0) throw new Error(`the CSV has no "${name}" column`);
    return i;
  };
  const [cId, cName, cLat, cLng] = [col('camera id'), col('intersection name'), col('latitude'), col('longitude')];
  const seen = new Set<string>();
  const rows: CityCameraRow[] = [];
  const skipped: string[] = [];
  for (const r of lines) {
    const id = (r[cId] ?? '').trim();
    const name = (r[cName] ?? '').replace(/\s+/g, ' ').trim();
    const lat = Number.parseFloat(r[cLat] ?? '');
    const lng = Number.parseFloat(r[cLng] ?? '');
    let why = '';
    if (!ID_RE.test(id)) why = 'bad id';
    else if (seen.has(id)) why = 'duplicate id';
    else if (!name) why = 'no name';
    else if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inRegion(lat, lng)) why = 'outside the service area';
    if (why) {
      skipped.push(`${id || '?'} ${name}: ${why}`);
      continue;
    }
    seen.add(id);
    rows.push([id, name, Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6]);
  }
  return { rows: rows.sort((a, b) => a[0].localeCompare(b[0])), skipped };
}
