import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';
import { haversine } from './geo.js';
import type { Place } from './maps.js';

/**
 * Offline place search for the service area: OSM points of interest and street names (built in CI from the
 * Geofabrik extract), searched in memory. Understands Vietnamese without diacritics, common Vietnamese abbreviations
 * ("ĐH SP TP. HCM") and the English acronyms people use for universities and landmarks ("HCMUE").
 */

/** "Trường Đại học Sư phạm" -> "truong dai hoc su pham" */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Abbreviation -> words (applied to whole query tokens). */
const ABBREVIATIONS: Record<string, string> = {
  dh: 'dai hoc',
  dhqg: 'dai hoc quoc gia',
  cd: 'cao dang',
  sp: 'su pham',
  tp: 'thanh pho',
  tphcm: 'thanh pho ho chi minh',
  hcm: 'ho chi minh',
  bv: 'benh vien',
  khtn: 'khoa hoc tu nhien',
  khxh: 'khoa hoc xa hoi',
  bk: 'bach khoa',
  thpt: 'trung hoc pho thong',
  thcs: 'trung hoc co so',
  th: 'tieu hoc',
  ubnd: 'uy ban nhan dan',
  ttth: 'trung tam thuong mai',
  tttm: 'trung tam thuong mai',
  st: 'sieu thi',
  cv: 'cong vien',
  bx: 'ben xe',
  sb: 'san bay',
  tsn: 'tan son nhat',
  ktx: 'ky tuc xa',
  q: 'quan',
  p: 'phuong',
  tx: 'thi xa',
  kcn: 'khu cong nghiep',
  kdc: 'khu dan cu',
  nt: 'nha tho',
  bt: 'binh thanh',
  gv: 'go vap',
  pn: 'phu nhuan',
  tb: 'tan binh',
  td: 'thu duc',
};

/** Well-known English acronyms / nicknames -> words that appear in the official Vietnamese name. */
const ALIASES: Record<string, string> = {
  hcmue: 'dai hoc su pham thanh pho ho chi minh',
  hcmus: 'dai hoc khoa hoc tu nhien',
  hcmut: 'dai hoc bach khoa',
  bku: 'dai hoc bach khoa',
  ueh: 'dai hoc kinh te thanh pho ho chi minh',
  uit: 'dai hoc cong nghe thong tin',
  iu: 'dai hoc quoc te',
  hcmiu: 'dai hoc quoc te',
  hcmute: 'dai hoc su pham ky thuat',
  ute: 'dai hoc su pham ky thuat',
  ussh: 'dai hoc khoa hoc xa hoi va nhan van',
  hcmussh: 'dai hoc khoa hoc xa hoi va nhan van',
  uel: 'dai hoc kinh te luat',
  ftu: 'dai hoc ngoai thuong',
  ftu2: 'dai hoc ngoai thuong',
  tdtu: 'dai hoc ton duc thang',
  ufm: 'dai hoc tai chinh marketing',
  hutech: 'dai hoc cong nghe thanh pho ho chi minh',
  vlu: 'dai hoc van lang',
  nlu: 'dai hoc nong lam',
  hcmuaf: 'dai hoc nong lam',
  ump: 'dai hoc y duoc',
  pnt: 'pham ngoc thach',
  hcmulaw: 'dai hoc luat',
  ulaw: 'dai hoc luat',
  uah: 'dai hoc kien truc',
  sgu: 'dai hoc sai gon',
  ou: 'dai hoc mo',
  hufi: 'dai hoc cong nghiep thuc pham',
  iuh: 'dai hoc cong nghiep',
  huflit: 'dai hoc ngoai ngu tin hoc',
  hoasen: 'dai hoc hoa sen',
  rmit: 'rmit',
  fpt: 'fpt',
  ntt: 'dai hoc nguyen tat thanh',
  gdu: 'dai hoc gia dinh',
  uah2: 'dai hoc kien truc',
};

interface Entry {
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** normalized words of name + alternative names + initials */
  words: string[];
  rank: number;
}

let entries: Entry[] = [];
let byWord = new Map<string, number[]>();
let loaded = false;

/** Rough importance of a place kind, so a university beats a café with a similar name. */
const KIND_RANK: Record<string, number> = {
  university: 3, college: 2.5, hospital: 3, school: 2, aerodrome: 3, station: 2.5, marketplace: 2, mall: 2, park: 2,
  stadium: 2, townhall: 2, place_of_worship: 1.5, museum: 2, attraction: 2, bus_station: 2, street: 1.2,
};

