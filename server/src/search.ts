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
    .replace(/['’]/g, '') // "4P's" -> "4ps"
    .replace(/[^a-z0-9]+/g, ' ')
    // "Huyện Sỹ" = "Huyện Sĩ", "Lý" = "Lí", "Kỹ" = "Kĩ": a final y after a consonant is written either way
    .replace(/\b([bcdghklmnpqrstvx]{1,2})y\b/g, '$1i')
    .trim();
}

/**
 * Query clean-up: abolished numbered districts / wards and the city name go ("12 Lê Lợi Quận 1" -> "12 Lê Lợi"); a
 * "Huyện X" only after a comma (in "Nhà thờ Huyện Sĩ" it is part of the name).
 */
export function cleanQuery(q: string): string {
  return q
    .replace(/(?<![\p{L}\d])(quận|q\.?)\s*\d+\b/giu, '')
    .replace(/(?<![\p{L}\d])(phường|p\.?)\s*\d+\b/giu, '')
    .replace(/,\s*(quận|huyện|thị xã)\s+[^,]+/giu, '')
    .replace(/,?\s*(tp\.?\s*hcm|tp\.?\s*hồ chí minh|thành phố hồ chí minh|ho chi minh city)\s*$/iu, '')
    .replace(/\s*,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,\s]+|[,\s]+$/g, '');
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
  bvdk: 'benh vien da khoa',
  ttyt: 'trung tam y te',
  pk: 'phong kham',
  tt: 'trung tam',
  cty: 'cong ty',
  nh: 'ngan hang',
  ks: 'khach san',
  cc: 'chung cu',
  kdt: 'khu do thi',
  nvh: 'nha van hoa',
  ttvh: 'trung tam van hoa',
  sg: 'sai gon',
  sgn: 'tan son nhat',
  cmt8: 'cach mang thang 8',
  ntmk: 'nguyen thi minh khai',
  dbp: 'dien bien phu',
  nkkn: 'nam ky khoi nghia',
  vvk: 'vo van kiet',
  pvd: 'pham van dong',
  xvnt: 'xo viet nghe tinh',
  hbt: 'hai ba trung',
  ltt: 'ly thuong kiet',
  ngt: 'nguyen gia tri',
  kp: 'khu pho',
  hxh: 'hem xe hoi',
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
  // apartments, districts, brands
  hagl: 'hoang anh gia lai',
  pmh: 'phu my hung',
  vhcp: 'vinhomes central park',
  vhgp: 'vinhomes grand park',
  vhbr: 'vinhomes ba son',
  bxmd: 'ben xe mien dong',
  bxmt: 'ben xe mien tay',
  hcmc: 'thanh pho ho chi minh',
  sjc: 'sjc',
  bhx: 'bach hoa xanh',
  tgdd: 'the gioi di dong',
  dmx: 'dien may xanh',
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
  /** first letter of every word of the name, for acronyms typed by users ("hagl" = Hoàng Anh Gia Lai) */
  inits: string;
}

let entries: Entry[] = [];
let byWord = new Map<string, number[]>();
let loaded = false;
/** Wards / neighbourhoods, used to tell apart streets of the same name in different parts of the city. */
let areas: number[] = [];
/**
 * Since 1 July 2025 Ho Chi Minh City has no districts and far fewer, renamed wards. In OpenStreetMap the new
 * wards are place=suburb ("Chợ Quán", "Bàn Cờ", "Sài Gòn"…); old numbered wards, districts and numbered
 * neighbourhood blocks are leftovers that must not show up as an address any more.
 */
const AREA_KINDS = new Set(['suburb']);
const OBSOLETE_AREA = /^(quận|huyện|thị xã|q\.)\s|^phường\s*\d+$|^khu phố\s*\d+[a-z]?$|^tổ\s*\d+/i;
const AREA_LIKE = new Set(['suburb', 'quarter', 'neighbourhood', 'city_district', 'village', 'town']);

