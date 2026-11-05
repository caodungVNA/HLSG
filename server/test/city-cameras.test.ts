import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITY_CAMERA_ROWS } from '../src/city-cameras-data.ts';
import { CITY_CAMERA_VIEWER, cityCameraLayer, parseCityCameraCsv } from '../src/city-cameras.ts';
import { allCameras, camerasAlong } from '../src/cameras.ts';
import { inRegion } from '../src/region.ts';

test('camera list CSV: quoted names, tidy spaces, odd rows are skipped and named', () => {
  const id = (c: string) => c.repeat(24);
  const csv = [
    '﻿Camera ID,Intersection Name,Latitude,Longitude,Player URL,Stream URL',
    `${id('b')},"Lê Lợi -  Pasteur, 2",10.7748161234,106.700909,x,y`,
    `${id('a')},"Tên ""lạ""",10.78,106.7,x,y`,
    `${id('a')},Trùng mã,10.78,106.7,x,y`,
    `not-an-id,Sai mã,10.78,106.7,x,y`,
    `${id('c')},Hà Nội,21.0,105.8,x,y`,
    `${id('d')},,10.78,106.7,x,y`,
    '',
  ].join('\r\n');
  const { rows, skipped } = parseCityCameraCsv(csv);
  assert.deepEqual(rows, [
    [id('a'), 'Tên "lạ"', 10.78, 106.7],
    [id('b'), 'Lê Lợi - Pasteur, 2', 10.774816, 106.700909],
  ]);
  assert.equal(skipped.length, 4);
  assert.ok(skipped.some((s) => s.includes('duplicate')));
  assert.ok(skipped.some((s) => s.includes('outside')));
  assert.throws(() => parseCityCameraCsv('id,name\n1,2'), /camera id/);
});

test('the imported list is usable: unique ids safe in a link, every point inside the service area', () => {
  assert.equal(CITY_CAMERA_ROWS.length, 591);
  assert.equal(new Set(CITY_CAMERA_ROWS.map((r) => r[0])).size, CITY_CAMERA_ROWS.length);
  for (const [id, name, lat, lng] of CITY_CAMERA_ROWS) {
    assert.match(id, /^[0-9a-f]{24}$/);
    assert.ok(name.length > 0 && !/\s{2}/.test(name), name);
    assert.ok(inRegion(lat, lng), `${name} is outside the service area`);
  }
});

test('the layer opens the portal page and can be switched off; it stays out of the speed-camera warnings', () => {
  const on = cityCameraLayer(true);
  assert.equal(on.cameras.length, CITY_CAMERA_ROWS.length);
  assert.ok(new URL(on.viewer + on.cameras[0].id).searchParams.get('camId') === on.cameras[0].id);
  assert.equal(new URL(on.viewer).port, '', 'the page on the portal, not the :8007 handler that answers 403');
  assert.equal(CITY_CAMERA_VIEWER.startsWith('https://'), true);
  assert.equal(cityCameraLayer(false).cameras.length, 0);

  const ids = new Set(on.cameras.map((c) => c.id));
  assert.equal(allCameras().some((c) => ids.has(c.id)), false);
  const c = on.cameras[0];
  assert.deepEqual(camerasAlong([[c.lat - 0.0005, c.lng], [c.lat + 0.0005, c.lng]]).filter((x) => ids.has(x.id)), []);
});
