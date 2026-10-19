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
  kind: string;
}

let entries: Entry[] = [];
let byWord = new Map<string, number[]>();
let loaded = false;
/** Wards / neighbourhoods, used to tell apart streets of the same name in different parts of the city. */
let areas: number[] = [];
const AREA_KINDS = new Set(['suburb', 'quarter', 'neighbourhood', 'village', 'city_district']);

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
  entries.push({ name, address, lat, lng, words: [...words], rank: KIND_RANK[kind] ?? 1, kind });
  if (AREA_KINDS.has(kind)) areas.push(i);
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
  areas = [];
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

/** Entries matching the query: every term (last one as a prefix); when nothing matches, most of the terms. */
function match(terms: string[][]): { ids: number[]; missed: Map<number, number> } {
  const sets = terms.map((term, i) => idsFor(term, i === terms.length - 1, terms.length > 1 ? 1 : 2));
  let all = sets[0] ?? new Set<number>();
  for (const set of sets.slice(1)) all = new Set([...all].filter((x) => set.has(x)));
  if (all.size || terms.length < 3) return { ids: [...all], missed: new Map() };
  // Lenient pass for longer queries (extra words such as "quận 5", a typo): most terms (60 %, at least 2) must match.
  const count = new Map<number, number>();
  for (const set of sets) for (const x of set) count.set(x, (count.get(x) ?? 0) + 1);
  const need = Math.max(2, Math.ceil(terms.length * 0.6));
  const ids = [...count].filter(([, c]) => c >= need).map(([x]) => x);
  // Missing a rare word ("rẫy") costs more than missing a common one ("quận", "5").
  const idf = sets.map((set) => Math.log(1 + entries.length / (1 + set.size)));
  return { ids, missed: new Map(ids.map((x) => [x, sets.reduce((sum, set, k) => (set.has(x) ? sum : sum + idf[k]), 0)])) };
}

function rank(ids: number[], q: string, near?: { lat: number; lng: number }, missed = new Map<number, number>()) {
  const qn = normalize(q);
  return ids
    .map((i) => {
      const e = entries[i];
      const nn = normalize(e.name);
      let score = e.rank - (missed.get(i) ?? 0) * 0.4;
      if (nn === qn) score += 4;
      else if (nn.startsWith(qn)) score += 2;
      score -= e.words.length * 0.02; // prefer tighter matches
      if (near) score -= Math.log10(1 + haversine(near.lat, near.lng, e.lat, e.lng) / 1000) * 0.8;
      return { i, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.i);
}

/** Nearest ward / neighbourhood name (within 4 km), e.g. "Phường 4". */
export function areaName(lat: number, lng: number): string | null {
  let best: Entry | null = null;
  let bestD = 4000;
  for (const i of areas) {
    const a = entries[i];
    if (Math.abs(a.lat - lat) > 0.04 || Math.abs(a.lng - lng) > 0.04) continue;
    const d = haversine(lat, lng, a.lat, a.lng);
    if (d < bestD) (bestD = d), (best = a);
  }
  return best?.name ?? null;
}

/** "227", "12/3A", "số 45B" at the start of a query -> house number + the rest ("Nguyễn Văn Cừ, Q5"). */
export function parseHouseNumber(q: string): { number: string; rest: string } | null {
  const m = q.trim().match(/^(?:(?:số|so|no\.?|#)\s*)?(\d{1,5}[a-zA-Z]?(?:\s*[/-]\s*\d{1,5}[a-zA-Z]?){0,3})(?=[\s,]|$)[\s,]*(.*)$/i);
  if (!m) return null;
  // "đường" / "đ." before the street name is not part of the indexed name
  const rest = m[2].replace(/^(đường|duong|đ\.|d\.)\s+/i, '').trim();
  return { number: m[1].replace(/s+/g, ''), rest };
}

function housePlaces(num: string, rest: string, near: { lat: number; lng: number } | undefined, limit: number): Place[] {
  let streets: number[];
  if (rest) {
    // the street part, trying the text before the first comma when the full text (with ward / district) has no match
    const parts = [...new Set([rest.split(',')[0].trim(), rest])];
    streets = [];
    for (const part of parts) {
      const terms = queryTerms(part);
      if (!terms.length) continue;
      const { ids, missed } = match(terms);
      streets = rank(ids.filter((i) => entries[i].kind === 'street'), part, near, missed);
      if (streets.length) break;
    }
  } else if (near) {
    // only a number typed: the same number on the closest streets
    streets = entries
      .map((e, i) => ({ i, e }))
      .filter(({ e }) => e.kind === 'street' && Math.abs(e.lat - near.lat) < 0.02 && Math.abs(e.lng - near.lng) < 0.02)
      .map(({ i, e }) => ({ i, d: haversine(near.lat, near.lng, e.lat, e.lng) }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.i);
  } else return [];
  // Same spelling as typed (with diacritics: "Cừ" not "Cự") and main streets before alleys ("Hẻm 52 …").
  const typed = rest.split(',')[0].trim().toLowerCase();
  const alley = /^(hẻm|hem|kiệt|ngõ|ngách)\s/i;
  const pref = (i: number) => (typed && entries[i].name.toLowerCase().includes(typed) ? 0 : 1) * 2 + (alley.test(entries[i].name) ? 1 : 0);
  streets = streets.map((i, k) => ({ i, k })).sort((a, b) => pref(a.i) - pref(b.i) || a.k - b.k).map((x) => x.i);
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const i of streets) {
    const e = entries[i];
    const area = areaName(e.lat, e.lng);
    const key = `${normalize(e.name)}|${area ?? e.lat.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: `${num} ${e.name}`, address: `Số nhà dự kiến${area ? ` · ${area}` : ''}`, lat: e.lat, lng: e.lng, source: 'osm-house' });
    if (out.length >= limit) break;
  }
  return out;
}

export function searchPlaces(q: string, near?: { lat: number; lng: number }, limit = 8): Place[] {
  loadPlaces();
  if (!entries.length) return [];
  const house = parseHouseNumber(q);
  // An address like "227 Nguyễn Văn Cừ": predicted house-number results on matching streets come first.
  const houses = house ? housePlaces(house.number, house.rest, near, Math.min(5, limit)) : [];
  const terms = queryTerms(q);
  const { ids, missed } = terms.length ? match(terms) : { ids: [], missed: new Map<number, number>() };
  const seen = new Set<string>(houses.map((h) => normalize(h.name)));
  const out: Place[] = [...houses];
  for (const i of rank(ids, q, near, missed)) {
    if (out.length >= limit) break;
    const e = entries[i];
    if (houses.length && e.kind === 'street') continue; // already listed with the house number
    const key = `${normalize(e.name)}|${e.lat.toFixed(3)}|${e.lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const address = e.kind === 'street' ? [e.address, areaName(e.lat, e.lng)].filter(Boolean).join(' · ') : e.address;
    out.push({ name: e.name, address, lat: e.lat, lng: e.lng, source: 'osm-local' });
  }
  return out;
}

/** Test hook: index the given places instead of the bundled files. */
export function indexForTests(list: { name: string; alt?: string[]; kind: string; lat: number; lng: number; address?: string }[]) {
  loaded = true;
  entries = [];
  byWord = new Map();
  areas = [];
  for (const p of list) add(p.name, p.alt ?? [], p.kind, p.lat, p.lng, p.address ?? '');
}
