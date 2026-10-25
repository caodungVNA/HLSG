import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOfficialFeed } from '../src/official.ts';

test('official works feed: GeoJSON points and lines inside the city become map items; junk and outside items are skipped', () => {
  const items = parseOfficialFeed({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'Point', coordinates: [106.7009, 10.7769] }, properties: { id: 'ga-ben-thanh', type: 'metro_works', title: 'Rào chắn ga Bến Thành', end: '2027-01-31T00:00:00+07:00' } },
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [[106.66, 10.76], [106.67, 10.765]] }, properties: { title: 'Thi công cống', type: 'unknown-type' } },
      { type: 'Feature', geometry: { type: 'Point', coordinates: [105.85, 21.03] }, properties: { title: 'Hà Nội – ngoài khu vực' } },
      { type: 'Feature', geometry: { type: 'Polygon', coordinates: [] }, properties: {} },
    ],
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].type, 'metro_works');
  assert.equal(items[0].expiresAt, Date.parse('2027-01-31T00:00:00+07:00'));
  assert.match(items[0].id, /^official-[0-9a-f]{24}$/);
  assert.equal(items[1].type, 'construction', 'unknown types fall back to construction');
  assert.deepEqual(items[1].line?.[0], [10.76, 106.66], 'GeoJSON lng,lat converted to lat,lng');
  assert.equal(parseOfficialFeed({ features: [{ geometry: { type: 'Point', coordinates: [106.7009, 10.7769] }, properties: { id: 'ga-ben-thanh' } }] })[0].id, items[0].id, 'stable ids: re-syncs update in place');
});

test('TomTom incidents: closures and road works inside the city become map items with their end date; jams are skipped', async () => {
  const { parseTomtomIncidents } = await import('../src/incidents.ts');
  const items = parseTomtomIncidents({
    incidents: [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [[106.6533, 10.8016], [106.6541, 10.8031], [106.6549, 10.8046]] },
        properties: { id: 'abc', iconCategory: 8, events: [{ description: 'Đường bị đóng', iconCategory: 8 }], endTime: '2029-12-31T00:00:00Z', from: 'Cộng Hòa', to: 'Phạm Văn Bạch' },
      },
      { geometry: { type: 'Point', coordinates: [106.7, 10.77] }, properties: { id: 'jam', iconCategory: 6 } },
      { geometry: { type: 'Point', coordinates: [105.85, 21.03] }, properties: { id: 'hanoi', iconCategory: 9 } },
    ],
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].type, 'closure');
  assert.match(items[0].id, /^tomtom-[0-9a-f]{24}$/);
  assert.equal(items[0].line?.length, 3);
  assert.equal(items[0].expiresAt, Date.parse('2029-12-31T00:00:00Z'));
  assert.match(items[0].description, /Cộng Hòa → Phạm Văn Bạch/);
  assert.match(items[0].title, /^Đường cấm/);
  assert.match(items[0].i18n?.en?.title ?? '', /^Road closed/);
});

test('feed sync: an item a moderator declined stays declined when the source lists it again', async () => {
  const { publishFeedItems } = await import('../src/official.ts');
  const { initStore, store } = await import('../src/store/index.ts');
  await initStore();
  const item = { id: 'tomtom-test-declined', type: 'closure' as const, lat: 10.77, lng: 106.7, line: null, title: 'Đường cấm: Test', description: 'x', severity: 'high' as const, expiresAt: null };
  await publishFeedItems([item], 'tomtom-', 'TomTom Traffic');
  const r = (await store.reports.get(item.id))!;
  assert.equal(r.status, 'active');
  await store.reports.save({ ...r, status: 'rejected', reviewedBy: 'mod-a' });
  await publishFeedItems([{ ...item, title: 'Đường cấm: Test (cập nhật)' }], 'tomtom-', 'TomTom Traffic');
  const after = (await store.reports.get(item.id))!;
  assert.equal(after.status, 'rejected');
  assert.equal(after.title, 'Đường cấm: Test');
});