/** Removes abolished units from an address: "280 An Dương Vương, Phường 4, Quận 5" -> "280 An Dương Vương". */
export function cleanAddress(a: string): string {
  return a
    .replace(/,?\s*(quận|q\.)\s*\d+\b/gi, '')
    .replace(/,?\s*[Qq]uận\s+\p{Lu}[^,]*/gu, '')
    .replace(/,?\s*[Hh]uyện\s+[^,]+/g, '')
    .replace(/,?\s*(phường|p\.)\s*\d+\b/gi, '')
    .replace(/,?\s*(tp\.?\s*hcm|thành phố hồ chí minh|hồ chí minh)\s*$/i, '')
    // "280 Đường An Dương Vương 5": a bare district number left at the end by addr:district
    // (but not the number that belongs to the street name: "Đường 3 Tháng 2", "Đường số 7")
    .replace(/^(\d+\S*\s+.+?)(?<![Tt]háng|[Ss]ố)\s+\d{1,2}$/, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,\s]+|[,\s]+$/g, '');
}

/** Rough importance of a place kind, so a university beats a café with a similar name. */
const KIND_RANK: Record<string, number> = {
  university: 3, college: 2.5, hospital: 3, school: 2, aerodrome: 3, station: 2.5, marketplace: 2, mall: 2, park: 2,
  stadium: 2, townhall: 2, place_of_worship: 1.5, museum: 2, attraction: 2, bus_station: 2, street: 1.2, custom: 3.5, suburb: 2, learned: 2, place: 0.6,
};

/** Landmarks everyone means when typing their name (beats a smaller namesake nearby). */
const LANDMARKS = [
  'nha tho duc ba sai gon',
  'cho ben thanh',
  'dinh doc lap',
  'buu dien trung tam sai gon',
  'landmark 81',
  'ben nha rong',
  'pho di bo nguyen hue',
  'cho binh tay',
  'san bay quoc te tan son nhat',
  'ga sai gon',
  'thao cam vien sai gon',
  'bitexco',
  'nha hat thanh pho',
  'ben xe mien dong',
  'ben xe mien tay',
  'cong vien tao dan',
  'cong vien 23 thang 9',
  'chua ngoc hoang',
  'bao tang chung tich chien tranh',
];
const isLandmark = (nn: string) => LANDMARKS.some((l) => nn.startsWith(l));

function initials(words: string[]) {
  return words.length >= 2 ? words.map((w) => w[0]).join('') : '';
}

function add(name: string, alt: string[], kind: string, lat: number, lng: number, address: string) {
  const words = new Set<string>();
  for (const n of [name, ...alt]) {
    const ws = normalize(n).split(' ').filter(Boolean);
    ws.forEach((w) => {
      words.add(w);
      // "TP.HCM", "ĐHSP" written in a name also match the spelled-out query ("thanh pho ho chi minh")
      const full = ABBREVIATIONS[w] ?? ALIASES[w];
      if (full) normalize(full).split(' ').forEach((x) => words.add(x));
    });
    const ini = initials(ws);
    if (ini.length >= 3) words.add(ini);
  }
  if (AREA_LIKE.has(kind) && OBSOLETE_AREA.test(name.trim())) return; // abolished district / numbered ward
  const i = entries.length;
  const inits = normalize(name)
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('');
  entries.push({ name, address: cleanAddress(address), lat, lng, words: [...words], rank: KIND_RANK[kind] ?? 1, kind, inits });
  acronymCache.clear();
  if (AREA_KINDS.has(kind)) areas.push(i);
  for (const w of words) {
    let list = byWord.get(w);
    if (!list) byWord.set(w, (list = []));
    list.push(i);
  }
}

/**
 * The street an address puts a place on: "227 Nguyễn Văn Cừ, Phường 4" -> nguyen van cu. A house number with a slash means down
 * an alley off that street ("87/4 Bàu Cát 8"). Null when the address names no street (only a ward, or a street with no number
 * and no "Đường", which cannot be told from an area name).
 */
