import crypto from 'node:crypto';
import { z } from 'zod';
import { config } from './config.js';
import { bus } from './events.js';
import { inRegion } from './region.js';
import { store } from './store/index.js';
import { REPORT_TYPES } from './types.js';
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
/** GeoJSON -> items inside the city (invalid or out-of-area features are skipped). */
export function parseOfficialFeed(json) {
    const feats = json?.features ?? [];
    const out = [];
    for (const raw of feats) {
        const f = Feature.safeParse(raw);
        if (!f.success)
            continue;
        const p = f.data.properties;
        const type = (p.type && p.type in REPORT_TYPES ? p.type : 'construction');
        let line = null;
        let lat;
        let lng;
        if (f.data.geometry.type === 'Point') {
            [lng, lat] = f.data.geometry.coordinates;
        }
        else {
            line = f.data.geometry.coordinates.map(([x, y]) => [y, x]);
            if (line.length < 2)
                continue;
            [lat, lng] = line[Math.floor(line.length / 2)];
        }
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inRegion(lat, lng))
            continue;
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
export async function syncOfficialFeed() {
    if (!config.officialFeedUrl)
        return 0;
    const res = await fetch(config.officialFeedUrl, { headers: { 'User-Agent': config.userAgent }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok)
        throw new Error(`official feed HTTP ${res.status}`);
    const items = parseOfficialFeed(await res.json());
    await publishFeedItems(items, 'official-', 'Nguồn chính thức');
    return items.length;
}
/**
 * Publishes the items of one trusted feed (ids start with [prefix]) straight to the map, updating them in place;
 * items of that feed that are no longer listed are finished and expire.
 */
export async function publishFeedItems(items, prefix, reviewer) {
    const now = Date.now();
    const seen = new Set();
    for (const it of items) {
        seen.add(it.id);
        const prev = await store.reports.get(it.id);
        const status = it.expiresAt !== null && it.expiresAt < now ? 'expired' : 'active';
        // unchanged and still active: nothing to write or broadcast (feeds are polled every 30 minutes)
        if (prev && prev.status === status && prev.title === it.title && prev.description === it.description && prev.expiresAt === it.expiresAt)
            continue;
        const report = {
            ...(prev ?? {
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
            }),
            ...it,
            status,
            verifiedBy: 'mod',
            reviewedBy: reviewer,
            reviewNote: null,
            source: 'official',
            updatedAt: now,
        };
        if (prev)
            await store.reports.save(report);
        else
            await store.reports.insert(report);
        bus.emit(report.status === 'active' ? 'report:upsert' : 'report:remove', report);
    }
    // Items that disappeared from the feed are finished.
    for (const r of await store.reports.list({ statuses: ['active'], limit: 5000 })) {
        if (r.source === 'official' && r.id.startsWith(prefix) && !seen.has(r.id)) {
            const done = { ...r, status: 'expired', updatedAt: now };
            await store.reports.save(done);
            bus.emit('report:remove', done);
        }
    }
}
//# sourceMappingURL=official.js.map