function initials(words: string[]) {
  return words.length >= 2 ? words.map((w) => w[0]).join('') : '';
}

function add(name: string, alt: string[], kind: string, lat: number, lng: number, address: string) {
  const words = new Set<string>();
  for (const n of [name, ...alt]) {
    const ws = normalize(n).split(' ').filter(Boolean);
    ws.forEach((w) => words.add(w));
    const ini = initials(ws);
    if (ini.length >= 3) words.add(ini);
  }
  const i = entries.length;
  entries.push({ name, address, lat, lng, words: [...words], rank: KIND_RANK[kind] ?? 1 });
  for (const w of words) {
    let list = byWord.get(w);
    if (!list) byWord.set(w, (list = []));
    list.push(i);
  }
}

/** Loads the place and street index once (a few MB); silently stays empty if the files are missing (dev). */
export function loadPlaces() {
  if (loaded) return;
  loaded = true;
  entries = [];
  byWord = new Map();
  const read = (file: string) => {
    try {
      return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as [string, string, string, number, number, string][];
    } catch {
      return [];
    }
  };
  // [name, altNames joined by "|", kind, lat, lng, address]
  for (const [name, alt, kind, lat, lng, addr] of read(path.join(config.graphSeedDir, 'places.json.gz'))) add(name, alt ? alt.split('|') : [], kind, lat, lng, addr);
  for (const [name, alt, kind, lat, lng, addr] of read(path.join(config.graphSeedDir, 'streets.json.gz'))) add(name, alt ? alt.split('|') : [], kind, lat, lng, addr);
  if (entries.length) console.log(`[search] ${entries.length} places and streets indexed`);
}

/** Query -> list of alternatives for each token (abbreviations and acronyms expanded). */
export function queryTerms(q: string): string[][] {
  const out: string[][] = [];
  for (const tok of normalize(q).split(' ').filter(Boolean)) {
    if (ALIASES[tok]) for (const w of ALIASES[tok].split(' ')) out.push([w]);
    else if (ABBREVIATIONS[tok]) for (const w of ABBREVIATIONS[tok].split(' ')) out.push([w, tok]);
    else out.push([tok]);
  }
  return out;
}

function idsFor(term: string[], prefix: boolean, minPrefix = 2): Set<number> {
  const ids = new Set<number>();
  for (const t of term) {
    const exact = byWord.get(t);
    if (exact) exact.forEach((i) => ids.add(i));
    if (prefix && t.length >= minPrefix) for (const [w, list] of byWord) if (w.length > t.length && w.startsWith(t)) list.forEach((i) => ids.add(i));
  }
  return ids;
}

export function searchPlaces(q: string, near?: { lat: number; lng: number }, limit = 8): Place[] {
  loadPlaces();
  const terms = queryTerms(q);
  if (!terms.length || !entries.length) return [];
  // Every term must match (the last one as a prefix, for search-as-you-type).
  let cand: Set<number> | null = null;
  terms.forEach((term, i) => {
    // a single typed letter counts as a prefix only after other words ("nguyen van c")
    const ids = idsFor(term, i === terms.length - 1, terms.length > 1 ? 1 : 2);
    cand = cand ? new Set([...cand].filter((x) => ids.has(x))) : ids;
  });
  const qn = normalize(q);
  const scored = [...(cand ?? new Set<number>())].map((i) => {
    const e = entries[i];
    const nn = normalize(e.name);
    let score = e.rank;
    if (nn === qn) score += 4;
    else if (nn.startsWith(qn)) score += 2;
    score -= e.words.length * 0.02; // prefer tighter matches
    if (near) score -= Math.log10(1 + haversine(near.lat, near.lng, e.lat, e.lng) / 1000) * 0.8;
    return { e, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const { e } of scored) {
    const key = `${normalize(e.name)}|${e.lat.toFixed(3)}|${e.lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: e.name, address: e.address, lat: e.lat, lng: e.lng, source: 'osm-local' });
    if (out.length >= limit) break;
  }
  return out;
}

/** Test hook: index the given places instead of the bundled files. */
export function indexForTests(list: { name: string; alt?: string[]; kind: string; lat: number; lng: number; address?: string }[]) {
  loaded = true;
  entries = [];
  byWord = new Map();
  for (const p of list) add(p.name, p.alt ?? [], p.kind, p.lat, p.lng, p.address ?? '');
}
