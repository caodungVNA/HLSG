import './setup.ts';
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { MongoStore } from '../src/store/mongo.ts';
import { SqliteStore } from '../src/store/sqlite.ts';
import type { Store } from '../src/store/types.ts';
import type { Report } from '../src/types.ts';

/**
 * Contract test run against every backend: SQLite always, MongoDB when TEST_MONGODB_URI is set
 * (CI starts a mongo:7 service; locally: TEST_MONGODB_URI=mongodb://localhost:27017 npm test).
 */
const backends: [string, () => Store][] = [['sqlite', () => new SqliteStore(':memory:')]];
if (process.env.TEST_MONGODB_URI) backends.push(['mongodb', () => new MongoStore(process.env.TEST_MONGODB_URI!, `trt_test_${Date.now()}`)]);

const report = (id: string, over: Partial<Report> = {}): Report => ({
  id,
  deviceId: 'device-aaaa-1',
  type: 'jam',
  lat: 10.77,
  lng: 106.7,
  line: null,
  title: 't',
  description: '',
  photos: [],
  photoHashes: [],
  severity: 'medium',
  status: 'active',
  verifiedBy: null,
  ai: null,
  flags: [],
  upvotes: 0,
  downvotes: 0,
  score: 0,
  reporterLat: null,
  reporterLng: null,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  expiresAt: null,
  reviewedBy: null,
  reviewNote: null,
  source: 'user',
  ...over,
});

