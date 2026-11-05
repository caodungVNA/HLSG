import crypto, { type KeyObject } from 'node:crypto';

/**
 * Checks a Google ID token here, with Google's published keys, instead of asking Google for each sign-in (Google's advice:
 * tokeninfo is for debugging). The keys are fetched at start-up and renewed in the background as they age, so a sign-in costs
 * a fraction of a millisecond and no network, and a slow path to Google never holds up someone signing in.
 */
const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
/** Clock difference tolerated on the token's times (s). */
const SKEW_S = 300;
/** A token naming an unknown key fetches the list at most this often, so made-up tokens cannot make us hammer Google. */
const UNKNOWN_KID_REFETCH_MS = 60_000;

export interface GoogleClaims {
  sub: string;
  aud: string;
  /** the client that asked: the Android OAuth client for the app, the web client itself for the website */
  azp?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

let keys = new Map<string, KeyObject>();
let freshUntil = 0;
let lastFetch = 0;
let fetching: Promise<void> | null = null;

export function refreshGoogleKeys(): Promise<void> {
  fetching ??= (async () => {
    lastFetch = Date.now();
    const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Google keys HTTP ${res.status}`);
    const body = (await res.json()) as { keys?: (crypto.JsonWebKey & { kid?: string })[] };
    const next = new Map<string, KeyObject>();
    for (const k of body.keys ?? []) if (k.kid && k.kty === 'RSA') next.set(k.kid, crypto.createPublicKey({ key: k, format: 'jwk' }));
    if (!next.size) throw new Error('Google keys: empty list');
    keys = next;
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
    freshUntil = Date.now() + maxAge * 1000;
  })().finally(() => {
    fetching = null;
  });
  return fetching;
}

async function keyFor(kid: string): Promise<KeyObject | null> {
  const known = keys.get(kid);
  if (known) {
    // an aged list stays in use while the new one comes in the background
    if (Date.now() > freshUntil) refreshGoogleKeys().catch((err) => console.warn('[google] keys:', (err as Error).message));
    return known;
  }
  if (!keys.size || Date.now() - lastFetch > UNKNOWN_KID_REFETCH_MS) await refreshGoogleKeys();
  return keys.get(kid) ?? null;
}

const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>;

/** The token's claims when Google signed it for our client and it is still valid, otherwise null. Throws only when Google's keys cannot be had. */
export async function verifyGoogleIdToken(token: string, clientId: string): Promise<GoogleClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header: Record<string, unknown>;
  let claims: Record<string, unknown>;
  try {
    header = part(parts[0]);
    claims = part(parts[1]);
  } catch {
    return null;
  }
  // Google's own scheme only: never "none", never a key the token brings along
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  const key = await keyFor(header.kid);
  if (!key) return null;
  if (!crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))) return null;
  const now = Date.now() / 1000;
  const { aud, iss, sub, exp, iat } = claims;
  if (aud !== clientId || typeof iss !== 'string' || !ISSUERS.has(iss) || typeof sub !== 'string' || !sub) return null;
  if (typeof exp !== 'number' || exp + SKEW_S < now || (typeof iat === 'number' && iat - SKEW_S > now)) return null;
  return claims as unknown as GoogleClaims;
}

export const googleKeysForTests = {
  reset() {
    keys = new Map();
    freshUntil = 0;
    lastFetch = 0;
    fetching = null;
  },
};
