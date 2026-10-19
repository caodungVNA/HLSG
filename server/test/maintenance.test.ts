import './setup.ts';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { apiRouter } from '../src/api.ts';
import { maintenance } from '../src/maintenance.ts';
import { initStore } from '../src/store/index.ts';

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
