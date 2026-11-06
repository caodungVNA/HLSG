import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { config } from './config.js';
import { verifyGoogleIdToken, type GoogleClaims } from './google-id-token.js';
import { store } from './store/index.js';

/**
 * Contributor accounts (optional, Google sign-in) for the contribution leaderboard and public profiles. The map stays
 * usable without an account; signing in links this device's anonymous contributions to a name and a rank.
 * All accounts live in memory (a few thousand at most) and are written through to the store.
 */
export interface AccountStats {
  /** reports that went live (approved by the AI, the community or a moderator) */
  reports: number;
  /** "still there" confirmations of other people's live reports */
  confirms: number;
  /** suggested places approved by a moderator */
  places: number;
}

export interface Account {
  id: string;
  googleSub: string;
  name: string;
  picture: string | null;
  createdAt: number;
  lastSeen: number;
  devices: string[];
  stats: AccountStats;
  points: number;
  /** sha256 of the session tokens held by the account's browsers, with their expiry */
  sessions: { hash: string; exp: number }[];
}

export const POINTS: Record<keyof AccountStats, number> = { reports: 10, confirms: 2, places: 15 };
const SESSION_DAYS = 90;
const COOKIE = 'hlsg_acct';

const byId = new Map<string, Account>();
const bySub = new Map<string, Account>();
const byDevice = new Map<string, Account>();
const bySession = new Map<string, Account>();

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const pointsOf = (s: AccountStats) => s.reports * POINTS.reports + s.confirms * POINTS.confirms + s.places * POINTS.places;

function index(a: Account) {
  byId.set(a.id, a);
  bySub.set(a.googleSub, a);
  for (const d of a.devices) byDevice.set(d, a);
  for (const s of a.sessions) bySession.set(s.hash, a);
}

export async function loadAccounts() {
  for (const a of await store.accounts.all()) index(a);
  if (byId.size) console.log(`[accounts] ${byId.size} contributor accounts`);
}

const save = (a: Account) => store.accounts.save(a).catch((err) => console.error('[accounts] save', (err as Error).message));

/** A contribution by a device: counted for its account, if the device belongs to one. */
export function credit(deviceId: string, kind: keyof AccountStats, n = 1) {
  const a = byDevice.get(deviceId);
  if (!a) return;
  a.stats[kind] = Math.max(0, a.stats[kind] + n);
  a.points = pointsOf(a.stats);
  void save(a);
}

export class AccountError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** Sign-ins since the server started, by where they came from (an Android OAuth client, or the website), and tokens turned down. */
const signIns = { app: 0, web: 0, rejected: 0 };
export const accountStats = () => ({ accounts: byId.size, signIns: { ...signIns } });

/** Google ID token (from Sign in with Google) checked with Google's keys (google-id-token.ts); only our client id is accepted. */
async function verifyGoogle(credential: string): Promise<{ sub: string; name: string; picture: string | null }> {
  if (!config.googleClientId) throw new AccountError(503, 'GOOGLE_NOT_CONFIGURED');
  let t: GoogleClaims | null;
  try {
    t = await verifyGoogleIdToken(credential, config.googleClientId);
  } catch (err) {
    console.warn('[accounts] Google keys unavailable:', (err as Error).message);
    throw new AccountError(503, 'GOOGLE_UNREACHABLE');
  }
  if (!t) {
    signIns.rejected++;
    throw new AccountError(401, 'BAD_TOKEN');
  }
  signIns[t.azp && t.azp !== t.aud ? 'app' : 'web']++;
  // public name: first name + initial of the family name ("Dũng C."), never the e-mail
  const given = (t.given_name ?? t.name ?? 'Người đóng góp').trim();
  const initial = t.family_name?.trim()?.[0];
  return { sub: t.sub, name: (initial ? `${given} ${initial}.` : given).slice(0, 40), picture: t.picture?.startsWith('https://') ? t.picture : null };
}

/**
 * The Android app signs in itself (Google's account sheet gives it an ID token for `POST /api/account/google`). The
 * watch, and phones without Google Play services, sign in through the website: they ask for a one-time code bound to
 * their own device, open the website with it, and the account signed in there also counts their contributions. Codes
 * last 10 minutes.
 */
const linkCodes = new Map<string, { deviceId: string; exp: number }>();
export function createLinkCode(deviceId: string): string {
  const now = Date.now();
  for (const [k, v] of linkCodes) if (v.exp < now) linkCodes.delete(k);
  const code = crypto.randomBytes(12).toString('base64url');
  linkCodes.set(code, { deviceId, exp: now + 10 * 60_000 });
  return code;
}

async function linkDevice(a: Account, deviceId: string) {
  if (a.devices.includes(deviceId) || byDevice.has(deviceId)) return;
  // the device's earlier approved reports count from now on too
  a.devices.push(deviceId);
  a.stats.reports += (await store.devices.get(deviceId))?.reportsOk ?? 0;
  a.points = pointsOf(a.stats);
  byDevice.set(deviceId, a);
}

