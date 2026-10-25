import crypto from 'node:crypto';
import { config } from './config.js';
import { publishFeedItems, type OfficialItem } from './official.js';
import { inRegion } from './region.js';
import { tomtomBudgetLeft, tomtomEnabled, tomtomSpend } from './routing/live-sources.js';
import { traffic } from './routing/traffic.js';
import type { ReportType } from './types.js';

/**
 * Road closures, road works and lane closures happening now, from the TomTom Traffic Incidents API (same
 * TOMTOM_API_KEY as live speeds; licensed for this use, unlike copying other map apps). Long closures such as
 * metro and airport works ("closed until 2029") come with their end date. Published like the official feed:
 * straight to the map, updated in place, expired when TomTom no longer lists them.
 *
 * Budget: 2 calls (north / south half of the urban area, each under TomTom's 10,000 km² box limit) every 30 minutes.
 */
const BOXES = [
  { s: 10.3, n: 10.75, w: 106.35, e: 107.2 },
  { s: 10.75, n: 11.2, w: 106.35, e: 107.2 },
];
const FIELDS =
  '{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,events{description,code,iconCategory},startTime,endTime,from,to,length,roadNumbers,probabilityOfOccurrence}}}';

/** TomTom icon category -> our report type (jams are left to the live speed colours). */
const TYPES: Record<number, { type: ReportType; severity: OfficialItem['severity']; title: string; titleEn: string } | undefined> = {
  1: { type: 'accident', severity: 'high', title: 'Tai nạn', titleEn: 'Accident' },
  7: { type: 'construction', severity: 'medium', title: 'Đóng bớt làn đường', titleEn: 'Lane closed' },
  8: { type: 'closure', severity: 'high', title: 'Đường cấm', titleEn: 'Road closed' },
  9: { type: 'construction', severity: 'medium', title: 'Công trình trên đường', titleEn: 'Road works' },
  11: { type: 'flood', severity: 'high', title: 'Ngập nước', titleEn: 'Flooding' },
  14: { type: 'hazard', severity: 'medium', title: 'Xe hỏng trên đường', titleEn: 'Broken-down vehicle' },
};

export const incidentStats = { ok: 0, failed: 0, items: 0, lastAt: 0, lastError: '' };

interface TomtomIncident {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: {
    id?: string;
    iconCategory?: number;
    events?: { description?: string; iconCategory?: number }[];
    startTime?: string | null;
    endTime?: string | null;
    from?: string | null;
    to?: string | null;
    roadNumbers?: string[];
    /** certain | probable | risk_of | improbable */
    probabilityOfOccurrence?: string;
  };
}

const fmtDate = (ts: number) => new Date(ts + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/');

/** TomTom incidentDetails JSON -> feed items inside the city. */
export function parseTomtomIncidents(json: unknown): OfficialItem[] {
  const list = (json as { incidents?: TomtomIncident[] })?.incidents ?? [];
  const out: OfficialItem[] = [];
  for (const inc of list) {
    const p = inc.properties ?? {};
    const kind = TYPES[p.iconCategory ?? -1];
    if (!kind || !p.id) continue;
    // only incidents TomTom considers real now, not "risk of" / "improbable" ones
    if (p.probabilityOfOccurrence && !['certain', 'probable'].includes(p.probabilityOfOccurrence)) continue;
    let line: [number, number][] | null = null;
    let lat: number;
    let lng: number;
    if (inc.geometry?.type === 'LineString' && Array.isArray(inc.geometry.coordinates)) {
      line = (inc.geometry.coordinates as number[][]).filter((c) => c.length >= 2).map(([x, y]) => [y, x] as [number, number]);
      if (line.length < 2) continue;
      [lat, lng] = line[Math.floor(line.length / 2)];
    } else if (inc.geometry?.type === 'Point' && Array.isArray(inc.geometry.coordinates)) {
      [lng, lat] = inc.geometry.coordinates as number[];
    } else continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inRegion(lat, lng)) continue;
    const end = p.endTime ? Date.parse(p.endTime) : NaN;
    // TomTom has no Vietnamese texts: our own title, its English event text kept as detail
    const what = (p.events ?? []).map((e) => e.description).filter(Boolean).join(' · ');
    const road = p.from && p.to ? `${p.from} → ${p.to}` : p.from || p.to || (p.roadNumbers ?? []).join(', ');
    const place = p.from || p.to || road;
    const title = (place ? `${kind.title}: ${place}` : kind.title).slice(0, 120);
    const titleEn = (place ? `${kind.titleEn}: ${place}` : kind.titleEn).slice(0, 120);
    const descEn = [road, Number.isFinite(end) ? `Expected until ${fmtDate(end)}` : '', what, 'Source: TomTom Traffic'].filter(Boolean).join('\n').slice(0, 2000);
    out.push({
      id: `tomtom-${crypto.createHash('sha256').update(p.id).digest('hex').slice(0, 24)}`,
      type: kind.type,
      lat,
      lng,
      line,
      title,
      description: [road, Number.isFinite(end) ? `Dự kiến đến ${fmtDate(end)}` : '', what ? `(${what})` : '', 'Nguồn: TomTom Traffic'].filter(Boolean).join('\n').slice(0, 2000),
      severity: kind.severity,
      expiresAt: Number.isFinite(end) ? end : null,
      i18n: { en: { title: titleEn, description: descEn } },
    });
  }
  return out;
}

/**
 * Self-check against our own data: a closure where TrackerRT users' GPS shows traffic moving normally (> 25 km/h) right
 * now is not a closure – skip it (it comes back on the next sync if the road really is blocked).
 */
function flowsThrough(it: OfficialItem): boolean {
  if (it.type !== 'closure') return false;
  const pts = it.line && it.line.length ? [it.line[0], it.line[Math.floor(it.line.length / 2)], it.line[it.line.length - 1]] : [[it.lat, it.lng] as [number, number]];
  return pts.some(([la, lo]) => traffic.slowTrafficAt(la, lo, 60) === false);
}

/** Fetches current incidents for the city and publishes them; returns how many are on the map. */
export async function syncTomtomIncidents(): Promise<number> {
  if (!tomtomEnabled() || tomtomBudgetLeft() < 400) return 0; // live speeds keep priority on the daily budget
  const items: OfficialItem[] = [];
  for (const b of BOXES) {
    const url =
      `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${encodeURIComponent(config.tomtomKey!)}` +
      `&bbox=${b.w},${b.s},${b.e},${b.n}&fields=${encodeURIComponent(FIELDS)}&language=en-GB&timeValidityFilter=present&categoryFilter=1,7,8,9,11,14`;
    tomtomSpend();
    const res = await fetch(url, { headers: { 'User-Agent': config.userAgent }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) {
      incidentStats.failed++;
      // the key is in the URL: report only the status and TomTom's short error text
      const detail = (await res.text().catch(() => '')).replace(/key=[^&\s"]+/gi, 'key=…').slice(0, 160);
      incidentStats.lastError = `HTTP ${res.status} ${detail}`;
      throw new Error(`TomTom incidents HTTP ${res.status}`);
    }
    items.push(...parseTomtomIncidents(await res.json()).filter((it) => !flowsThrough(it)));
  }
  await publishFeedItems(items, 'tomtom-', 'TomTom Traffic');
  Object.assign(incidentStats, { ok: incidentStats.ok + 1, items: items.length, lastAt: Date.now(), lastError: '' });
  return items.length;
}
