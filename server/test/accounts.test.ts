import './setup.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { store } from '../src/store/index.ts';

test('Google sign-in links the device; contributions earn points, rank and a public profile without the e-mail', async () => {
  await store.init();
  const { config } = await import('../src/config.ts');
  const acc = await import('../src/accounts.ts');
  acc.accountsForTests.reset();
  Object.assign(config, { googleClientId: 'client-123.apps.googleusercontent.com' });
  const realFetch = globalThis.fetch;
  const { googleKeysForTests } = await import('../src/google-id-token.ts');
  googleKeysForTests.reset();
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sign = (claims: object) => {
    const h = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64(claims)}`;
    return `${h}.${crypto.sign('RSA-SHA256', Buffer.from(h), privateKey).toString('base64url')}`;
  };
  const now = Math.floor(Date.now() / 1000);
  const base = { aud: 'client-123.apps.googleusercontent.com', iss: 'https://accounts.google.com', exp: now + 600, iat: now };
  const tokens = {
    good: sign({ ...base, sub: 'g-1', azp: 'android-client', given_name: 'Dũng', family_name: 'Cao', email: 'x@example.com', picture: 'https://lh3.googleusercontent.com/a' }),
    other: sign({ ...base, iss: 'accounts.google.com', sub: 'g-2', azp: base.aud, name: 'Quỳnh' }),
    wrongAud: sign({ ...base, aud: 'someone-else', sub: 'g-3' }),
  };
  let keyFetches = 0;
  globalThis.fetch = (async () => {
    keyFetches++;
    return new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] }), { headers: { 'cache-control': 'public, max-age=21600' } });
  }) as typeof fetch;
  try {
    await store.devices.touch('dev-acc-1');
    await store.devices.adjustTrust('dev-acc-1', 0.05, 'ok'); // one approved report before signing in
    const { account, token } = await acc.signInWithGoogle(tokens.good, 'dev-acc-1');
    assert.equal(account.name, 'Dũng C.', 'first name + initial, never the e-mail');
    assert.equal(account.stats.reports, 1, 'earlier approved reports of the device count');
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    await assert.rejects(acc.signInWithGoogle(tokens.wrongAud, 'dev-acc-2'), acc.AccountError);

    acc.credit('dev-acc-1', 'confirms', 3);
    acc.credit('dev-acc-1', 'places');
    const { account: q } = await acc.signInWithGoogle(tokens.other, 'dev-acc-2');
    acc.credit('dev-acc-2', 'reports', 5);
    acc.credit('dev-unknown', 'reports'); // a device without an account: nothing happens

    const board = acc.leaderboard();
    assert.deepEqual(board.top.map((p) => p.name), ['Quỳnh', 'Dũng C.']);
    assert.equal(board.top[0].points, 50);
    assert.equal(board.top[1].points, 10 + 3 * 2 + 15);
    assert.equal(acc.profile(account.id)?.rank, 2);
    assert.equal(JSON.stringify(board).includes('example.com'), false);

    // the apps read their sign-in state by device; unlinking signs only that device out
    assert.equal(acc.deviceProfile('dev-acc-1')?.id, account.id);
    assert.equal(acc.deviceProfile('dev-unknown'), null);
    await acc.unlinkDevice('dev-acc-2');
    assert.equal(acc.deviceProfile('dev-acc-2'), null);
    assert.equal(acc.profile(q.id)?.id, q.id, 'the account itself stays');

    // signing in again from the same device does not count its reports twice
    const again = await acc.signInWithGoogle(tokens.good, 'dev-acc-1');
    assert.equal(again.account.stats.reports, 1);

    await acc.deleteAccount(q);
    assert.equal(acc.profile(q.id), null);
    assert.deepEqual(acc.leaderboard().top.map((p) => p.name), ['Dũng C.']);
    assert.equal((await store.accounts.all()).some((a) => a.id === q.id), false);

    // the app deletes the account of the device it runs on: every device of that account is anonymous again
    await store.devices.touch('dev-acc-3');
    await acc.signInWithGoogle(tokens.good, 'dev-acc-3');
    const mine = acc.accountOfDevice('dev-acc-3');
    assert.equal(mine?.id, account.id, 'a second phone joins the same account');
    assert.equal(acc.accountOfDevice('dev-unknown'), null);
    await acc.deleteAccount(mine!);
    assert.equal(acc.accountOfDevice('dev-acc-1'), null);
    assert.equal(acc.deviceProfile('dev-acc-3'), null);
    assert.equal(acc.leaderboard().top.length, 0);

    // no call to Google per sign-in: the keys were fetched once; and the app / website sign-ins can be told apart
    assert.equal(keyFetches, 1);
    assert.equal(acc.accountStats().signIns.app, 3);
    assert.equal(acc.accountStats().signIns.web, 1);
    assert.equal(acc.accountStats().signIns.rejected, 1, 'the token for another client');
  } finally {
    globalThis.fetch = realFetch;
  }
});
