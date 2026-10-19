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
