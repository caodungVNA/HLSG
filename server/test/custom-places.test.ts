import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexForTests, searchPlaces, setCustomPlaces } from '../src/search.ts';

test('places added by moderators are searchable at once and ranked first', () => {
  indexForTests([{ name: 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh', kind: 'university', lat: 10.7612, lng: 106.6822 }]);
  setCustomPlaces([{ id: 'p1', name: 'Trường Đại học Sư phạm TP.HCM – Cơ sở 3', alt: ['HCMUE cơ sở 3'], address: 'Phường Mẫu', lat: 10.77, lng: 106.65 }]);
  const r = searchPlaces('hcmue co so 3');
  assert.equal(r[0].name, 'Trường Đại học Sư phạm TP.HCM – Cơ sở 3');
  assert.equal(r[0].source, 'trackerrt');
  setCustomPlaces([]);
  assert.equal(searchPlaces('hcmue co so 3').some((p) => p.source === 'trackerrt'), false, 'removed places disappear');
});
