import { haversine, pointToPolyline } from '../geo.js';
import { store } from '../store/index.js';
import type { Report } from '../types.js';

/**
 * Reports a moderator removed, remembered for 14 days so they do not come straight back. Deleting a report used to leave no trace, so
 * the next TomTom sync (every 30 minutes) simply created it again, and TomTom may also reissue the same road works under a new id.
 * So a repeat is recognised by what it is and where it is, not only by its id, and declined automatically.
 *
 * Only the report's own source counts as repeating it: another person reporting the same spot goes through the normal review, because
 * the road may really be blocked this time.
 */
export const REMOVED_KEEP_DAYS = 14;
const KEEP_MS = REMOVED_KEEP_DAYS * 86_400_000;
/** Two reports this close are the same place: GPS and map drawing differ by about this much. */
const SAME_PLACE_M = 40;
/** Road works reissued with a slightly different extent still count: this share of one line has to lie along the other. */
const SAME_LINE_SHARE = 0.6;
const MAX_LINE_POINTS = 24;
const MAX_REMEMBERED = 1000;
const KEY = 'removedReports';

/** reviewedBy of a report declined this way: unlike a moderator's decision, it lapses when the 14 days are over. */
export const AUTO_DECLINED = 'Tự động (đã gỡ)';

interface Removed {
  id: string;
  type: string;
  lat: number;
  lng: number;
  line: [number, number][] | null;
  deviceId: string;
  source: Report['source'];
  by: string;
  at: number;
}

type Candidate = Pick<Report, 'id' | 'type' | 'lat' | 'lng' | 'line'>;

let list: Removed[] = [];

function thin(line: [number, number][] | null): [number, number][] | null {
  if (!line || line.length <= MAX_LINE_POINTS) return line;
  const step = (line.length - 1) / (MAX_LINE_POINTS - 1);
  return Array.from({ length: MAX_LINE_POINTS }, (_, i) => line[Math.round(i * step)]);
}

/** How much of line a lies along line b, 0 to 1. */
function shareAlong(a: [number, number][], b: [number, number][]) {
  const pts = thin(a)!;
  return pts.filter(([la, lo]) => pointToPolyline(la, lo, b) <= SAME_PLACE_M).length / pts.length;
}

function samePlace(r: Removed, c: Candidate): boolean {
  if (r.line && c.line) return shareAlong(c.line, r.line) >= SAME_LINE_SHARE || shareAlong(r.line, c.line) >= SAME_LINE_SHARE;
  if (r.line) return pointToPolyline(c.lat, c.lng, r.line) <= SAME_PLACE_M;
  if (c.line) return pointToPolyline(r.lat, r.lng, c.line) <= SAME_PLACE_M;
  return haversine(r.lat, r.lng, c.lat, c.lng) <= SAME_PLACE_M;
}

const fresh = (r: Removed, now: number) => now - r.at < KEEP_MS;
const save = () => store.settings.set(KEY, list);

export const removedReports = {
  async load() {
    const saved = await store.settings.get(KEY);
    const now = Date.now();
    list = Array.isArray(saved) ? (saved as Removed[]).filter((r) => fresh(r, now)) : [];
  },
  /** A moderator took this report down: remember it for 14 days. */
  async remember(r: Report, by: string) {
    const now = Date.now();
    list = list.filter((x) => x.id !== r.id && fresh(x, now));
    list.push({ id: r.id, type: r.type, lat: r.lat, lng: r.lng, line: thin(r.line), deviceId: r.deviceId, source: r.source, by, at: now });
    if (list.length > MAX_REMEMBERED) list = list.slice(-MAX_REMEMBERED);
    await save();
  },
  /** A moderator approved it after all: stop declining it, and anything else at that spot. */
  async forget(r: Candidate) {
    const left = list.filter((x) => x.id !== r.id && !(x.type === r.type && samePlace(x, r)));
    if (left.length === list.length) return;
    list = left;
    await save();
  },
  /** From a feed (TomTom, the official feed): the same item, or the same kind of thing at the same place. */
  matchFeed(c: Candidate, now = Date.now()): Removed | null {
    return list.find((r) => fresh(r, now) && (r.id === c.id || (r.source === 'official' && r.type === c.type && samePlace(r, c)))) ?? null;
  },
  /** From a person: only the one who sent the removed report, sending it again. */
  matchDevice(deviceId: string, c: Candidate, now = Date.now()): Removed | null {
    return list.find((r) => fresh(r, now) && r.source !== 'official' && r.deviceId === deviceId && r.type === c.type && samePlace(r, c)) ?? null;
  },
};

/** Why a repeat was declined, shown to moderators on the report. */
export function declinedNote(r: Pick<Removed, 'at'>) {
  const day = new Date(r.at + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/');
  return `Tự động từ chối: trùng báo cáo đã gỡ ngày ${day}. Duyệt nếu muốn hiện lại.`;
}
