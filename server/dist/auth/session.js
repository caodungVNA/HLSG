import crypto from 'node:crypto';
import { config } from '../config.js';
import { langOf } from '../i18n.js';
import { store } from '../store/index.js';
import { sha256 } from './crypto.js';
import { hasPermission } from './permissions.js';
/**
 * Cookie-based server-side sessions for moderators. No bearer tokens, nothing readable by JavaScript:
 *  - random 256-bit id in an HttpOnly, SameSite=Strict cookie (`__Host-` prefixed + Secure over HTTPS)
 *  - only SHA-256(id) is stored, so a database dump cannot be replayed as a session
 *  - 30 min idle timeout, 12 h absolute lifetime, id rotated on every privilege change
 *  - state-changing requests must carry `X-TRT-CSRF: 1` and, from browsers, a matching Origin
 */
const PRE_AUTH_MS = 5 * 60_000;
export const isSecure = (req) => req.secure || config.forceHttps;
const cookieName = (req) => (isSecure(req) ? '__Host-trt_sid' : 'trt_sid');
export function readSessionId(cookieHeader) {
    if (!cookieHeader)
        return null;
    for (const part of cookieHeader.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if ((k === '__Host-trt_sid' || k === 'trt_sid') && v.length) {
            const val = decodeURIComponent(v.join('='));
            if (/^[A-Za-z0-9_-]{43}$/.test(val))
                return val;
        }
    }
    return null;
}
function setCookie(req, res, value, maxAgeMs) {
    const parts = [
        `${cookieName(req)}=${value}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        `Max-Age=${Math.max(0, Math.floor(maxAgeMs / 1000))}`,
    ];
    if (isSecure(req))
        parts.push('Secure');
    res.append('Set-Cookie', parts.join('; '));
}
export function clearSessionCookie(req, res) {
    setCookie(req, res, '', 0);
}
export async function startSession(req, res, userId, stage) {
    // Rotate: drop any session the browser already holds.
    const old = readSessionId(req.headers.cookie);
    if (old)
        await store.sessions.delete(sha256(old));
    const id = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const idle = stage === 'full' ? config.sessionIdleMinutes * 60_000 : PRE_AUTH_MS;
    const absolute = stage === 'full' ? config.sessionMaxHours * 3_600_000 : PRE_AUTH_MS;
    const session = {
        idHash: sha256(id),
        userId,
        stage,
        createdAt: now,
        lastSeen: now,
        expiresAt: now + idle,
        absoluteExpiresAt: now + absolute,
        ip: req.ip ?? null,
        userAgent: (req.header('user-agent') ?? '').slice(0, 200) || null,
    };
    await store.sessions.insert(session);
    setCookie(req, res, id, absolute);
    return session;
}
/** Resolve the session from a cookie header (HTTP or websocket handshake). */
/**
 * A moderator page fires several requests at once; each used to cost two database round trips (session + user) before
 * any work. Signed-in lookups are kept for a few seconds, and dropped the moment any session or account changes
 * (sign-out, password change, disable, revoke…), so revocation still takes effect immediately.
 */
const AUTH_CACHE_MS = 5_000;
const authCache = new Map();
let hookedStore = null;
function hookStoreWrites() {
    if (hookedStore === store)
        return;
    hookedStore = store;
    authCache.clear();
    const wrap = (obj, names) => {
        for (const n of names) {
            const fn = obj[n];
            if (typeof fn !== 'function')
                continue;
            obj[n] = (...args) => {
                authCache.clear();
                return fn.apply(obj, args);
            };
        }
    };
    wrap(store.sessions, ['delete', 'deleteForUser']);
    wrap(store.users, ['update', 'delete', 'insert']);
}
export async function sessionFromCookie(cookieHeader) {
    const id = readSessionId(cookieHeader);
    if (!id)
        return null;
    hookStoreWrites();
    const key = sha256(id);
    const now = Date.now();
    const hit = authCache.get(key);
    if (hit && now - hit.at < AUTH_CACHE_MS && hit.session.expiresAt >= now && hit.session.absoluteExpiresAt >= now) {
        return { session: hit.session, user: hit.user };
    }
    const session = await store.sessions.get(key);
    if (!session || session.expiresAt < now || session.absoluteExpiresAt < now)
        return null;
    const user = await store.users.get(session.userId);
    if (!user || user.disabled)
        return null;
    if (authCache.size > 500)
        authCache.clear();
    authCache.set(key, { at: now, session, user });
    return { session, user };
}
function sameOriginOk(req) {
    const origin = req.header('origin');
    if (!origin)
        return true; // native apps and same-origin GETs don't send Origin
    const host = req.header('x-forwarded-host') ?? req.header('host');
    try {
        const o = new URL(origin);
        if (o.host === host)
            return true;
        return config.corsOrigins.includes(o.origin);
    }
    catch {
        return false;
    }
}
const deny = (req, res, status, vi, en, code) => res.status(status).json({ error: langOf(req) === 'en' ? en : vi, code });
/** Requires a fully authenticated (password + 2FA) moderator session. */
export function requireMod(opts = {}) {
    return async (req, res, next) => {
        try {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
                if (req.header('x-trt-csrf') !== '1' || !sameOriginOk(req)) {
                    return deny(req, res, 403, 'Yêu cầu bị chặn (CSRF).', 'Request blocked (CSRF).', 'CSRF');
                }
            }
            const found = await sessionFromCookie(req.headers.cookie);
            if (!found || found.session.stage !== 'full') {
                return deny(req, res, 401, 'Cần đăng nhập moderator.', 'Moderator sign-in required.', 'AUTH_REQUIRED');
            }
            const { session, user } = found;
            if (user.mustChangePassword && !opts.allowPasswordChange) {
                return deny(req, res, 403, 'Bạn cần đổi mật khẩu trước.', 'You must change your password first.', 'PASSWORD_CHANGE_REQUIRED');
            }
            if (opts.perm && !hasPermission(user, opts.perm)) {
                return deny(req, res, 403, 'Bạn chưa được owner cấp quyền này.', 'The owner has not granted you this permission.', 'FORBIDDEN');
            }
            // Sliding idle timeout (written at most once a minute to keep the database quiet).
            const now = Date.now();
            if (now - session.lastSeen > 60_000) {
                const expiresAt = Math.min(session.absoluteExpiresAt, now + config.sessionIdleMinutes * 60_000);
                await store.sessions.update(session.idHash, { lastSeen: now, expiresAt });
                Object.assign(session, { lastSeen: now, expiresAt }); // keep the cached copy in step
            }
            req.user = user;
            req.session = session;
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
/** Route-level permission check, used after requireMod(). */
export function requirePerm(perm) {
    return (req, res, next) => req.user && hasPermission(req.user, perm)
        ? next()
        : deny(req, res, 403, 'Bạn chưa được owner cấp quyền này.', 'The owner has not granted you this permission.', 'FORBIDDEN');
}
/** Pre-auth stage (password accepted, 2FA pending / enrolling). */
export async function preAuthSession(req) {
    const found = await sessionFromCookie(req.headers.cookie);
    if (!found || (found.session.stage !== 'totp' && found.session.stage !== 'enroll'))
        return null;
    return found;
}
export function csrfOk(req) {
    return req.header('x-trt-csrf') === '1' && sameOriginOk(req);
}
//# sourceMappingURL=session.js.map