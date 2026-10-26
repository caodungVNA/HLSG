import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexForTests, searchPlaces } from '../src/search.ts';
import { store } from '../src/store/index.ts';

test('users suggest a missing place; it is searchable only after a moderator approves it', async () => {
  await store.init();
  const { decideSuggestion, eraseSuggestions, pendingSuggestions, readSuggestions, suggestPlace, SuggestionError } = await import('../src/place-suggestions.ts');
  indexForTests([{ name: 'Chợ Bến Thành', kind: 'marketplace', lat: 10.7725, lng: 106.698 }]);

  const s = await suggestPlace('dev-a', { name: 'Cà phê Mộc Lá', address: '12 Lê Lợi', lat: 10.7731, lng: 106.7005 });
  assert.equal(s.status, 'pending');
  assert.equal(searchPlaces('moc la').length, 0, 'not searchable while waiting');
  assert.equal(await pendingSuggestions(), 1);

  // the same place twice is refused; a name already on the map nearby is flagged for the moderator
  await assert.rejects(suggestPlace('dev-b', { name: 'cà phê mộc lá', lat: 10.7732, lng: 106.7006 }), SuggestionError);
  const dup = await suggestPlace('dev-b', { name: 'Chợ Bến Thành', lat: 10.7726, lng: 106.6981 });
  assert.equal(dup.duplicateOf, 'Chợ Bến Thành');

  const r = await decideSuggestion(s.id, 'mod1', 'approve', { name: 'Cà phê Mộc Lá – Lê Lợi' });
  assert.equal(r.place?.name, 'Cà phê Mộc Lá – Lê Lợi');
  assert.equal(searchPlaces('moc la')[0]?.name, 'Cà phê Mộc Lá – Lê Lợi', 'found at once, no index rebuild');
  await assert.rejects(decideSuggestion(s.id, 'mod1', 'reject'), SuggestionError, 'decided once');

  await decideSuggestion(dup.id, 'mod1', 'reject');
  assert.equal(await pendingSuggestions(), 0);

  // "delete my data": waiting suggestions go; approved places stay on the map without the device id
  const waiting = await suggestPlace('dev-a', { name: 'Tiệm sửa xe Hai Lúa', lat: 10.78, lng: 106.69 });
  assert.equal(await eraseSuggestions('dev-a'), 1);
  const left = await readSuggestions();
  assert.equal(left.some((x) => x.id === waiting.id), false);
  assert.equal(left.find((x) => x.id === s.id)?.deviceId, '');
});
