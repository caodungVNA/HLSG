import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexForTests, normalize, parseHouseNumber, searchPlaces } from '../src/search.ts';

indexForTests([
  { name: 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh', alt: ['Ho Chi Minh City University of Education'], kind: 'university', lat: 10.7616, lng: 106.6827 },
  { name: 'Trường Đại học Khoa học Tự nhiên', kind: 'university', lat: 10.7626, lng: 106.6822 },
  { name: 'Trường Đại học Bách khoa', kind: 'university', lat: 10.7724, lng: 106.6579 },
  { name: 'Bệnh viện Chợ Rẫy', kind: 'hospital', lat: 10.7577, lng: 106.6597 },
  { name: 'Quán cà phê Sư Phạm', kind: 'cafe', lat: 10.8, lng: 106.7 },
  { name: 'Nguyễn Văn Cừ', kind: 'street', lat: 10.7600, lng: 106.6830 },
  { name: 'Nguyễn Văn Cừ', kind: 'street', lat: 10.8400, lng: 106.6200 },
  { name: 'Lê Lợi', kind: 'street', lat: 10.7730, lng: 106.6990 },
  { name: 'Phường 4', kind: 'suburb', lat: 10.7605, lng: 106.6835 },
  { name: 'Phường Bến Thành', kind: 'suburb', lat: 10.7735, lng: 106.6985 },
  { name: 'Sân bay Quốc tế Tân Sơn Nhất', kind: 'aerodrome', lat: 10.8188, lng: 106.6519 },
]);

const first = (q: string) => searchPlaces(q)[0]?.name;

test('normalize removes Vietnamese diacritics and punctuation', () => {
  assert.equal(normalize('Trường Đại học Sư phạm TP. HCM'), 'truong dai hoc su pham tp hcm');
});

test('abbreviations, acronyms and missing diacritics all find the right place', () => {
  assert.equal(first('HCMUE'), 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh');
  assert.equal(first('ĐH SP TP. HCM'), 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh');
  assert.equal(first('dh su pham'), 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh');
  assert.equal(first('KHTN'), 'Trường Đại học Khoa học Tự nhiên');
  assert.equal(first('HCMUT'), 'Trường Đại học Bách khoa');
  assert.equal(first('bv cho ray'), 'Bệnh viện Chợ Rẫy');
  assert.equal(first('san bay tsn'), 'Sân bay Quốc tế Tân Sơn Nhất');
  assert.equal(first('nguyen van c'), 'Nguyễn Văn Cừ', 'last word matches as a prefix while typing');
  assert.equal(searchPlaces('xyz không tồn tại').length, 0);
});

test('house numbers: "227 Nguyễn Văn Cừ" predicts the address on each matching street, nearest first', () => {
  assert.deepEqual(parseHouseNumber('227 Nguyễn Văn Cừ'), { number: '227', rest: 'Nguyễn Văn Cừ' });
  assert.deepEqual(parseHouseNumber('số 12/3A đường Lê Lợi'), { number: '12/3A', rest: 'Lê Lợi' });
  assert.equal(parseHouseNumber('Lê Lợi'), null);
  const r = searchPlaces('227 nguyen van cu', { lat: 10.761, lng: 106.684 });
  assert.equal(r[0].name, '227 Nguyễn Văn Cừ');
  assert.equal(r[0].source, 'osm-house');
  assert.match(r[0].address, /Phường 4/, 'the ward tells same-name streets apart');
  assert.equal(r.filter((p) => p.source === 'osm-house').length, 2, 'one suggestion per part of the city');
  assert.equal(searchPlaces('227 Nguyễn Văn Cừ, Quận 5', { lat: 10.761, lng: 106.684 })[0].name, '227 Nguyễn Văn Cừ', 'ward / district after a comma is ignored');
});

test('only a house number: suggests it on the closest streets', () => {
  const r = searchPlaces('45', { lat: 10.7731, lng: 106.6991 });
  assert.equal(r[0].name, '45 Lê Lợi');
  assert.equal(searchPlaces('45').filter((p) => p.source === 'osm-house').length, 0, 'no position, no guess');
});

test('longer queries still match when one word is extra or misspelled', () => {
  assert.equal(first('benh vien cho ray quan 5'), 'Bệnh viện Chợ Rẫy');
});