export function streetOfAddress(address: string | null | undefined): { street: string; alley: boolean } | null {
  const first = address?.split(/[,·]/)[0]?.trim();
  if (!first) return null;
  const m = /^(?:số\s+)?(\d[\p{L}\d.-]*(?:\/[\p{L}\d.-]+)*)\s+(.+)$/iu.exec(first);
  const hem = /^(hẻm|ngõ|ngách|kiệt)\s+(?:số\s+)?(\d[\p{L}\d./-]*)\s+(.+)$/iu.exec(first);
  const raw = hem ? hem[3] : m ? m[2] : /^(đường|đ\.)\s*/iu.test(first) ? first : null;
  if (!raw) return null;
  const street = normalize(raw.replace(/^(đường|phố|đ\.)\s*/iu, ''));
  return street.length >= 3 ? { street, alley: !!hem || (!!m && m[1].includes('/')) } : null;
}

const atKey = (lat: number, lng: number) => Math.round(lat * 1e5) * 1e9 + Math.round(lng * 1e5);
let atIndex = new Map<number, number>();
let atIndexSize = -1;

/**
 * The address of the indexed place at exactly these coordinates: apps send only a position, but it came from this index.
 * The lookup table holds numbers only (a few MB) and is built on first use.
 */
export function addressAt(lat: number, lng: number): string | null {
  if (atIndexSize !== entries.length) {
    atIndex = new Map();
    atIndexSize = entries.length;
    for (let i = 0; i < entries.length; i++) if (entries[i].address && !AREA_KINDS.has(entries[i].kind)) atIndex.set(atKey(entries[i].lat, entries[i].lng), i);
  }
  const i = atIndex.get(atKey(lat, lng));
  return i === undefined ? null : entries[i].address;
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
  // Overture Maps places (shops, apartment blocks, offices… missing from OpenStreetMap), ranked just below OSM ones
  for (const [name, alt, kind, lat, lng, addr] of read(path.join(config.graphSeedDir, 'overture.json.gz'))) add(name, alt ? alt.split('|') : [], kind, lat, lng, addr);
  // Places added or corrected by moderators (campuses missing from OpenStreetMap, new buildings…): ranked first.
  for (const p of customPlaces) add(p.name, p.alt ?? [], 'custom', p.lat, p.lng, p.address ?? '');
  for (const p of learnedPlaces) add(p.name, [], 'learned', p.lat, p.lng, p.address);
  if (entries.length) console.log(`[search] ${entries.length} places and streets indexed`);
}

export interface CustomPlace {
  id: string;
  name: string;
  alt?: string[];
  address?: string;
  lat: number;
  lng: number;
}
let customPlaces: CustomPlace[] = [];

/**
 * Places the offline index did not know, found once through the online geocoder (a shop, a new building, an exact
 * house number): kept and indexed, so the next search finds them instantly and without the network.
 */
export interface LearnedPlace {
  name: string;
  address: string;
  lat: number;
  lng: number;
}
let learnedPlaces: LearnedPlace[] = [];
const LEARNED_MAX = 20000;

export function setLearnedPlaces(list: LearnedPlace[]) {
  learnedPlaces = list.slice(-LEARNED_MAX);
  loaded = false;
  loadPlaces();
}

/** Adds new places to the index (skipping ones already known nearby); returns true when something was added. */
export function learnPlaces(list: LearnedPlace[]): boolean {
  loadPlaces();
  let added = false;
  for (const p of list) {
    const nn = normalize(p.name);
    if (nn.length < 2) continue;
    const ids = byWord.get(nn.split(' ')[0]) ?? [];
    if (ids.some((i) => normalize(entries[i].name) === nn && haversine(entries[i].lat, entries[i].lng, p.lat, p.lng) < 150)) continue;
    learnedPlaces.push(p);
    add(p.name, [], 'learned', p.lat, p.lng, p.address);
    added = true;
  }
  if (learnedPlaces.length > LEARNED_MAX) learnedPlaces = learnedPlaces.slice(-LEARNED_MAX);
  return added;
}

export const learnedSnapshot = () => learnedPlaces;

/** One more moderator-approved place: added to the live index in place (a full rebuild takes seconds). */
export function addCustomPlace(p: CustomPlace) {
  customPlaces = [...customPlaces, p];
  if (loaded) add(p.name, p.alt ?? [], 'custom', p.lat, p.lng, p.address ?? '');
}

