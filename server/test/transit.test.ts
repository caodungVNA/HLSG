import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRO_PROJECTS } from '../src/metro-projects.ts';
import { withMetroStatus, type TransitLine } from '../src/transit.ts';

const line = (ref: string, segs: [number, number][][], mode: TransitLine['mode'] = 'metro'): TransitLine => ({
  id: `metro-${ref}`,
  mode,
  ref,
  name: `Line ${ref}`,
  colour: '#0079b8',
  from: null,
  to: null,
  segs,
});
const colourOf = (id: string) => METRO_PROJECTS.find((p) => p.id === id)!.colour;

test('metro lines take the colour and status of their project', () => {
  const [l1] = withMetroStatus([
    line('L1', [
      [
        [10.771, 106.6975],
        [10.8796, 106.814],
      ],
    ]),
  ]);
  assert.equal(l1.colour, colourOf('line-1'));
  assert.equal(l1.status, 'operating');
  assert.equal(l1.project, 'line-1');
});

test("line 2's stretch east of Bến Thành becomes a separate, planned line", () => {
  const west: [number, number][] = [
    [10.8247, 106.6278],
    [10.7711, 106.6977],
  ];
  const east: [number, number][] = [
    [10.7712, 106.6977],
    [10.7868, 106.7454],
  ];
  const out = withMetroStatus([line('L2', [west, east])]);
  assert.equal(out.length, 2);
  assert.equal(out[0].status, 'construction');
  assert.deepEqual(out[0].segs, [west]);
  assert.equal(out[1].status, 'planned');
  assert.deepEqual(out[1].segs, [east]);
  assert.ok(out.every((l) => l.colour === colourOf('line-2')));
});

test('bus routes and unknown lines are left as they are', () => {
  const bus = line(
    '152',
    [
      [
        [10.7, 106.6],
        [10.71, 106.61],
      ],
    ],
    'bus',
  );
  assert.deepEqual(withMetroStatus([bus]), [bus]);
});

test('metro colours stay clear of the traffic and route colours', () => {
  const taken = [
    '#22c55e',
    '#f59e0b',
    '#ef4444',
    '#e11d48',
    '#f0533c',
    '#0b4ea2',
    '#0284c7',
    '#3b82f6',
    '#a855f7',
    '#0ea5e9',
    '#eab308',
    '#14b8a6',
  ];
  for (const p of METRO_PROJECTS) assert.ok(!taken.includes(p.colour.toLowerCase()), `${p.id} uses a colour the map already has`);
});
