import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraKind, camerasAlong, camerasFromGeoJson, camerasIn, setCameraSnapshots, setCustomCameras, snapshotUrlOf } from '../src/cameras.ts';
import { assertPublicUrl, isPrivateAddress } from '../src/camera-live.ts';

test('OSM tags map to camera kinds', () => {
  assert.equal(cameraKind({ highway: 'speed_camera' }), 'speed');
  assert.equal(cameraKind({ man_made: 'surveillance', 'surveillance:zone': 'traffic' }), 'traffic');
  assert.equal(cameraKind({ enforcement: 'traffic_signals' }), 'red_light');
  assert.equal(cameraKind({ man_made: 'surveillance', 'surveillance:zone': 'shop' }), null, 'shop CCTV is not a road camera');
});

test('cameras along a route: only those on the road, in driving order with their distance', () => {
  setCustomCameras([
    { id: 'a', lat: 10.7699, lng: 106.6901, kind: 'speed', maxspeed: 50, source: 'trackerrt' },
    { id: 'b', lat: 10.7600, lng: 106.6801, kind: 'red_light', source: 'trackerrt' },
    { id: 'far', lat: 10.7650, lng: 106.7000, kind: 'traffic', source: 'trackerrt' },
  ]);
  const route: [number, number][] = [
    [10.7600, 106.6800],
    [10.7700, 106.6900],
  ];
  const on = camerasAlong(route, 40);
  assert.deepEqual(on.map((c) => c.id), ['b', 'a']);
  assert.ok(on[1].at > on[0].at);
  setCustomCameras([]);
});

test('official GeoJSON feed: points inside the city become cameras', () => {
  const cams = camerasFromGeoJson({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: 1, geometry: { type: 'Point', coordinates: [106.7, 10.78] }, properties: { kind: 'speed', maxspeed: '60', name: 'Võ Văn Kiệt' } },
      { type: 'Feature', id: 2, geometry: { type: 'Point', coordinates: [105.8, 21.0] }, properties: { kind: 'speed' } },
    ],
  });
  assert.equal(cams.length, 1, 'Hanoi point is outside the service area');
  assert.equal(cams[0].maxspeed, 60);
  assert.equal(cams[0].kind, 'speed');
});

test('live cameras: the snapshot URL stays on the server, the public camera only says it is live', () => {
  setCustomCameras([{ id: 'cam1', lat: 10.7699, lng: 106.6901, kind: 'traffic', source: 'trackerrt' }]);
  setCameraSnapshots({ cam1: 'https://example.com/cam1.jpg' });
  const [c] = camerasIn({ s: 10.76, n: 10.78, w: 106.68, e: 106.7 }).filter((x) => x.id === 'cam1');
  assert.equal(c.live, true);
  assert.ok(!JSON.stringify(c).includes('example.com'), 'snapshot URL must not leak');
  assert.equal(snapshotUrlOf('cam1'), 'https://example.com/cam1.jpg');
  setCameraSnapshots({});
});

test('camera snapshots: private / loopback hosts are refused (SSRF)', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '172.20.0.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1']) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  assert.equal(isPrivateAddress('8.8.8.8'), false);
  await assert.rejects(assertPublicUrl('http://127.0.0.1/x.jpg'));
  await assert.rejects(assertPublicUrl('file:///etc/passwd'));
  await assert.rejects(assertPublicUrl('http://user:pw@8.8.8.8/x.jpg'));
});
