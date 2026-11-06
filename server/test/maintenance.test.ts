import './setup.ts';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { apiRouter } from '../src/api.ts';
import { endOfLife, endOfLifeRedirect, maintenance } from '../src/maintenance.ts';
import { initStore, store } from '../src/store/index.ts';

let base = '';
let close = () => {};
before(async () => {
  await initStore();
  const app = express();
  app.use('/api', apiRouter());
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  close = () => server.close();
});
after(() => close());

test('maintenance mode pauses the public API but keeps status, sign-in and moderator routes', async () => {
  await maintenance.set({ on: true, message: 'Nâng cấp máy chủ', until: Date.now() + 3_600_000, by: 'test' });

  const route = await fetch(`${base}/geocode?q=ben+thanh`, { headers: { 'x-lang': 'en' } });
  assert.equal(route.status, 503);
  const body = (await route.json()) as { error: string; maintenance: { on: boolean; message: string } };
  assert.match(body.error, /maintenance/i);
  assert.equal(body.maintenance.on, true);
  assert.equal(body.maintenance.message, 'Nâng cấp máy chủ');

  for (const path of ['/maintenance', '/config', '/version', '/health']) {
    assert.equal((await fetch(base + path)).status, 200, path);
  }
  const cfg = (await (await fetch(`${base}/config`)).json()) as { maintenance: { on: boolean } };
  assert.equal(cfg.maintenance.on, true);
  // moderator routes are not blocked by maintenance (they answer 401 without a session instead of 503)
  assert.equal((await fetch(`${base}/mod/whoami`)).status, 401);
  assert.notEqual((await fetch(`${base}/auth/me`)).status, 503);

  await maintenance.set({ on: false, by: 'test' });
  assert.notEqual((await fetch(`${base}/geocode?q=ben+thanh`)).status, 503);
  assert.equal(maintenance.state.until, null, 'end time is cleared when maintenance is switched off');
});

test('end of life is off until someone turns it on', async () => {
  const cfg = (await (await fetch(`${base}/config`)).json()) as { maintenance: { on: boolean; endOfLife: boolean } };
  assert.equal(cfg.maintenance.on, false);
  assert.equal(cfg.maintenance.endOfLife, false);
});

test('end of life stops the public API, and apps already installed see it as maintenance with its message', async () => {
  await endOfLife.set({ on: true, message: 'HLSG tạm dừng hoạt động', by: 'test' });
  try {
    const route = await fetch(`${base}/geocode?q=ben+thanh`, { headers: { 'x-lang': 'en' } });
    assert.equal(route.status, 503);
    assert.equal(route.headers.get('retry-after'), null, 'not coming back in two minutes');
    const body = (await route.json()) as { error: string; maintenance: { on: boolean; message: string; endOfLife: boolean; until: unknown } };
    assert.match(body.error, /paused/i);
    assert.equal(body.maintenance.on, true, 'on: what the installed Android and Wear apps look at');
    assert.equal(body.maintenance.endOfLife, true);
    assert.equal(body.maintenance.message, 'HLSG tạm dừng hoạt động');
    assert.equal(body.maintenance.until, null);
    const cfg = (await (await fetch(`${base}/config`)).json()) as { maintenance: { endOfLife: boolean } };
    assert.equal(cfg.maintenance.endOfLife, true);
    assert.equal((await fetch(`${base}/mod/whoami`)).status, 401, 'moderators can still sign in and switch it off');
  } finally {
    await endOfLife.set({ on: false, by: 'test' });
  }
  assert.notEqual((await fetch(`${base}/geocode?q=ben+thanh`)).status, 503);
});

test('people can still erase their data after the service has stopped', async () => {
  await endOfLife.set({ on: true, by: 'test' });
  try {
    for (const [method, path] of [['DELETE', '/device/data'], ['GET', '/account/me'], ['POST', '/account/google'], ['POST', '/account/logout']]) {
      const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : '{}' });
      assert.notEqual(r.status, 503, `${method} ${path}`);
    }
    assert.equal((await fetch(`${base}/device`, { method: 'POST' })).status, 503, 'only the erase route, not every device route');
  } finally {
    await endOfLife.set({ on: false, by: 'test' });
  }
  await maintenance.set({ on: true, by: 'test' });
  assert.equal((await fetch(`${base}/account/me`)).status, 503, 'a short maintenance still pauses accounts, as before');
  await maintenance.set({ on: false, by: 'test' });
});

test('end of life and maintenance are separate switches', async () => {
  await maintenance.set({ on: true, message: 'Nâng cấp', by: 'test' });
  await endOfLife.set({ on: true, message: 'Dừng', by: 'test' });
  assert.equal(maintenance.public().endOfLife, true);
  assert.equal(maintenance.public().message, 'Dừng', 'end of life is what people need to read');
  await endOfLife.set({ on: false, by: 'test' });
  const back = maintenance.public();
  assert.equal(back.on, true, 'maintenance was never switched off');
  assert.equal(back.endOfLife, false);
  assert.equal(back.message, 'Nâng cấp');
  assert.ok(back.at >= endOfLife.state.at, 'an open page must treat this as the newest state and leave the notice');
  await maintenance.set({ on: false, by: 'test' });
});

test('the switch survives a restart', async () => {
  await endOfLife.set({ on: true, message: 'Dừng', by: 'test' });
  assert.equal(((await store.settings.get('endOfLife')) as { on: boolean }).on, true);
  await endOfLife.set({ on: false, by: 'test' });
  await maintenance.load();
  assert.equal(endOfLife.on, false);
  assert.equal(maintenance.on, false);
});

test('while end of life is on, pages go to the notice, and nothing else moves', async () => {
  const app = express();
  app.use(endOfLifeRedirect);
  app.use((_req, res) => res.status(200).send('served'));
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const at = (path: string, method = 'GET') => fetch(site + path, { method, redirect: 'manual' });
  try {
    assert.equal((await at('/')).status, 200, 'off: nothing moves');
    await endOfLife.set({ on: true, by: 'test' });
    for (const path of ['/', '/editor', '/xep-hang', '/xep-hang/', '/u/abc', '/maintenance', '/app', '/app/', '/some/old/link']) {
      const r = await at(path);
      assert.equal(r.status, 302, path);
      assert.equal(r.headers.get('location'), '/tam-dung', path);
      assert.equal(r.headers.get('cache-control'), 'no-store', 'a browser must not remember it after the switch goes off');
    }
    for (const path of ['/tam-dung', '/mod', '/mod/login', '/info', '/info/', '/nhom', '/privacy', '/privacy-policy', '/delete-data', '/xoa-du-lieu', '/xep-hang/toi']) {
      assert.equal((await at(path)).status, 200, `${path} stays open`);
    }
    for (const path of ['/assets/index-abc.js', '/sw.js', '/version.json', '/icon.svg', '/manifest.webmanifest', '/app/main.dart.js', '/ios/icon-180.png']) {
      assert.equal((await at(path)).status, 200, `${path} is a file, not a page`);
    }
    assert.equal((await at('/', 'POST')).status, 200, 'only page views are redirected');
    assert.equal((await at('/modern')).status, 302, 'a page that only starts like an open one is not open');
    await endOfLife.set({ on: false, by: 'test' });
    assert.equal((await at('/')).status, 200, 'and it stops at once');
  } finally {
    await endOfLife.set({ on: false, by: 'test' });
    server.close();
  }
});
