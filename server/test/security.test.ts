import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  base32Decode,
  base32Encode,
  hashPassword,
  seal,
  totpAt,
  unseal,
  verifyPassword,
  verifyTotp,
  weakPasswordReason,
} from '../src/auth/crypto.ts';
import { readSessionId } from '../src/auth/session.ts';

test('scrypt password hashing verifies and rejects', async () => {
  const h = await hashPassword('Correct-Horse-9');
  assert.match(h, /^scrypt\$32768\$8\$1\$/);
  assert.equal(await verifyPassword('Correct-Horse-9', h), true);
  assert.equal(await verifyPassword('correct-horse-9', h), false);
  assert.notEqual(await hashPassword('Correct-Horse-9'), h, 'salted: same password, different hash');
});

test('weak passwords are refused', () => {
  assert.ok(weakPasswordReason('sh0rt!', 'bob'), 'under 8 characters');
  assert.equal(weakPasswordReason('short1A!', 'bob'), null, '8 characters, mixed: a fine temporary password');
  assert.ok(weakPasswordReason('alllowercaseletters', 'bob'));
  assert.ok(weakPasswordReason('Bob-is-the-best-123', 'bob'), 'contains username');
  assert.equal(weakPasswordReason('Metro-Line-2-2026', 'admin'), null);
});

test('TOTP matches RFC 6238 test vectors (SHA-1)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(base32Decode(secret).toString(), '12345678901234567890');
  // RFC 6238 Appendix B (8-digit values; TOTP 6-digit = last 6 digits)
  assert.equal(totpAt(secret, Math.floor(59 / 30)), '287082');
  assert.equal(totpAt(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpAt(secret, Math.floor(1234567890 / 30)), '005924');
});

test('TOTP accepts ±1 step, rejects reuse and garbage', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  const now = 1_700_000_000_000;
  const step = Math.floor(now / 30_000);
  assert.equal(verifyTotp(secret, totpAt(secret, step), 0, now), step);
  assert.equal(verifyTotp(secret, totpAt(secret, step - 1), 0, now), step - 1);
  assert.equal(verifyTotp(secret, totpAt(secret, step - 3), 0, now), null, 'too old');
  assert.equal(verifyTotp(secret, totpAt(secret, step), step, now), null, 'replay of an already used code');
  assert.equal(verifyTotp(secret, 'abcdef', 0, now), null);
});

test('AES-256-GCM seal/unseal round-trips and detects tampering', () => {
  const sealed = seal('JBSWY3DPEHPK3PXP');
  assert.notEqual(sealed, 'JBSWY3DPEHPK3PXP');
  assert.equal(unseal(sealed), 'JBSWY3DPEHPK3PXP');
  const parts = sealed.split('.');
  parts[3] = Buffer.from('tampered!!').toString('base64url');
  assert.throws(() => unseal(parts.join('.')));
});

test('session cookie parser only accepts well-formed ids', () => {
  const id = 'A'.repeat(43);
  assert.equal(readSessionId(`foo=1; trt_sid=${id}`), id);
  assert.equal(readSessionId(`__Host-trt_sid=${id}`), id);
  assert.equal(readSessionId(`trt_sid=${id.slice(1)}`), null);
  assert.equal(readSessionId('trt_sid={"$ne":null}'), null);
  assert.equal(readSessionId(undefined), null);
});

test('owner hash from env: "$" and ":" forms accepted, mangled values rejected', async () => {
  const { hashPassword, verifyPassword } = await import('../src/auth/crypto.ts');
  const { normalizeOwnerHash } = await import('../src/auth/routes.ts');
  const h = await hashPassword('Metro-Line-2-2026!');
  assert.equal(normalizeOwnerHash(h), h);
  const colon = normalizeOwnerHash(h.replace(/\$/g, ':'))!;
  assert.equal(colon, h);
  assert.ok(await verifyPassword('Metro-Line-2-2026!', colon));
  // what a panel that expands "$32768" etc. leaves behind
  assert.equal(normalizeOwnerHash(h.replace(/\$\d+/g, '')), null);
  assert.equal(normalizeOwnerHash('scrypt'), null);
});