/** Replaces the moderator-added places and rebuilds the index. */
export function setCustomPlaces(list: CustomPlace[]) {
  customPlaces = list;
  loaded = false;
  loadPlaces();
}

/** Query -> list of alternatives for each token (abbreviations and acronyms expanded). */
export function queryTerms(q: string): string[][] {
  const out: string[][] = [];
  for (const tok of normalize(q).split(' ').filter(Boolean)) {
    if (ALIASES[tok]) for (const w of normalize(ALIASES[tok]).split(' ')) out.push([w]);
    else if (ABBREVIATIONS[tok]) for (const w of normalize(ABBREVIATIONS[tok]).split(' ')) out.push([w, tok]);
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
  // A word nobody's name contains may be an acronym of consecutive words: "hagl" -> Hoàng Anh Gia Lai
  if (!ids.size && term.length === 1) acronymLookup(term[0])?.ids.forEach((i) => ids.add(i));
  return ids;
}

/** Acronym -> places whose name has those initials in a row, and the most common spelled-out form. */
const acronymCache = new Map<string, { ids: Set<number>; expansion: string | null } | null>();
function acronymLookup(tok: string): { ids: Set<number>; expansion: string | null } | null {
  if (!/^[a-z]{3,6}$/.test(tok)) return null;
  if (acronymCache.has(tok)) return acronymCache.get(tok)!;
  const ids = new Set<number>();
  const counts = new Map<string, number>();
  for (let i = 0; i < entries.length; i++) {
    const k = entries[i].inits.indexOf(tok);
    if (k < 0) continue;
    ids.add(i);
    // the same words in their original spelling (with diacritics)
    const raw = entries[i].name.replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (raw.length === entries[i].inits.length) {
      const exp = raw.slice(k, k + tok.length).join(' ');
      counts.set(exp, (counts.get(exp) ?? 0) + 1);
    }
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  const hit = ids.size ? { ids, expansion: best && best[1] >= 2 ? best[0] : null } : null;
  if (acronymCache.size > 500) acronymCache.clear();
  acronymCache.set(tok, hit);
  return hit;
}

/** "chung cư hagl 2" -> "chung cư Hoàng Anh Gia Lai 2" (for online geocoders, which don't know local acronyms). */
export function expandAcronyms(q: string): string | null {
  loadPlaces();
  let changed = false;
  const out = q
    .trim()
    .split(/\s+/)
    .map((w) => {
      const n = normalize(w);
      const known = ALIASES[n] ?? (n.length >= 2 ? ABBREVIATIONS[n] : undefined);
      if (known && known !== n && !['q', 'p', 'tp', 'tx'].includes(n)) {
        changed = true;
        return known;
      }
      if (!/^[a-z]{3,6}$/.test(n) || byWord.has(n)) return w;
      const exp = acronymLookup(n)?.expansion;
      if (!exp) return w;
      changed = true;
      return exp;
    })
    .join(' ');
  return changed ? out : null;
}

/** Entries matching the query: every term (last one as a prefix); when nothing matches, most of the terms. */
function match(terms: string[][], strict = false): { ids: number[]; missed: Map<number, number>; lenient?: boolean } {
  const sets = terms.map((term, i) => idsFor(term, i === terms.length - 1, terms.length > 1 ? 1 : 2));
  let all = sets[0] ?? new Set<number>();
  for (const set of sets.slice(1)) all = new Set([...all].filter((x) => set.has(x)));
  if (all.size || terms.length < 3 || strict) return { ids: [...all], missed: new Map() };
  // Lenient pass for longer queries (extra words such as "quận 5", a typo): most terms (60 %, at least 2) must match.
  const count = new Map<number, number>();
  for (const set of sets) for (const x of set) count.set(x, (count.get(x) ?? 0) + 1);
  const need = Math.max(2, Math.ceil(terms.length * 0.6));
  const ids = [...count].filter(([, c]) => c >= need).map(([x]) => x);
  // Missing a rare word ("rẫy") costs more than missing a common one ("quận", "5").
  const idf = sets.map((set) => Math.log(1 + entries.length / (1 + set.size)));
  return { ids, lenient: true, missed: new Map(ids.map((x) => [x, sets.reduce((sum, set, k) => (set.has(x) ? sum : sum + idf[k]), 0)])) };
}

function rank(ids: number[], q: string, near?: { lat: number; lng: number }, missed = new Map<number, number>()) {
  const qn = normalize(q);
  const phrase = queryTerms(q)
    .map((t) => t[0])
    .join(' ');
  return ids
    .map((i) => {
      const e = entries[i];
      const nn = normalize(e.name);
      let score = e.rank - (missed.get(i) ?? 0) * 0.4 + (isLandmark(nn) ? 1.5 : 0);
      if (nn === qn || nn === phrase) score += 4;
      else if (nn.startsWith(qn) || nn.startsWith(phrase)) score += 2.5;
      // "cho ben thanh" -> "Chợ Bến Thành" (words side by side), not "Chợ Thanh … Bến Súc" (scattered)
      else if (` ${nn} `.includes(` ${phrase} `) || ` ${nn} `.includes(` ${qn} `)) score += 2;
      score -= e.words.length * 0.02; // prefer tighter matches
      if (near) score -= Math.log10(1 + haversine(near.lat, near.lng, e.lat, e.lng) / 1000) * 0.8;
      return { i, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.i);
}

/** Nearest ward of the new (2025) city map, e.g. "Phường Chợ Quán" (within 5 km). */
export function areaName(lat: number, lng: number): string | null {
  let best: Entry | null = null;
  let bestD = 5000;
  for (const i of areas) {
    const a = entries[i];
    if (Math.abs(a.lat - lat) > 0.04 || Math.abs(a.lng - lng) > 0.04) continue;
    const d = haversine(lat, lng, a.lat, a.lng);
    if (d < bestD) (bestD = d), (best = a);
  }
  if (!best) return null;
  return /^(phường|xã|đặc khu)\s/i.test(best.name) ? best.name : `Phường ${best.name}`;
}

/** "201B Nguyễn Chí Thanh · Phường Chợ Lớn": the street address (if any) and the new ward. */
function addressOf(e: Entry): string {
  if (e.kind === 'suburb') return 'Phường / xã (từ 1/7/2025)';
  // places learned online already carry their ward: don't add a second one
  const ward = /(^|·\s*)(phường|xã|đặc khu)\s/i.test(e.address) ? null : areaName(e.lat, e.lng);
  const parts = [e.address, ward].filter((x): x is string => !!x && x.length > 0);
  return [...new Set(parts)].join(' · ');
}

/** "Trường Đại học X (cơ sở 2)" / "X - CS3" -> "truong dai hoc x" (to keep the campuses of one school together). */
function campusBase(name: string): string {
  return normalize(name)
    .replace(/\b(co so|cs|campus|chi nhanh|phan hieu)\s*\d*\b.*$/, '')
    .trim();
}

/** "227", "12/3A", "số 45B" at the start of a query -> house number + the rest ("Nguyễn Văn Cừ, Q5"). */
export function parseHouseNumber(q: string): { number: string; rest: string } | null {
  const m = q.trim().match(/^(?:(?:số|so|no\.?|#)\s*)?(\d{1,5}[a-zA-Z]?(?:\s*[/-]\s*\d{1,5}[a-zA-Z]?){0,3})(?=[\s,]|$)[\s,]*(.*)$/i);
  if (!m) return null;
  // "đường" / "đ." before the street name is not part of the indexed name
  const rest = m[2].replace(/^(đường|duong|đ\.|d\.)\s+/i, '').trim();
  return { number: m[1].replace(/s+/g, ''), rest };
}

/**
 * "dương bá trạc chánh hưng" / "Dương Bá Trạc, P. Chánh Hưng" -> street "dương bá trạc" + the ward Chánh Hưng
 * (a street name runs through many wards: the ward picks the right stretch).
 */
function splitWard(rest: string): { street: string; ward: Entry | null } {
  const n = ` ${normalize(rest)}`;
  let best: { ward: Entry; len: number } | null = null;
  for (const i of areas) {
    const a = entries[i];
    const wn = normalize(a.name.replace(/^(phường|xã|đặc khu)\s+/i, ''));
    if (wn.length < 3) continue;
    for (const pre of ['phuong ', 'p ', 'xa ', '']) {
      const tail = ` ${pre}${wn}`;
      if (n.endsWith(tail) && n.length > tail.length + 2 && (!best || tail.length > best.len)) best = { ward: a, len: tail.length };
    }
  }
  if (!best) return { street: rest, ward: null };
  // cut the same number of words off the original text (keeps its diacritics)
  const words = rest.replace(/[,]+/g, ' ').trim().split(/\s+/);
  const cut = n.length - best.len; // length of the street part (normalized, with its leading space)
  let acc = '';
  let keep = words.length;
  for (let k = 0; k < words.length; k++) {
    acc += ' ' + normalize(words[k]);
    if (acc.length >= cut) {
      keep = k + 1;
      break;
    }
  }
  return { street: words.slice(0, keep).join(' '), ward: best.ward };
}

function housePlaces(num: string, rest: string, near: { lat: number; lng: number } | undefined, limit: number): Place[] {
  const hint = rest ? splitWard(rest) : { street: rest, ward: null };
  if (hint.ward) {
    rest = hint.street;
    near = { lat: hint.ward.lat, lng: hint.ward.lng }; // the street closest to that ward comes first
  }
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
  if (hint.ward) {
    const w = hint.ward;
    const inWard = streets.filter((i) => haversine(w.lat, w.lng, entries[i].lat, entries[i].lng) < 2500);
    if (inWard.length) streets = inWard;
  }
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
    const key = `${normalize(e.name)}|${hint.ward ? hint.ward.name : (area ?? e.lat.toFixed(2))}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // the ward the user named, when given (the nearest ward label can be the neighbouring one)
    const shown = hint.ward ? (/^(phường|xã|đặc khu)\s/i.test(hint.ward.name) ? hint.ward.name : `Phường ${hint.ward.name}`) : area;
    out.push({ name: `${num} ${e.name}`, address: `Số nhà dự kiến${shown ? ` · ${shown}` : ''}`, lat: e.lat, lng: e.lng, source: 'osm-house' });
    if (out.length >= limit) break;
  }
  return out;
}

/** "3/2", "đường 30/4": streets named after a date, not house number 3 of street 2. */
function dateStreet(q: string): string {
  const m = q.trim().match(/^(?:đường|duong)?\s*(\d{1,2})\s*[/-]\s*(\d{1,2})$/i);
  return m && Number(m[1]) <= 31 && Number(m[2]) <= 12 ? `${m[1]} tháng ${m[2]}` : q;
}

export function searchPlaces(q: string, near?: { lat: number; lng: number }, limit = 8): Place[] {
  return searchPlacesInfo(q, near, limit).places;
}

/**
 * Offline search, plus how much to trust it: `solid` = results matching every word of the query (not the lenient
 * "most words" pass), `house` = the query starts with a house number (only an online geocoder knows the exact spot).
 */
type SearchInfo = { places: Place[]; solid: number; house: boolean; phrase?: boolean; street?: string; wardAt?: { lat: number; lng: number } };

export function searchPlacesInfo(q: string, near?: { lat: number; lng: number }, limit = 8): SearchInfo {
  loadPlaces();
  // "Bệnh viện Quận 8", "Lotte Mart Quận 7": an old district can be part of a name – the text as typed first; without
  // the abolished districts / wards only for addresses or when the text as typed matches nothing well.
  const cleaned = cleanQuery(q);
  if (cleaned.length < 2 || cleaned === q.trim()) return searchOnce(q, near, limit);
  if (parseHouseNumber(cleaned)) return searchOnce(cleaned, near, limit);
  const asTyped = searchOnce(q, near, limit);
  if (asTyped.solid > 0) return asTyped;
  const without = searchOnce(cleaned, near, limit);
  return without.places.length ? without : asTyped;
}

function searchOnce(q: string, near: { lat: number; lng: number } | undefined, limit: number): SearchInfo {
  const asDate = dateStreet(q);
  // "3/2" -> "3 tháng 2": a street name, so no house number is read from it
  const house = asDate === q ? parseHouseNumber(q) : null;
  q = asDate;
  if (!entries.length) return { places: [], solid: 0, house: !!house };
  // An address like "227 Nguyễn Văn Cừ": predicted house-number results on matching streets come first.
  const houses = house ? housePlaces(house.number, house.rest, near, Math.min(5, limit)) : [];
  const terms = queryTerms(q);
  // An official acronym ("HCMUE") names one school: no lenient matching that would add look-alikes.
  const acronym = normalize(q).split(' ').some((t) => ALIASES[t]);
  const { ids, missed, lenient } = terms.length ? match(terms, acronym) : { ids: [], missed: new Map<number, number>(), lenient: false };
  const seen = new Set<string>(houses.map((h) => normalize(h.name)));
  const out: Place[] = [...houses];
  const ranked = rank(ids, q, near, missed);
  // Campuses of the same school stay together, right after the best match ("HCMUE" -> main campus, campus 2…).
  const firstSchool = ranked.find((i) => !houses.length || entries[i].kind !== 'street');
  if (firstSchool !== undefined && /university|college|school|custom|hospital/.test(entries[firstSchool].kind)) {
    const base = campusBase(entries[firstSchool].name);
    const group = ranked.filter((i) => campusBase(entries[i].name) === base);
    const rest = ranked.filter((i) => !group.includes(i));
    // the main campus (no "cơ sở …" in its name) first, then the others in ranking order
    const isBranch = (i: number) => (campusBase(entries[i].name) !== normalize(entries[i].name) ? 1 : 0);
    group.sort((a, b) => isBranch(a) - isBranch(b));
    ranked.splice(0, ranked.length, ...group, ...rest);
  }
  const phrase = ` ${terms.map((t) => t[0]).join(' ')} `;
  const together = (i: number) => ` ${normalize(entries[i].name)} `.includes(phrase);
  const anyTogether = terms.length >= 2 && ranked.some(together);
  const kept: Entry[] = [];
  let firstKept = -1;
  for (const i of ranked) {
    if (anyTogether && !together(i)) {
      const e = entries[i];
      const far = near ? haversine(near.lat, near.lng, e.lat, e.lng) > 15000 : true;
      if (far) continue; // "Chợ Bến Thành" asked: not "… Bến Súc … Chợ … Thanh Tuyền" 60 km away
    }
    if (out.length >= limit) break;
    const e = entries[i];
    if (houses.length && e.kind === 'street') continue; // already listed with the house number
    const nn = normalize(e.name);
    // the same place mapped twice (a point and an outline a few metres apart)
    if (kept.some((k) => normalize(k.name) === nn && haversine(k.lat, k.lng, e.lat, e.lng) < 300)) continue;
    if (seen.has(nn) && e.kind === 'street') continue;
    seen.add(nn);
    kept.push(e);
    if (firstKept < 0) firstKept = i;
    out.push({ name: e.name, address: addressOf(e), lat: e.lat, lng: e.lng, source: e.kind === 'custom' ? 'trackerrt' : 'osm-local' });
  }
  const local = out.length - houses.length;
  // phrase: the best answer has the typed words side by side ("Chợ Bến Thành"): a confident offline answer
  const sw = house?.rest ? splitWard(house.rest) : null;
  const street = sw ? normalize(sw.street) : undefined;
  // the ward named in the address, if any: answers far from it are not the place meant
  const wardAt = sw?.ward ? { lat: sw.ward.lat, lng: sw.ward.lng } : undefined;
  return { places: out, solid: lenient ? 0 : local, house: !!house, street, wardAt, phrase: anyTogether && firstKept >= 0 && together(firstKept) };
}

/** Test hook: index the given places instead of the bundled files. */
export function indexForTests(list: { name: string; alt?: string[]; kind: string; lat: number; lng: number; address?: string }[]) {
  loaded = true;
  acronymCache.clear();
  entries = [];
  byWord = new Map();
  areas = [];
  customPlaces = [];
  for (const p of list) add(p.name, p.alt ?? [], p.kind, p.lat, p.lng, p.address ?? '');
}
