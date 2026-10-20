import { config } from '../config.js';

/**
 * Live speeds from TomTom Traffic Flow (Flow Segment Data API): the current and free-flow speed of the road at a
 * point, measured from TomTom's connected-device fleet. Used to colour and time our routes with real traffic.
 * Calls are budgeted per day (free tier: 2,500 non-tile requests/day) and cached for a few minutes per road.
 */

const CACHE_MS = 3 * 60_000;
const cache = new Map<string, { at: number; current: number; free: number } | null>();
let day = '';
let used = 0;
/** For /api/health: is the key working? (no key or URL in here) */
const stats = { ok: 0, failed: 0, lastStatus: 0 as number, lastError: null as string | null };
/** Result of the last TomTom key check (one Flow Segment Data call at Bến Thành market). */
const keyCheck = { checkedAt: 0, ok: null as boolean | null, status: 0, detail: '' };

export async function checkTomtomKey(): Promise<void> {
  if (!config.tomtomKey) {
    Object.assign(keyCheck, { checkedAt: Date.now(), ok: null, status: 0, detail: 'TOMTOM_API_KEY not set' });
    return;
  }
  try {
    const res = await fetch(
      `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=10.772500,106.698000&unit=KMPH&key=${encodeURIComponent(config.tomtomKey)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    used++;
    const detail = res.ok ? '' : (await res.text()).split(config.tomtomKey).join('***').replace(/\s+/g, ' ').slice(0, 220);
    Object.assign(keyCheck, { checkedAt: Date.now(), ok: res.ok, status: res.status, detail });
    // a working key lifts a pause left by earlier rejections
    if (res.ok) authBlockedUntil = 0;
    else if (res.status === 401 || res.status === 403) authBlockedUntil = Date.now() + 3_600_000;
  } catch (err) {
    Object.assign(keyCheck, { checkedAt: Date.now(), ok: false, status: 0, detail: (err as Error).name });
  }
}

export const tomtomStats = () => ({
  keyCheck,
  // TomTom keys are 32 letters/digits; says only whether the stored value has that shape (nothing of the key itself)
  keyFormat: config.tomtomKey ? (/^[A-Za-z0-9]{32}$/.test(config.tomtomKey) ? 'ok' : 'unexpected') : 'missing',
  enabled: tomtomEnabled(),
  keySet: Boolean(config.tomtomKey),
  pausedUntil: authBlockedUntil > Date.now() ? new Date(authBlockedUntil).toISOString() : null,
  usedToday: used,
  ...stats,
});

const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10); // Vietnam date

/** A rejected key (401/403) pauses TomTom for an hour: no wasted calls, no added wait on every route. */
let authBlockedUntil = 0;
export const tomtomEnabled = () => Boolean(config.tomtomKey) && Date.now() >= authBlockedUntil;

/** Counts calls of other TomTom APIs (search) against the same daily budget. */
export function tomtomSpend(n = 1) {
  tomtomBudgetLeft();
  used += n;
}

export function tomtomBudgetLeft() {
  if (day !== today()) {
    day = today();
    used = 0;
  }
  return Math.max(0, config.tomtomDailyLimit - used);
}

/** Current / free-flow speeds (km/h) for the given road points; keys identify our road segments. */
export async function tomtomSpeeds(points: { key: string; lat: number; lng: number }[]): Promise<Map<string, { current: number; free: number }>> {
  const out = new Map<string, { current: number; free: number }>();
  if (!tomtomEnabled()) return out;
  const now = Date.now();
  const todo: typeof points = [];
  for (const p of points) {
    const c = cache.get(p.key);
    if (c !== undefined && now - (c?.at ?? 0) < CACHE_MS) {
      if (c) out.set(p.key, { current: c.current, free: c.free });
    } else todo.push(p);
  }
  const budget = tomtomBudgetLeft();
  const batch = todo.slice(0, budget);
  used += batch.length;
  await Promise.all(
    batch.map(async (p) => {
      try {
        const res = await fetch(
          `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${p.lat.toFixed(6)},${p.lng.toFixed(6)}&unit=KMPH&key=${encodeURIComponent(config.tomtomKey)}`,
          { signal: AbortSignal.timeout(4000) },
        );
        stats.lastStatus = res.status;
        if (!res.ok) {
          stats.failed++;
          stats.lastError = 'HTTP ' + res.status;
          if (res.status === 401 || res.status === 403) authBlockedUntil = Date.now() + 3_600_000;
          cache.set(p.key, null);
          return;
        }
        const j = (await res.json()) as { flowSegmentData?: { currentSpeed?: number; freeFlowSpeed?: number; roadClosure?: boolean } };
        const d = j.flowSegmentData;
        if (!d?.currentSpeed || !d.freeFlowSpeed) {
          cache.set(p.key, null);
          return;
        }
        stats.ok++;
        const v = { at: Date.now(), current: d.roadClosure ? 1 : d.currentSpeed, free: d.freeFlowSpeed };
        cache.set(p.key, v);
        out.set(p.key, { current: v.current, free: v.free });
      } catch (err) {
        // timeout / network: just no live sample for this point
        stats.failed++;
        stats.lastError = (err as Error).name === 'TimeoutError' ? 'timeout' : 'network';
      }
    }),
  );
  if (cache.size > 20_000) cache.clear();
  return out;
}
