import crypto from 'node:crypto';
import { z } from 'zod';
import { config } from './config.js';
import { bus } from './events.js';
import { AUTO_DECLINED, declinedNote, removedReports } from './moderation/removed.js';
import { inRegion } from './region.js';
import { store } from './store/index.js';
import { REPORT_TYPES, type Report, type ReportType } from './types.js';

/**
 * Official road-works feed (e.g. from the city's Department of Transport or the metro authority, MAUR).
 * There is no public API today, so this reads any GeoJSON FeatureCollection at OFFICIAL_FEED_URL:
 *   properties: { id?, type?: "metro_works" | "construction" | "closure" | …, title, description?, start?, end?, severity? }
 *   geometry:   Point or LineString (lng, lat)
 * Features are published straight to the map (source "official"), updated in place, and expired when they leave the feed.
 */

const Feature = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  geometry: z.object({ type: z.enum(['Point', 'LineString']), coordinates: z.array(z.any()) }),
  properties: z
    .object({
      id: z.union([z.string(), z.number()]).optional(),
      type: z.string().optional(),
      title: z.string().max(200).optional(),
      name: z.string().max(200).optional(),
      description: z.string().max(4000).optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      severity: z.enum(['low', 'medium', 'high']).optional(),
    })
    .passthrough(),
});

export interface OfficialItem {
  id: string;
  type: ReportType;
  lat: number;
  lng: number;
  line: [number, number][] | null;
  title: string;
  description: string;
  severity: Report['severity'];
  expiresAt: number | null;
  /** title / description per language (shown to readers of that language) */
  i18n?: Report['i18n'];
}

/** GeoJSON -> items inside the city (invalid or out-of-area features are skipped). */
export function parseOfficialFeed(json: unknown): OfficialItem[] {
  const feats = (json as { features?: unknown[] })?.features ?? [];
  const out: OfficialItem[] = [];
  for (const raw of feats) {
    const f = Feature.safeParse(raw);
    if (!f.success) continue;
    const p = f.data.properties;
    const type = (p.type && p.type in REPORT_TYPES ? p.type : 'construction') as ReportType;
    let line: [number, number][] | null = null;
    let lat: number;
    let lng: number;
    if (f.data.geometry.type === 'Point') {
      [lng, lat] = f.data.geometry.coordinates as number[];
    } else {
      line = (f.data.geometry.coordinates as number[][]).map(([x, y]) => [y, x] as [number, number]);
      if (line.length < 2) continue;
      [lat, lng] = line[Math.floor(line.length / 2)];
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inRegion(lat, lng)) continue;
    const key = String(p.id ?? f.data.id ?? `${type}:${lat.toFixed(5)},${lng.toFixed(5)}`);
    const end = p.end ? Date.parse(p.end) : NaN;
    out.push({
      id: `official-${crypto.createHash('sha256').update(key).digest('hex').slice(0, 24)}`,
      type,
      lat,
      lng,
      line,
      title: (p.title || p.name || REPORT_TYPES[type].label).slice(0, 120),
      description: (p.description ?? '').slice(0, 2000),
      severity: p.severity ?? 'high',
      expiresAt: Number.isFinite(end) ? end : null,
    });
  }
  return out;
}

export async function syncOfficialFeed(): Promise<number> {
  if (!config.officialFeedUrl) return 0;
  const res = await fetch(config.officialFeedUrl, { headers: { 'User-Agent': config.userAgent }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`official feed HTTP ${res.status}`);
  const items = parseOfficialFeed(await res.json());
  await publishFeedItems(items, 'official-', 'Nguồn chính thức');
  return items.length;
}

const newFeedReport = (now: number) => ({
  deviceId: 'official-feed',
  photos: [],
  photoHashes: [],
  ai: null,
  flags: [],
  upvotes: 0,
  downvotes: 0,
  score: 0,
  reporterLat: null,
  reporterLng: null,
  createdAt: now,
});

/**
 * Publishes the items of one trusted feed (ids start with [prefix]) straight to the map, updating them in place;
 * items of that feed that are no longer listed are finished and expire.
 */
export async function publishFeedItems(items: OfficialItem[], prefix: string, reviewer: string) {
  const now = Date.now();
  const seen = new Set<string>();
  for (const it of items) {
    seen.add(it.id);
    const prev = await store.reports.get(it.id);
    // Declined only because it repeated a removed report: that lapses after 14 days, unlike a moderator's own decision.
    const autoDeclined = prev?.reviewedBy === AUTO_DECLINED;
    // A moderator already decided on this item (declined it, or approved / edited it): their decision stands, the feed
    // never flips it back – a declined closure stays declined even though the source keeps listing it.
    if (prev && !autoDeclined && (prev.status === 'rejected' || (prev.reviewedBy && prev.reviewedBy !== reviewer))) continue;
    // A moderator removed this, or the same thing at the same place under another id, in the last 14 days: it stays off the map.
    const removed = removedReports.matchFeed(it, now);
    if (removed) {
      if (autoDeclined) continue;
      const declined = {
        ...(prev ?? newFeedReport(now)),
        ...it,
        status: 'rejected',
        verifiedBy: null,
        reviewedBy: AUTO_DECLINED,
        reviewNote: declinedNote(removed),
        source: 'official',
        updatedAt: now,
      } as Report;
      if (prev) await store.reports.save(declined);
      else await store.reports.insert(declined);
      bus.emit('report:remove', declined);
      bus.emit('queue:changed');
      continue;
    }
    const status = it.expiresAt !== null && it.expiresAt < now ? 'expired' : 'active';
    // unchanged and still active: nothing to write or broadcast (feeds are polled every 30 minutes)
    if (prev && prev.status === status && prev.title === it.title && prev.description === it.description && prev.expiresAt === it.expiresAt && JSON.stringify(prev.i18n ?? null) === JSON.stringify(it.i18n ?? null)) continue;
    const report: Report = {
      ...(prev ?? newFeedReport(now)),
      ...it,
      status,
      verifiedBy: 'mod',
      reviewedBy: reviewer,
      reviewNote: null,
      source: 'official',
      updatedAt: now,
    } as Report;
    if (prev) await store.reports.save(report);
    else await store.reports.insert(report);
    bus.emit(report.status === 'active' ? 'report:upsert' : 'report:remove', report);
  }
  // Items that disappeared from the feed are finished.
  for (const r of await store.reports.list({ statuses: ['active'], limit: 5000 })) {
    if (r.source === 'official' && r.id.startsWith(prefix) && !seen.has(r.id)) {
      const done = { ...r, status: 'expired' as const, updatedAt: now };
      await store.reports.save(done);
      bus.emit('report:remove', done);
    }
  }
}
