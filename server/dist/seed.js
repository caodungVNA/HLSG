/**
 * Demo data for local testing: a few clearly-labelled sample alerts in central Ho Chi Minh City.
 * Every item is titled "[DEMO]" and stored with source='seed' so it is never mistaken for real reports.
 * Usage: npm run seed:demo   (remove with: npm run seed:demo -- --clear)
 */
import crypto from 'node:crypto';
import { initStore, store } from './store/index.js';
import { REPORT_TYPES } from './types.js';
const clear = process.argv.includes('--clear');
await initStore();
for (const r of await store.reports.list({ limit: 2000 }))
    if (r.source === 'seed')
        await store.reports.delete(r.id);
if (clear) {
    console.log('Demo data removed.');
    await store.close();
    process.exit(0);
}
const now = Date.now();
const samples = [
    {
        type: 'metro_works',
        lat: 10.7752,
        lng: 106.6905,
        title: '[DEMO] Rào chắn thi công metro – thu hẹp làn đường',
        line: [
            [10.7741, 106.6918],
            [10.7752, 106.6905],
            [10.7764, 106.6891],
        ],
        severity: 'high',
    },
    { type: 'construction', lat: 10.7819, lng: 106.6957, title: '[DEMO] Công trình chiếm 1 làn', severity: 'medium' },
    { type: 'jam', lat: 10.7727, lng: 106.698, title: '[DEMO] Kẹt xe giờ cao điểm', severity: 'medium' },
    { type: 'flood', lat: 10.7868, lng: 106.6829, title: '[DEMO] Ngập sau mưa lớn', severity: 'low' },
];
for (const s of samples) {
    const meta = REPORT_TYPES[s.type];
    const r = {
        id: crypto.randomUUID(),
        deviceId: 'seed-demo',
        type: s.type,
        lat: s.lat,
        lng: s.lng,
        line: s.line ?? null,
        title: s.title,
        description: 'Dữ liệu mẫu để thử nghiệm / sample data for testing',
        photos: [],
        photoHashes: [],
        severity: s.severity ?? 'medium',
        status: 'active',
        verifiedBy: 'mod',
        ai: null,
        flags: [],
        upvotes: 0,
        downvotes: 0,
        score: 0,
        reporterLat: null,
        reporterLng: null,
        createdAt: now,
        updatedAt: now,
        expiresAt: meta.ttlHours ? now + meta.ttlHours * 3_600_000 : null,
        reviewedBy: 'seed',
        reviewNote: null,
        source: 'seed',
    };
    await store.reports.insert(r);
}
console.log(`Inserted ${samples.length} demo alerts (titles start with [DEMO]).`);
await store.close();
//# sourceMappingURL=seed.js.map