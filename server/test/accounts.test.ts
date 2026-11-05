import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { store } from '../src/store/index.ts';

test('Google sign-in links the device; contributions earn points, rank and a public profile without the e-mail', async () => {
  await store.init();
  const { config } = await import('../src/config.ts');
  const acc = await import('../src/accounts.ts');
  acc.accountsForTests.reset();
  Object.assign(config, { googleClientId: 'client-123.apps.googleusercontent.com' });
  const realFetch = globalThis.fetch;
  const tokens: Record<string, object> = {
    good: { aud: 'client-123.apps.googleusercontent.com', iss: 'https://accounts.google.com', sub: 'g-1', exp: String(Math.floor(Date.now() / 1000) + 600), given_name: 'Dũng', family_name: 'Cao', email: 'x@example.com', picture: 'https://lh3.googleusercontent.com/a' },
    other: { aud: 'client-123.apps.googleusercontent.com', iss: 'accounts.google.com', sub: 'g-2', exp: String(Math.floor(Date.now() / 1000) + 600), name: 'Quỳnh' },
    wrongAud: { aud: 'someone-else', iss: 'accounts.google.com', sub: 'g-3', exp: String(Math.floor(Date.now() / 1000) + 600) },
  };
  globalThis.fetch = (async (url: string | URL) => {
    const t = new URL(String(url)).searchParams.get('id_token') ?? '';
    return tokens[t] ? new Response(JSON.stringify(tokens[t])) : new Response('{}', { status: 400 });
  }) as typeof fetch;
  try {
    await store.devices.touch('dev-acc-1');
    await store.devices.adjustTrust('dev-acc-1', 0.05, 'ok'); // one approved report before signing in
    const { account, token } = await acc.signInWithGoogle('good', 'dev-acc-1');
    assert.equal(account.name, 'Dũng C.', 'first name + initial, never the e-mail');
    assert.equal(account.stats.reports, 1, 'earlier approved reports of the device count');
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    await assert.rejects(acc.signInWithGoogle('wrongAud', 'dev-acc-2'), acc.AccountError);

    acc.credit('dev-acc-1', 'confirms', 3);
    acc.credit('dev-acc-1', 'places');
    const { account: q } = await acc.signInWithGoogle('other', 'dev-acc-2');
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
    const again = await acc.signInWithGoogle('good', 'dev-acc-1');
    assert.equal(again.account.stats.reports, 1);

    await acc.deleteAccount(q);
    assert.equal(acc.profile(q.id), null);
    assert.deepEqual(acc.leaderboard().top.map((p) => p.name), ['Dũng C.']);
    assert.equal((await store.accounts.all()).some((a) => a.id === q.id), false);

    // the app deletes the account of the device it runs on: every device of that account is anonymous again
    await store.devices.touch('dev-acc-3');
    await acc.signInWithGoogle('good', 'dev-acc-3');
    const mine = acc.accountOfDevice('dev-acc-3');
    assert.equal(mine?.id, account.id, 'a second phone joins the same account');
    assert.equal(acc.accountOfDevice('dev-unknown'), null);
    await acc.deleteAccount(mine!);
    assert.equal(acc.accountOfDevice('dev-acc-1'), null);
    assert.equal(acc.deviceProfile('dev-acc-3'), null);
    assert.equal(acc.leaderboard().top.length, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});
