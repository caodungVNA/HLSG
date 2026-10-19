import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexForTests, normalize, searchPlaces } from '../src/search.ts';

indexForTests([
  { name: 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh', alt: ['Ho Chi Minh City University of Education'], kind: 'university', lat: 10.7616, lng: 106.6827 },
  { name: 'Trường Đại học Khoa học Tự nhiên', kind: 'university', lat: 10.7626, lng: 106.6822 },
  { name: 'Trường Đại học Bách khoa', kind: 'university', lat: 10.7724, lng: 106.6579 },
  { name: 'Bệnh viện Chợ Rẫy', kind: 'hospital', lat: 10.7577, lng: 106.6597 },
  { name: 'Quán cà phê Sư Phạm', kind: 'cafe', lat: 10.8, lng: 106.7 },
  { name: 'Nguyễn Văn Cừ', kind: 'street', lat: 10.7600, lng: 106.6830 },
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
