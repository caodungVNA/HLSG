import './setup.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { config } from '../src/config.ts';
import { initStore, store } from '../src/store/index.ts';
import { backfillPhotos, loadStoredPhoto, persistPhotos, validateAndStore } from '../src/moderation/photos.ts';

// A redeploy that wipes the upload folder must not lose photos: they come back from the durable store.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const durable = new Map<string, { mime: string; data: Buffer }>();

before(async () => {
  await initStore();
  store.photos = {
    put: async (name, mime, data) => void durable.set(name, { mime, data }),
    get: async (name) => durable.get(name) ?? null,
    has: async (name) => durable.has(name),
  };
});

test('uploads are copied to the durable store and survive a wiped disk', async () => {
  const [p] = validateAndStore([{ buffer: PNG, size: PNG.length }]);
  await persistPhotos([p]);
  assert.ok(durable.has(path.basename(p.url)));
  fs.rmSync(p.file); // the redeploy
  const back = await loadStoredPhoto(p.url);
  assert.equal(back?.mime, 'image/png');
  assert.ok(back?.data.equals(PNG));
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(fs.existsSync(p.file), 'local cache refilled');
});

test('photos only on disk are backfilled; bad names are refused', async () => {
  durable.clear();
  const [p] = validateAndStore([{ buffer: PNG, size: PNG.length }]);
  assert.equal(await backfillPhotos(), 1);
  assert.ok(durable.has(path.basename(p.url)));
  assert.equal(await backfillPhotos(), 0, 'nothing left to copy');
  assert.equal(await loadStoredPhoto('/uploads/../../etc/passwd'), null);
  assert.ok(fs.existsSync(config.uploadDir));
});
