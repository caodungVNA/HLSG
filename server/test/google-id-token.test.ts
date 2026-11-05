import './setup.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { googleKeysForTests, verifyGoogleIdToken } from '../src/google-id-token.ts';

const CLIENT = 'client-123.apps.googleusercontent.com';
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const claims = { aud: CLIENT, iss: 'https://accounts.google.com', sub: 'g-1', exp: now + 600, iat: now };
function token(c: object = claims, header: object = { alg: 'RS256', kid: 'k1' }, key: crypto.KeyObject = privateKey) {
  const h = `${b64(header)}.${b64(c)}`;
  return `${h}.${crypto.sign('RSA-SHA256', Buffer.from(h), key).toString('base64url')}`;
}

test('Google ID tokens: only a valid signature on valid claims passes, and a made-up key id cannot flood Google', async () => {
  googleKeysForTests.reset();
  const realFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = (async () => {
    fetches++;
    return new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }), { headers: { 'cache-control': 'max-age=21600' } });
  }) as typeof fetch;
  try {
    assert.equal((await verifyGoogleIdToken(token(), CLIENT))?.sub, 'g-1');
    const bad: [string, string][] = [
      ['signed by someone else', token(claims, { alg: 'RS256', kid: 'k1' }, stranger)],
      ['claims changed after signing', (() => { const [h, , s] = token().split('.'); return `${h}.${b64({ ...claims, sub: 'g-9' })}.${s}`; })()],
      ['alg none', `${b64({ alg: 'none', kid: 'k1' })}.${b64(claims)}.`],
      ['other client', token({ ...claims, aud: 'someone-else' })],
      ['other issuer', token({ ...claims, iss: 'https://evil.example' })],
      ['expired', token({ ...claims, exp: now - 3600 })],
      ['from the future', token({ ...claims, iat: now + 3600 })],
      ['no subject', token({ ...claims, sub: '' })],
      ['not a token', 'not-a-real-google-token-just-text'],
      ['not JSON', 'aaaa.bbbb.cccc'],
    ];
    for (const [why, t] of bad) assert.equal(await verifyGoogleIdToken(t, CLIENT), null, why);
    assert.equal(fetches, 1, 'one key download for all of these');
    for (let i = 0; i < 5; i++) assert.equal(await verifyGoogleIdToken(token(claims, { alg: 'RS256', kid: `made-up-${i}` }), CLIENT), null);
    assert.equal(fetches, 1, 'unknown key ids refetch at most once a minute');
  } finally {
    globalThis.fetch = realFetch;
    googleKeysForTests.reset();
  }
});

test('Google keys out of reach: an honest error, then the next sign-in tries again', async () => {
  googleKeysForTests.reset();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('', { status: 503 })) as typeof fetch;
  try {
    await assert.rejects(verifyGoogleIdToken(token(), CLIENT), /Google keys/);
    globalThis.fetch = (async () => new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }))) as typeof fetch;
    assert.equal((await verifyGoogleIdToken(token(), CLIENT))?.sub, 'g-1');
  } finally {
    globalThis.fetch = realFetch;
    googleKeysForTests.reset();
  }
});
