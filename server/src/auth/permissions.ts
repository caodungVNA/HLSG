/**
 * Team model: exactly one owner + up to MAX_MODERATORS moderators (default 4) besides the AI reviewer.
 * The owner always has every permission and is the only one who can manage the team.
 * Moderators get the subset the owner grants them; every API route checks it on the server.
 */
export const PERMISSIONS = [
  'reports.review', // see the review queue, approve / reject / re-run AI
  'reports.publish', // publish official notices directly
  'reports.delete', // delete reports permanently
  'feedback.manage', // answer and close user feedback
  'devices.manage', // ban / unban reporting devices
  'live.view', // live ops map + team stats
  'ai.view', // AI quality / calibration view
  'audit.view', // audit log
  'site.maintenance', // switch maintenance mode on / off
  'places.manage', // add / remove places for search (campuses missing from OpenStreetMap…)
  'site.group', // edit the group website (/nhom): text, members, photos, prototype video
] as const;

export type Permission = (typeof PERMISSIONS)[number] | 'team.manage';

export const DEFAULT_MOD_PERMISSIONS: Permission[] = ['reports.review', 'feedback.manage', 'live.view', 'ai.view'];

export type Role = 'owner' | 'mod';

/** Older data used "admin" for the owner role. */
export const normalizeRole = (r: string): Role => (r === 'owner' || r === 'admin' ? 'owner' : 'mod');

export function effectivePermissions(user: { role: string; permissions?: string[] | null }): Permission[] {
  if (normalizeRole(user.role) === 'owner') return [...PERMISSIONS, 'team.manage'];
  const granted = new Set(user.permissions ?? DEFAULT_MOD_PERMISSIONS);
  return PERMISSIONS.filter((p) => granted.has(p));
}

export const hasPermission = (user: { role: string; permissions?: string[] | null }, p: Permission) => effectivePermissions(user).includes(p);