for (const [name, make] of backends) {
  describe(`store contract: ${name}`, () => {
    let s: Store;
    before(async () => {
      s = make();
      await s.init();
    });
    after(async () => {
      if (s.kind === 'mongodb') await (s as unknown as { db: { dropDatabase(): Promise<unknown> } }).db.dropDatabase();
      await s.close();
    });

    test('reports: insert, query by status + bbox, save, expire', async () => {
      await s.reports.insert(report('r-1'));
      await s.reports.insert(report('r-2', { lat: 21, lng: 105.8 }));
      await s.reports.insert(report('r-3', { status: 'needs_review' }));
      const inBox = await s.reports.list({ statuses: ['active'], bbox: { s: 10.7, n: 10.8, w: 106.6, e: 106.8 } });
      assert.deepEqual(inBox.map((r) => r.id), ['r-1']);
      const r1 = (await s.reports.get('r-1'))!;
      r1.expiresAt = Date.now() - 1;
      await s.reports.save(r1);
      const expired = await s.reports.expireDue(Date.now());
      assert.deepEqual(expired.map((r) => r.id), ['r-1']);
      assert.equal((await s.reports.get('r-1'))!.status, 'expired');
      assert.equal(await s.reports.countByDeviceSince('device-aaaa-1', 0), 3);
    });

    test('devices: touch creates once, trust is clamped', async () => {
      const d = await s.devices.touch('device-bbbb-2', 'android');
      assert.equal(d.trust, 0.4);
      await s.devices.adjustTrust('device-bbbb-2', 5, 'ok');
      assert.equal((await s.devices.get('device-bbbb-2'))!.trust, 1);
      await s.devices.adjustTrust('device-bbbb-2', -5, 'bad');
      const after = (await s.devices.get('device-bbbb-2'))!;
      assert.equal(after.trust, 0);
      assert.equal(after.reportsOk, 1);
      assert.equal(after.reportsBad, 1);
    });

    test('votes: upsert, tally and nearby confirmations', async () => {
      await s.votes.upsert('r-3', 'v1', 1, 0.8);
      await s.votes.upsert('r-3', 'v2', 1, 0.1);
      await s.votes.upsert('r-3', 'v3', -1, 0.5);
      await s.votes.upsert('r-3', 'v3', 1, 0.5); // changed mind
      const t = await s.votes.tally('r-3');
      assert.equal(t.up, 3);
      assert.equal(t.down, 0);
      assert.equal(await s.votes.confirmations('r-3', 'v1'), 1, 'only v3 (weight 0.5) besides the excluded v1');
    });

    test('users + sessions: unique usernames (case-insensitive), lookups, revoke all', async () => {
      const u = {
        id: 'u-1', username: 'Alice', displayName: 'Alice', role: 'mod' as const, permissions: ['reports.review'], avatarId: null, passwordHash: 'x', mustChangePassword: false,
        totpSecretEnc: null, totpEnabled: false, totpLastStep: 0, failedLogins: 0, lockedUntil: 0, disabled: false,
        createdAt: 1, lastLoginAt: null, passwordChangedAt: 1,
      };
      await s.users.insert(u);
      await assert.rejects(s.users.insert({ ...u, id: 'u-2', username: 'alice' }));
      assert.equal((await s.users.byUsername('ALICE'))!.id, 'u-1');
      await s.users.update('u-1', { failedLogins: 3 });
      assert.equal((await s.users.get('u-1'))!.failedLogins, 3);
      const sess = { idHash: 'h1', userId: 'u-1', stage: 'full' as const, createdAt: 1, lastSeen: 1, expiresAt: Date.now() + 60_000, absoluteExpiresAt: Date.now() + 60_000, ip: null, userAgent: null };
      await s.sessions.insert(sess);
      await s.sessions.insert({ ...sess, idHash: 'h2' });
      assert.equal((await s.sessions.get('h1'))!.userId, 'u-1');
      assert.equal(await s.sessions.deleteForUser('u-1'), 2);
      assert.equal(await s.sessions.get('h2'), null);
    });

    test('avatars: store, list newest first, usage per user, delete', async () => {
      const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
      await s.avatars.put({ id: 'av-1', userId: 'u-1', mime: 'image/png', size: png.length, createdAt: 1 }, png);
      await s.avatars.put({ id: 'av-2', userId: 'u-1', mime: 'image/png', size: png.length, createdAt: 2 }, png);
      await s.avatars.put({ id: 'av-3', userId: 'u-9', mime: 'image/png', size: png.length, createdAt: 3 }, png);
      assert.deepEqual((await s.avatars.list('u-1')).map((a) => a.id), ['av-2', 'av-1']);
      const got = (await s.avatars.get('av-2'))!;
      assert.equal(got.meta.mime, 'image/png');
      assert.ok(got.data.equals(png));
      const u = await s.avatars.usage();
      assert.equal(u.total, png.length * 3);
      assert.equal(u.byUser['u-1'], png.length * 2);
      await s.avatars.delete('av-1');
      assert.equal((await s.avatars.list('u-1')).length, 1);
      assert.equal(await s.avatars.get('nope-0000'), null);
    });

    test('settings: missing key is null, set overwrites, JSON round-trips', async () => {
      assert.equal(await s.settings.get('maintenance'), null);
      await s.settings.set('maintenance', { on: true, message: 'Nâng cấp', until: 123 });
      assert.deepEqual(await s.settings.get('maintenance'), { on: true, message: 'Nâng cấp', until: 123 });
      await s.settings.set('maintenance', { on: false });
      assert.deepEqual(await s.settings.get('maintenance'), { on: false });
    });

    test('erasing a device removes its reports, votes, feedback and device record, and lists its photos', async () => {
      await s.devices.touch('erase-me', 'android');
      await s.devices.touch('keep-me', 'android');
      await s.reports.insert(report('erase-r1', { deviceId: 'erase-me', photos: ['/uploads/abc123.jpg'] }));
      await s.reports.insert(report('keep-r1', { deviceId: 'keep-me' }));
      await s.votes.upsert('keep-r1', 'erase-me', 1, 1);
      await s.votes.upsert('erase-r1', 'keep-me', 1, 1);
      await s.feedback.insert({ id: 'fb-erase', deviceId: 'erase-me', kind: 'bug', message: 'hello there', contact: null, lat: null, lng: null, status: 'open', response: null, handledBy: null, createdAt: Date.now(), updatedAt: Date.now() });
      const done = await s.eraseDevice('erase-me');
      assert.equal(done.reports, 1);
      assert.equal(done.feedback, 1);
      assert.equal(done.votes, 2);
      assert.deepEqual(done.photos, ['abc123.jpg']);
      assert.equal(await s.reports.get('erase-r1'), null);
      assert.ok(await s.reports.get('keep-r1'), 'other devices keep their reports');
      assert.equal(await s.devices.get('erase-me'), null);
      assert.equal((await s.feedback.listForDevice('erase-me')).length, 0);
      assert.equal((await s.votes.forReport('keep-r1')).length, 0);
    });

    test('injection-shaped ids are treated as plain strings', async () => {
      assert.equal(await s.reports.get('{"$ne":null}'), null);
      assert.equal(await s.users.byUsername('{"$gt":""}'), null);
    });
  });
}
