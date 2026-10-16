import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inRegion, regionForClients } from '../src/region.ts';

// Ho Chi Minh City after the 1 July 2025 merger (former HCMC + Binh Duong + Ba Ria–Vung Tau).
const inside: [string, number, number][] = [
  ['Bến Thành (Q.1 cũ)', 10.7725, 106.698],
  ['Thủ Dầu Một (Bình Dương cũ)', 10.9804, 106.6519],
  ['Dĩ An (Bình Dương cũ)', 10.906, 106.769],
  ['Vũng Tàu (BR-VT cũ)', 10.346, 107.0843],
  ['Bà Rịa (BR-VT cũ)', 10.4963, 107.1685],
  ['Côn Đảo', 8.6833, 106.6083],
  ['Cần Giờ', 10.411, 106.953],
  ['Củ Chi', 10.973, 106.493],
];
const outside: [string, number, number][] = [
  ['Biên Hòa (Đồng Nai)', 10.945, 106.824],
  ['Tân An (Tây Ninh mới)', 10.535, 106.413],
  ['Hà Nội', 21.028, 105.854],
  ['Đà Lạt', 11.94, 108.458],
];

test('points inside the merged Ho Chi Minh City are accepted', () => {
  for (const [name, lat, lng] of inside) assert.equal(inRegion(lat, lng), true, name);
});

test('points outside the city are rejected', () => {
  for (const [name, lat, lng] of outside) assert.equal(inRegion(lat, lng), false, name);
});

test('client payload has a usable outline and bbox', () => {
  const r = regionForClients();
  assert.ok(r.outline[0].length > 50);
  assert.ok(r.bbox.s < 9 && r.bbox.n > 11.4, 'bbox spans Con Dao to northern former Binh Duong');
});