/** Uses a one-time code from the app: its device joins the account. Unknown or expired codes are ignored. */
export async function linkWithCode(a: Account, code: string | undefined): Promise<boolean> {
  const c = code ? linkCodes.get(code) : undefined;
  if (!code || !c || c.exp < Date.now()) return false;
  linkCodes.delete(code);
  await linkDevice(a, c.deviceId);
  await save(a);
  return true;
}

export async function signInWithGoogle(credential: string, deviceId: string): Promise<{ account: Account; token: string }> {
  const g = await verifyGoogle(credential);
  let a = bySub.get(g.sub);
  const now = Date.now();
  if (!a) {
    a = {
      id: crypto.randomUUID(),
      googleSub: g.sub,
      name: g.name,
      picture: g.picture,
      createdAt: now,
      lastSeen: now,
      devices: [],
      stats: { reports: 0, confirms: 0, places: 0 },
      points: 0,
      sessions: [],
    };
  }
  await linkDevice(a, deviceId);
  const token = crypto.randomBytes(32).toString('base64url');
  a.sessions = [...a.sessions.filter((s) => s.exp > now).slice(-9), { hash: sha256(token), exp: now + SESSION_DAYS * 86_400_000 }];
  a.picture = g.picture ?? a.picture;
  a.lastSeen = now;
  index(a);
  // memory answers from here on; the database catches up without holding up the person signing in
  void save(a);
  return { account: a, token };
}

function readToken(req: Request): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE && v.length) {
      const val = decodeURIComponent(v.join('='));
      if (/^[A-Za-z0-9_-]{43}$/.test(val)) return val;
    }
  }
  return null;
}

export function accountOf(req: Request): Account | null {
  const token = readToken(req);
  if (!token) return null;
  const hash = sha256(token);
  const a = bySession.get(hash);
  const s = a?.sessions.find((x) => x.hash === hash);
  if (!a || !s || s.exp < Date.now()) return null;
  return a;
}

export function setAccountCookie(req: Request, res: Response, token: string, maxAgeMs = SESSION_DAYS * 86_400_000) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${Math.floor(maxAgeMs / 1000)}`];
  if (req.secure || config.forceHttps) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

export async function signOut(req: Request, res: Response) {
  const token = readToken(req);
  const a = token ? bySession.get(sha256(token)) : null;
  if (a && token) {
    const hash = sha256(token);
    a.sessions = a.sessions.filter((s) => s.hash !== hash);
    bySession.delete(hash);
    await save(a);
  }
  setAccountCookie(req, res, '', 0);
}

export async function rename(a: Account, name: string) {
  a.name = name.trim().slice(0, 40) || a.name;
  await save(a);
}

/** Deletes the account (name, picture, links); the contributions themselves stay on the map, anonymous again. */
export async function deleteAccount(a: Account) {
  byId.delete(a.id);
  bySub.delete(a.googleSub);
  for (const d of a.devices) byDevice.delete(d);
  for (const s of a.sessions) bySession.delete(s.hash);
  await store.accounts.delete(a.id);
}

/** A device erased with "Delete my data" no longer counts for any account. */
export async function unlinkDevice(deviceId: string) {
  const a = byDevice.get(deviceId);
  if (!a) return;
  a.devices = a.devices.filter((d) => d !== deviceId);
  byDevice.delete(deviceId);
  await save(a);
}

/** The account this device is linked to (signed in in the app, or on the website with a one-time code), or null. */
export const accountOfDevice = (deviceId: string): Account | null => byDevice.get(deviceId) ?? null;

export function deviceProfile(deviceId: string): PublicProfile | null {
  const a = byDevice.get(deviceId);
  return a ? profile(a.id) : null;
}

const ranked = () => [...byId.values()].filter((a) => a.points > 0).sort((x, y) => y.points - x.points || x.createdAt - y.createdAt);

export interface PublicProfile {
  id: string;
  name: string;
  picture: string | null;
  points: number;
  stats: AccountStats;
  rank: number | null;
  joinedAt: number;
}

const toPublic = (a: Account, rank: number | null): PublicProfile => ({ id: a.id, name: a.name, picture: a.picture, points: a.points, stats: { ...a.stats }, rank, joinedAt: a.createdAt });

export function leaderboard(limit = 50): { total: number; top: PublicProfile[] } {
  const list = ranked();
  return { total: list.length, top: list.slice(0, limit).map((a, i) => toPublic(a, i + 1)) };
}

export function profile(id: string): PublicProfile | null {
  const a = byId.get(id);
  if (!a) return null;
  const i = ranked().indexOf(a);
  return toPublic(a, i >= 0 ? i + 1 : null);
}

export const accountsForTests = { reset: () => [byId, bySub, byDevice, bySession].forEach((m) => m.clear()), index };
