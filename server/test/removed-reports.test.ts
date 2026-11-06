import './setup.ts';
import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { reportMatches } from '../src/moderation/find.ts';
import { AUTO_DECLINED, removedReports } from '../src/moderation/removed.ts';
import { submitReport } from '../src/moderation/pipeline.ts';
import { publishFeedItems, type OfficialItem } from '../src/official.ts';
import { initStore, store } from '../src/store/index.ts';
import type { Report } from '../src/types.ts';

const DAY = 86_400_000;
const realNow = Date.now;
/** Moves the clock while a piece of the test runs. */
async function at<T>(daysLater: number, run: () => Promise<T>): Promise<T> {
  const t = realNow() + daysLater * DAY;
  Date.now = () => t;
  try {
    return await run();
  } finally {
    Date.now = realNow;
  }
}

let n = 0;
/** A place of its own for each test, far enough from the others. */
function spot() {
  n++;
  return { lat: 10.7 + n * 0.01, lng: 106.65 + n * 0.01 };
}
const item = (id: string, p: { lat: number; lng: number }, extra: Partial<OfficialItem> = {}): OfficialItem => ({
  id,
  type: 'construction',
  lat: p.lat,
  lng: p.lng,
  line: null,
  title: 'Công trình trên đường: Trần Hưng Đạo',
  description: 'Nguồn: TomTom Traffic',
  severity: 'medium',
  expiresAt: null,
  ...extra,
});
const sync = (...items: OfficialItem[]) => publishFeedItems(items, 'test-feed-', 'TomTom Traffic');
const status = async (id: string) => (await store.reports.get(id))?.status ?? null;

/** What the delete button does on the server. */
async function remove(id: string) {
  const r = (await store.reports.get(id))!;
  await store.reports.delete(id);
  await removedReports.remember(r, 'mod');
}

before(async () => {
  await initStore();
});
beforeEach(async () => {
  await removedReports.load();
});

test('a removed report that the feed lists again stays off the map, declined with the reason', async () => {
  const p = spot();
  const id = `test-feed-${n}`;
  await sync(item(id, p));
  assert.equal(await status(id), 'active');
  await remove(id);
  assert.equal(await store.reports.get(id), null);
  await sync(item(id, p));
  const again = (await store.reports.get(id))!;
  assert.equal(again.status, 'rejected', 'not back on the map');
  assert.equal(again.reviewedBy, AUTO_DECLINED);
  assert.match(again.reviewNote ?? '', /trùng báo cáo đã gỡ/);
});

test('the same road works reissued under a new id are recognised too', async () => {
  const p = spot();
  const a = `test-feed-${n}-a`;
  const b = `test-feed-${n}-b`;
  await sync(item(a, p));
  await remove(a);
  await sync(item(b, { lat: p.lat + 0.0001, lng: p.lng + 0.0001 }));
  assert.equal(await status(b), 'rejected', 'about 15 m away: the same place');
});

test('a line reissued a little longer is the same road works; another stretch of the street is not', async () => {
  const p = spot();
  const line = (from: number, to: number) => Array.from({ length: 9 }, (_, i) => [p.lat, p.lng + from + ((to - from) * i) / 8] as [number, number]);
  const a = `test-feed-${n}-a`;
  await sync(item(a, p, { line: line(0, 0.004) }));
  await remove(a);
  const longer = `test-feed-${n}-b`;
  await sync(item(longer, { lat: p.lat, lng: p.lng + 0.002 }, { line: line(-0.001, 0.005) }));
  assert.equal(await status(longer), 'rejected');
  const elsewhere = `test-feed-${n}-c`;
  await sync(item(elsewhere, { lat: p.lat, lng: p.lng + 0.012 }, { line: line(0.01, 0.014) }));
  assert.equal(await status(elsewhere), 'active');
});

test('something else nearby still shows: another kind of report, or another place', async () => {
  const p = spot();
  const a = `test-feed-${n}-a`;
  await sync(item(a, p));
  await remove(a);
  const otherKind = `test-feed-${n}-b`;
  await sync(item(otherKind, p, { type: 'accident', title: 'Tai nạn' }));
  assert.equal(await status(otherKind), 'active', 'an accident where road works were removed is news');
  const farther = `test-feed-${n}-c`;
  await sync(item(farther, { lat: p.lat + 0.002, lng: p.lng }));
  assert.equal(await status(farther), 'active', 'about 220 m away is another place');
});

