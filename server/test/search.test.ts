import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanAddress, cleanQuery, expandAcronyms, indexForTests, learnPlaces, normalize, parseHouseNumber, searchPlaces, searchPlacesInfo } from '../src/search.ts';

indexForTests([
  { name: 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh', alt: ['Ho Chi Minh City University of Education'], kind: 'university', lat: 10.7616, lng: 106.6827 },
  { name: 'Trường Đại học Khoa học Tự nhiên', kind: 'university', lat: 10.7626, lng: 106.6822 },
  { name: 'Trường Đại học Bách khoa', kind: 'university', lat: 10.7724, lng: 106.6579 },
  { name: 'Bệnh viện Chợ Rẫy', kind: 'hospital', lat: 10.7577, lng: 106.6597 },
  { name: 'Quán cà phê Sư Phạm', kind: 'cafe', lat: 10.8, lng: 106.7 },
  { name: 'Nguyễn Văn Cừ', kind: 'street', lat: 10.7600, lng: 106.6830 },
  { name: 'Nguyễn Văn Cừ', kind: 'street', lat: 10.8400, lng: 106.6200 },
  { name: 'Lê Lợi', kind: 'street', lat: 10.7730, lng: 106.6990 },
  { name: 'Chợ Quán', kind: 'suburb', lat: 10.7605, lng: 106.6835 },
  { name: 'Phường 4', kind: 'suburb', lat: 10.7606, lng: 106.6836 },
  { name: 'Quận 5', kind: 'suburb', lat: 10.7555, lng: 106.6667 },
  { name: 'Bến Thành', kind: 'suburb', lat: 10.7735, lng: 106.6985 },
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
  assert.match(r[0].address, /Phường Chợ Quán/, 'the new (2025) ward tells same-name streets apart');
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

test('abolished districts and numbered wards never show up (2025 city map)', () => {
  assert.equal(searchPlaces('quận 5').some((p) => p.name === 'Quận 5'), false);
  assert.equal(searchPlaces('phường 4').some((p) => p.name === 'Phường 4'), false);
  assert.equal(cleanAddress('280 Đường An Dương Vương 5'), '280 Đường An Dương Vương');
  assert.equal(cleanAddress('12 Lê Lợi, Phường 4, Quận 1, TP.HCM'), '12 Lê Lợi');
  assert.equal(cleanAddress('15 Phan Văn Trị, Quận Bình Thạnh'), '15 Phan Văn Trị');
  assert.equal(cleanAddress('91 Đường 3 Tháng 2'), '91 Đường 3 Tháng 2', 'a number that is part of the street name stays');
});

test('campuses of one school are listed together, main campus first', () => {
  indexForTests([
    { name: 'Trường Đại học Kinh tế - cơ sở B', kind: 'university', lat: 10.761, lng: 106.668 },
    { name: 'Quán Kinh tế', kind: 'cafe', lat: 10.7627, lng: 106.6823 },
    { name: 'Trường Đại học Kinh tế', kind: 'university', lat: 10.783, lng: 106.695 },
    { name: 'Trường Đại học Kinh tế (cơ sở 2)', kind: 'university', lat: 10.79, lng: 106.7 },
  ]);
  const names = searchPlaces('dai hoc kinh te', { lat: 10.7626, lng: 106.6822 }).map((p) => p.name);
  assert.deepEqual(names.slice(0, 3), ['Trường Đại học Kinh tế', 'Trường Đại học Kinh tế - cơ sở B', 'Trường Đại học Kinh tế (cơ sở 2)']);
});

test('words side by side beat the same words scattered far away; date streets; places learned online', () => {
  const near = { lat: 10.7626, lng: 106.6822 };
  indexForTests([
    { name: 'Chợ Bến Thành', kind: 'marketplace', lat: 10.7725, lng: 106.698 },
    { name: 'Quán cà phê Bến Súc - Chợ - Thanh Tuyền', kind: 'cafe', lat: 11.25, lng: 106.45 },
    { name: 'Đường 3 Tháng 2', kind: 'street', lat: 10.765, lng: 106.68 },
    { name: 'Bệnh viện Đa khoa Sài Gòn', kind: 'hospital', lat: 10.772, lng: 106.697 },
  ]);
  const ben = searchPlacesInfo('cho ben thanh', near);
  assert.deepEqual(ben.places.map((p) => p.name), ['Chợ Bến Thành'], 'the scattered match 60 km away is dropped');
  assert.equal(ben.phrase, true, 'a side-by-side match is a confident offline answer');
  assert.equal(searchPlaces('3/2', near)[0]?.name, 'Đường 3 Tháng 2', '"3/2" is the street, not house number 3');
  assert.equal(searchPlaces('bvdk sai gon', near)[0]?.name, 'Bệnh viện Đa khoa Sài Gòn');
  assert.equal(searchPlacesInfo('227 Nguyễn Văn Cừ').house, true);

  assert.equal(searchPlaces('pizza 4ps').length, 0);
  assert.equal(learnPlaces([{ name: "Pizza 4P's Bến Thành", address: '8 Thủ Khoa Huân', lat: 10.7735, lng: 106.6985 }]), true);
  assert.equal(searchPlaces('pizza 4ps')[0]?.name, "Pizza 4P's Bến Thành", 'found online once, then offline');
  assert.equal(learnPlaces([{ name: "Pizza 4P's Bến Thành", address: '', lat: 10.7736, lng: 106.6986 }]), false, 'not stored twice');
});

test('acronyms: known ones are spelled out, guessed ones need two places to agree, old districts are ignored', () => {
  indexForTests([
    { name: 'Chung cư Hoàng Anh Gia Lai 1', kind: 'building', lat: 10.745, lng: 106.705 },
    { name: 'Chung cư Hoàng Anh Gia Lai 3', kind: 'building', lat: 10.74, lng: 106.7 },
    { name: 'Hummus And Grill Lebanese', kind: 'restaurant', lat: 10.77, lng: 106.69 },
    { name: 'Siêu thị Mini Ngọc Sương', kind: 'shop', lat: 10.76, lng: 106.68 },
    { name: 'Lê Lợi', kind: 'street', lat: 10.7733, lng: 106.6989 },
  ]);
  assert.equal(expandAcronyms('chung cư hagl 2'), 'chung cư hoang anh gia lai 2', 'curated acronym');
  assert.equal(expandAcronyms('cc pmh'), 'chung cu phu my hung');
  assert.equal(expandAcronyms('stmns'), null, 'a single place with those initials is not a reliable spelling');
  assert.ok(searchPlaces('chung cu hagl').some((p) => p.name.startsWith('Chung cư Hoàng Anh Gia Lai')), 'acronym finds the places offline');
  assert.equal(searchPlaces('12 Lê Lợi, Phường 4, Quận 1')[0]?.name, '12 Lê Lợi', 'abolished ward/district words do not block the match');
});

test('a ward written after the street picks the right stretch and is shown as typed', () => {
  indexForTests([
    { name: 'Chánh Hưng', kind: 'suburb', lat: 10.7495, lng: 106.6875 },
    { name: 'Vĩnh Hội', kind: 'suburb', lat: 10.7535, lng: 106.6985 },
    { name: 'Phú Mỹ', kind: 'suburb', lat: 10.71, lng: 106.73 },
    { name: 'Dương Bá Trạc', kind: 'street', lat: 10.7493, lng: 106.6881 },
    { name: 'Dương Bá Trạc', kind: 'street', lat: 10.712, lng: 106.731 },
  ]);
  for (const q of ['522 dương bá trạc chánh hưng', '522 Dương Bá Trạc, P. Chánh Hưng', '522 duong ba trac phuong chanh hung']) {
    const r = searchPlaces(q);
    assert.equal(r[0]?.name, '522 Dương Bá Trạc', q);
    assert.match(r[0]!.address, /Phường Chánh Hưng/, q);
    assert.ok(Math.abs(r[0]!.lat - 10.7493) < 0.001, `${q}: the Chánh Hưng stretch`);
  }
});

test('spelling variants and query clean-up: sĩ = sỹ, "huyện" inside a name stays, numbered districts go', () => {
  indexForTests([
    { name: 'Nhà thờ Huyện Sỹ', kind: 'place_of_worship', lat: 10.768, lng: 106.687 },
    { name: 'Nhà thờ Đức Bà Sài Gòn', kind: 'place_of_worship', lat: 10.7798, lng: 106.699 },
  ]);
  assert.equal(searchPlaces('nhà thờ huyện sĩ')[0]?.name, 'Nhà thờ Huyện Sỹ');
  assert.equal(searchPlaces('nha tho huyen sy')[0]?.name, 'Nhà thờ Huyện Sỹ');
  assert.equal(cleanQuery('12 Lê Lợi Quận 1'), '12 Lê Lợi');
  assert.equal(cleanQuery('chợ Bình Điền, Huyện Bình Chánh'), 'chợ Bình Điền');
  assert.equal(cleanQuery('nhà thờ huyện sĩ'), 'nhà thờ huyện sĩ');
});

test('an old district that is part of a name is kept ("Bệnh viện Quận 8")', () => {
  indexForTests([
    { name: 'Bệnh viện Quận 8', kind: 'hospital', lat: 10.74, lng: 106.66 },
    { name: 'Bệnh viện Chợ Rẫy', kind: 'hospital', lat: 10.7577, lng: 106.6597 },
    { name: 'Lê Lợi', kind: 'street', lat: 10.7733, lng: 106.6989 },
  ]);
  assert.equal(searchPlaces('bệnh viện quận 8')[0]?.name, 'Bệnh viện Quận 8');
  assert.equal(searchPlaces('12 Lê Lợi Quận 1')[0]?.name, '12 Lê Lợi', 'addresses still drop the old district');
});
