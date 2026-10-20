import './setup.ts';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { initStore, store } from '../src/store/index.ts';
import { sessionFromCookie } from '../src/auth/session.ts';
import { sha256 } from '../src/auth/crypto.ts';

// The short sign-in cache must never outlive a revocation: sign-out, "sign out everywhere", disabling an account.
const SID = 'a'.repeat(43);
const cookie = `trt_sid=${SID}`;
const user = {
  id: 'cache-u', username: 'cacheuser', displayName: 'Cache', role: 'mod' as const, permissions: ['reports.review'], avatarId: null, passwordHash: 'x',
  mustChangePassword: false, totpSecretEnc: null, totpEnabled: false, totpLastStep: 0, failedLogins: 0, lockedUntil: 0, disabled: false,
  createdAt: 1, lastLoginAt: null, passwordChangedAt: 1,
};
const session = () => ({
  idHash: sha256(SID), userId: user.id, stage: 'full' as const, createdAt: 1, lastSeen: Date.now(), expiresAt: Date.now() + 600_000,
  absoluteExpiresAt: Date.now() + 600_000, ip: null, userAgent: null,
});

before(async () => {
  await initStore();
  await store.users.insert(user);
});

test('signed-in lookups are cached, and dropped at once when the session is revoked', async () => {
  await store.sessions.insert(session());
  assert.equal((await sessionFromCookie(cookie))?.user.id, user.id);
  assert.equal((await sessionFromCookie(cookie))?.user.id, user.id, 'served again (cached)');
  await store.sessions.deleteForUser(user.id);
  assert.equal(await sessionFromCookie(cookie), null, 'revoked: no longer signed in');
});

test('disabling the account ends the cached sign-in immediately', async () => {
  await store.sessions.insert(session());
  assert.ok(await sessionFromCookie(cookie));
  await store.users.update(user.id, { disabled: true });
  assert.equal(await sessionFromCookie(cookie), null);
});