test('it stays declined through the 14 days without rewriting anything, and comes back after them', async () => {
  const p = spot();
  const id = `test-feed-${n}`;
  await sync(item(id, p));
  await remove(id);
  await sync(item(id, p));
  const first = (await store.reports.get(id))!;
  await at(13, () => sync(item(id, p)));
  const later = (await store.reports.get(id))!;
  assert.equal(later.status, 'rejected', 'day 13: still declined');
  assert.equal(later.updatedAt, first.updatedAt, 'and left alone, polled every 30 minutes');
  await at(15, () => sync(item(id, p)));
  const back = (await store.reports.get(id))!;
  assert.equal(back.status, 'active', 'day 15: the road works are still listed, so they are news again');
  assert.equal(back.reviewedBy, 'TomTom Traffic');
  assert.equal(back.reviewNote, null);
});

test('a moderator who declined by hand is not overruled when the 14 days run out', async () => {
  const p = spot();
  const id = `test-feed-${n}`;
  await sync(item(id, p));
  const r = (await store.reports.get(id))!;
  const declined: Report = { ...r, status: 'rejected', reviewedBy: 'mod' };
  await store.reports.save(declined);
  await at(30, () => sync(item(id, p)));
  assert.equal(await status(id), 'rejected');
});

test('approving a repeat lifts it: the feed may show it, and anything else at that spot, again', async () => {
  const p = spot();
  const a = `test-feed-${n}-a`;
  await sync(item(a, p));
  await remove(a);
  await sync(item(a, p));
  assert.equal(await status(a), 'rejected');
  await removedReports.forget((await store.reports.get(a))!);
  const b = `test-feed-${n}-b`;
  await sync(item(b, p));
  assert.equal(await status(b), 'active');
});

test('a removed report is remembered across a restart', async () => {
  const p = spot();
  const a = `test-feed-${n}-a`;
  await sync(item(a, p));
  await remove(a);
  await removedReports.load();
  const b = `test-feed-${n}-b`;
  await sync(item(b, p));
  assert.equal(await status(b), 'rejected');
  // and forgotten once its days are over
  await at(15, () => removedReports.load());
  assert.equal(removedReports.matchFeed(item(`test-feed-${n}-c`, p), realNow() + 15 * DAY), null);
});

const device = (id: string) => ({ id, trust: 0.6, banned: false }) as Parameters<typeof submitReport>[0];

test('the same person sending a removed report again is declined; somebody else goes through the normal review', async () => {
  const p = spot();
  const input = { type: 'hazard' as const, lat: p.lat, lng: p.lng, title: 'Hố trên đường' };
  const first = (await submitReport(device(`dev-${n}-a`), input, [])).report as Report;
  await store.reports.delete(first.id);
  await removedReports.remember(first, 'mod');
  const again = (await submitReport(device(`dev-${n}-a`), input, [])).report as Report;
  assert.equal(again.status, 'rejected');
  assert.equal(again.reviewedBy, AUTO_DECLINED);
  const other = (await submitReport(device(`dev-${n}-b`), input, [])).report as Report;
  assert.notEqual(other.reviewedBy, AUTO_DECLINED, 'the road may really be blocked this time');
  assert.equal(await at(15, async () => removedReports.matchDevice(`dev-${n}-a`, { ...first })), null, 'and after 14 days it is a new report');
  // the review of the other person's report runs in the background: let it finish before the store closes
  await new Promise((r) => setTimeout(r, 50));
});

const sample = {
  id: 'tomtom-abc123',
  type: 'construction',
  title: 'Công trình trên đường: Trần Hưng Đạo',
  description: 'Nguồn: TomTom Traffic',
  i18n: { en: { title: 'Road works: Tran Hung Dao' } },
  deviceId: 'official-feed',
  reviewNote: null,
  reviewedBy: 'TomTom Traffic',
} as unknown as Report;

test('search: every word, with or without Vietnamese marks, across the texts, the kind, the id and the sender', () => {
  for (const q of ['Trần Hưng Đạo', 'tran hung dao', 'TRAN  HUNG', 'dao tran', 'road works', 'cong trinh', 'construction', 'abc123', 'tomtom', 'official-feed']) {
    assert.equal(reportMatches(sample, q), true, q);
  }
  for (const q of ['Nguyễn Huệ', 'tran nguyen', 'xyz']) assert.equal(reportMatches(sample, q), false, q);
  assert.equal(reportMatches(sample, '   '), true, 'nothing typed: everything');
});
