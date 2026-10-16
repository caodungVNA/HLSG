import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_MOD_PERMISSIONS, effectivePermissions, hasPermission, normalizeRole, PERMISSIONS } from '../src/auth/permissions.ts';

test('owner has every permission including team management', () => {
  const p = effectivePermissions({ role: 'owner', permissions: [] });
  for (const x of PERMISSIONS) assert.ok(p.includes(x));
  assert.ok(p.includes('team.manage'));
  assert.equal(normalizeRole('admin'), 'owner', 'legacy admin role maps to owner');
});

test('moderators only get what the owner granted, never team management', () => {
  const mod = { role: 'mod', permissions: ['reports.review', 'audit.view', 'team.manage', 'bogus'] };
  assert.deepEqual(effectivePermissions(mod), ['reports.review', 'audit.view']);
  assert.equal(hasPermission(mod, 'team.manage'), false);
  assert.equal(hasPermission(mod, 'reports.delete'), false);
  assert.deepEqual(effectivePermissions({ role: 'mod', permissions: null }), DEFAULT_MOD_PERMISSIONS);
});
