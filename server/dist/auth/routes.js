import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { langOf } from '../i18n.js';
import { sniffImage, stripJpegMetadata } from '../moderation/photos.js';
import { store } from '../store/index.js';
import { getDummyHash, hashPassword, unseal, verifyPassword, verifyTotp, weakPasswordReason, } from './crypto.js';
import { DEFAULT_MOD_PERMISSIONS, effectivePermissions, normalizeRole, PERMISSIONS } from './permissions.js';
import { clearSessionCookie, csrfOk, preAuthSession, requireMod, sessionFromCookie, startSession } from './session.js';
const t = (req, vi, en) => (langOf(req) === 'en' ? en : vi);
const fail = (req, res, status, vi, en, code) => res.status(status).json({ error: t(req, vi, en), code });
const MAX_FAILS = 5;
const LOCK_BASE_MS = 15 * 60_000;
const LOCK_MAX_MS = 24 * 3_600_000;
const USERNAME = z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/);
const ID = z.string().regex(/^[A-Za-z0-9-]{8,64}$/);
/** Public view of an account (never includes hashes or secrets). */
export const publicUser = (u) => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: normalizeRole(u.role),
    permissions: effectivePermissions(u),
    avatarId: u.avatarId ?? null,
    totpEnabled: u.totpEnabled,
    mustChangePassword: u.mustChangePassword,
    disabled: u.disabled,
    lockedUntil: u.lockedUntil > Date.now() ? u.lockedUntil : 0,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
});
// ---- first run: owner from OWNER_USERNAME + OWNER_PASSWORD_HASH, or a one-time setup code in the log ----
let setupCode = null;
export async function prepareFirstRunSetup() {
    if ((await store.users.count()) > 0)
        return;
    if (config.ownerUsername && config.ownerPasswordHash) {
        const hash = normalizeOwnerHash(config.ownerPasswordHash);
        if (!/^[a-zA-Z0-9._-]{3,40}$/.test(config.ownerUsername) || !hash) {
            console.error('[auth] OWNER_USERNAME / OWNER_PASSWORD_HASH are invalid (hash must come from: npm run admin -- hash). ' +
                'If your hosting panel rewrites "$", use the colon form "scrypt:32768:8:1:<salt>:<hash>". Ignored.');
        }
        else {
            await createUser({ username: config.ownerUsername, role: 'owner', passwordHash: hash, mustChangePassword: false });
            await store.audit.log('system', 'auth.owner_bootstrapped', config.ownerUsername);
            console.log(`[auth] Owner "${config.ownerUsername}" created from environment. Sign in on /mod.`);
            return;
        }
    }
    const code = crypto.randomBytes(9).toString('base64url');
    setupCode = { code, expires: Date.now() + 60 * 60_000 };
    console.warn(`\n[auth] No moderator account exists yet.\n       Open /mod and create the owner with this one-time setup code (valid 60 min): ${code}\n       Or run: npm run admin:create\n`);
}
/**
 * Accepts the scrypt hash with "$" or ":" separators (some hosting panels and docker-compose expand "$NAME" in
 * environment values, which silently corrupts a "$"-separated hash). Returns null for anything malformed.
 */
export function normalizeOwnerHash(raw) {
    const h = raw.trim().replace(/^scrypt:/, 'scrypt$').replace(/:/g, '$');
    return /^scrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9_-]{16,}\$[A-Za-z0-9_-]{40,}$/.test(h) ? h : null;
}
export async function createUser(input) {
    const now = Date.now();
    const user = {
        id: crypto.randomUUID(),
        username: input.username,
        displayName: input.displayName?.trim() || input.username,
        role: input.role,
        permissions: input.role === 'owner' ? [] : (input.permissions ?? DEFAULT_MOD_PERMISSIONS),
        avatarId: null,
        passwordHash: input.passwordHash ?? (await hashPassword(input.password)),
        mustChangePassword: input.mustChangePassword,
        totpSecretEnc: null,
        totpEnabled: false,
        totpLastStep: 0,
        failedLogins: 0,
        lockedUntil: 0,
        disabled: false,
        createdAt: now,
        lastLoginAt: null,
        passwordChangedAt: now,
    };
    await store.users.insert(user);
    return user;
}
const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 } });
/** Password accepted and no second step: full session straight away. */
async function finishLogin(req, res, user) {
    await store.users.update(user.id, { failedLogins: 0, lockedUntil: 0, lastLoginAt: Date.now() });
    await startSession(req, res, user.id, 'full');
    await store.audit.log(user.username, 'auth.login', user.id, undefined, req.ip);
    res.json({ next: 'done', user: publicUser((await store.users.get(user.id))) });
}
export function authRouter() {
    const r = express.Router();
    const ipLimiter = rateLimit({
        windowMs: 15 * 60_000,
        limit: 20,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        handler: (req, res) => fail(req, res, 429, 'Quá nhiều lần thử, đợi 15 phút.', 'Too many attempts, wait 15 minutes.', 'RATE_LIMITED'),
    });
    // Every state-changing auth call must come from our own UI.
    r.use((req, res, next) => {
        if (req.method !== 'GET' && !csrfOk(req))
            return fail(req, res, 403, 'Yêu cầu bị chặn (CSRF).', 'Request blocked (CSRF).', 'CSRF');
        next();
    });
    r.get('/state', async (req, res) => {
        const found = await sessionFromCookie(req.headers.cookie);
        res.set('Cache-Control', 'no-store');
        res.json({
            setupRequired: setupCode !== null && (await store.users.count()) === 0,
            stage: found?.session.stage ?? null,
            user: found?.session.stage === 'full' ? publicUser(found.user) : null,
        });
    });
    r.post('/setup', ipLimiter, async (req, res) => {
        const b = z.object({ code: z.string().max(64), username: USERNAME, password: z.string().max(256) }).safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Dữ liệu không hợp lệ.', 'Invalid data.');
        if (!setupCode || setupCode.expires < Date.now() || (await store.users.count()) > 0) {
            return fail(req, res, 410, 'Chế độ thiết lập đã đóng.', 'Setup is closed.', 'SETUP_CLOSED');
        }
        const a = Buffer.from(b.data.code);
        const e = Buffer.from(setupCode.code);
        if (a.length !== e.length || !crypto.timingSafeEqual(a, e))
            return fail(req, res, 403, 'Mã thiết lập sai.', 'Wrong setup code.');
        const weak = weakPasswordReason(b.data.password, b.data.username);
        if (weak)
            return res.status(400).json({ error: langOf(req) === 'en' ? weak.en : weak.vi, code: 'WEAK_PASSWORD' });
        const user = await createUser({ username: b.data.username, role: 'owner', password: b.data.password, mustChangePassword: false });
        setupCode = null;
        await store.audit.log(user.username, 'auth.setup_owner', user.id, undefined, req.ip);
        await finishLogin(req, res, user);
    });
    r.post('/login', ipLimiter, async (req, res) => {
        const b = z.object({ username: z.string().max(64), password: z.string().max(256) }).safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Dữ liệu không hợp lệ.', 'Invalid data.');
        const user = USERNAME.safeParse(b.data.username).success ? await store.users.byUsername(b.data.username.trim()) : null;
        const now = Date.now();
        if (!user) {
            await verifyPassword(b.data.password, await getDummyHash()); // same timing as a real check
            await store.audit.log(b.data.username.slice(0, 40), 'auth.login_failed', null, { reason: 'unknown_user' }, req.ip);
            return fail(req, res, 401, 'Sai tên đăng nhập hoặc mật khẩu.', 'Wrong username or password.');
        }
        if (user.disabled)
            return fail(req, res, 403, 'Tài khoản đã bị vô hiệu hoá.', 'Account disabled.');
        if (user.lockedUntil > now) {
            res.set('Retry-After', String(Math.ceil((user.lockedUntil - now) / 1000)));
            return fail(req, res, 423, 'Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau.', 'Account temporarily locked after failed attempts.', 'LOCKED');
        }
        if (!(await verifyPassword(b.data.password, user.passwordHash))) {
            const fails = user.failedLogins + 1;
            const lockedUntil = fails >= MAX_FAILS ? now + Math.min(LOCK_MAX_MS, LOCK_BASE_MS * 2 ** (fails - MAX_FAILS)) : 0;
            await store.users.update(user.id, { failedLogins: fails, lockedUntil });
            await store.audit.log(user.username, lockedUntil ? 'auth.locked' : 'auth.login_failed', user.id, { fails }, req.ip);
            return fail(req, res, 401, 'Sai tên đăng nhập hoặc mật khẩu.', 'Wrong username or password.');
        }
        // Two-step verification is optional: accounts that turned it on are asked for the code, the others are signed in.
        if (!user.totpEnabled)
            return finishLogin(req, res, user);
        await startSession(req, res, user.id, 'totp');
        res.json({ next: 'totp' });
    });
    /** Second factor: confirm a TOTP code (completes enrollment on first login). */
    r.post('/2fa', ipLimiter, async (req, res) => {
        const pre = await preAuthSession(req);
        if (!pre)
            return fail(req, res, 401, 'Phiên đăng nhập đã hết hạn, đăng nhập lại.', 'Sign-in expired, please sign in again.', 'AUTH_REQUIRED');
        const code = z
            .string()
            .regex(/^\d{6}$/)
            .safeParse(String(req.body?.code ?? '').replace(/\s/g, ''));
        const { user, session } = pre;
        if (!code.success || !user.totpSecretEnc)
            return fail(req, res, 400, 'Mã gồm 6 chữ số.', 'The code has 6 digits.');
        const step = verifyTotp(unseal(user.totpSecretEnc), code.data, user.totpLastStep);
        if (step === null) {
            const fails = user.failedLogins + 1;
            const lockedUntil = fails >= MAX_FAILS ? Date.now() + LOCK_BASE_MS : 0;
            await store.users.update(user.id, { failedLogins: fails, lockedUntil });
            await store.audit.log(user.username, 'auth.2fa_failed', user.id, { fails }, req.ip);
            if (lockedUntil)
                await store.sessions.delete(session.idHash);
            return fail(req, res, 401, 'Mã xác thực không đúng.', 'Wrong verification code.');
        }
        await store.users.update(user.id, { totpLastStep: step, totpEnabled: true, failedLogins: 0, lockedUntil: 0, lastLoginAt: Date.now() });
        await startSession(req, res, user.id, 'full'); // rotates the session id
        await store.audit.log(user.username, session.stage === 'enroll' ? 'auth.2fa_enrolled' : 'auth.login', user.id, undefined, req.ip);
        res.json({ user: publicUser((await store.users.get(user.id))) });
    });
    r.post('/logout', async (req, res) => {
        const found = await sessionFromCookie(req.headers.cookie);
        if (found) {
            await store.sessions.delete(found.session.idHash);
            await store.audit.log(found.user.username, 'auth.logout', found.user.id, undefined, req.ip);
        }
        clearSessionCookie(req, res);
        res.json({ ok: true });
    });
    r.post('/logout-all', requireMod({ allowPasswordChange: true }), async (req, res) => {
        const n = await store.sessions.deleteForUser(req.user.id);
        await store.audit.log(req.user.username, 'auth.logout_all', req.user.id, { sessions: n }, req.ip);
        clearSessionCookie(req, res);
        res.json({ ok: true, sessions: n });
    });
    r.post('/password', requireMod({ allowPasswordChange: true }), async (req, res) => {
        const b = z.object({ current: z.string().max(256), next: z.string().max(256) }).safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Dữ liệu không hợp lệ.', 'Invalid data.');
        const user = req.user;
        if (!(await verifyPassword(b.data.current, user.passwordHash)))
            return fail(req, res, 401, 'Mật khẩu hiện tại không đúng.', 'Current password is wrong.');
        const weak = weakPasswordReason(b.data.next, user.username);
        if (weak)
            return res.status(400).json({ error: langOf(req) === 'en' ? weak.en : weak.vi, code: 'WEAK_PASSWORD' });
        await store.users.update(user.id, { passwordHash: await hashPassword(b.data.next), mustChangePassword: false, passwordChangedAt: Date.now() });
        // Every other session of this account is revoked; this one is rotated.
        await store.sessions.deleteForUser(user.id);
        await startSession(req, res, user.id, 'full');
        await store.audit.log(user.username, 'auth.password_changed', user.id, undefined, req.ip);
        res.json({ ok: true });
    });
    r.patch('/profile', requireMod(), async (req, res) => {
        const b = z.object({ displayName: z.string().trim().min(1).max(60) }).strict().safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Tên hiển thị 1–60 ký tự.', 'Display name: 1–60 characters.');
        await store.users.update(req.user.id, { displayName: b.data.displayName });
        res.json({ user: publicUser((await store.users.get(req.user.id))) });
    });
    // ---------------- avatars (cropped on the client to 256×256, stored in MongoDB GridFS) ----------------
    r.get('/avatars', requireMod(), async (req, res) => {
        res.json({ avatars: await store.avatars.list(req.user.id), current: req.user.avatarId, ...(await quota()) });
    });
    r.post('/avatar', requireMod(), avatarUpload.single('avatar'), async (req, res) => {
        const file = req.file;
        if (!file)
            return fail(req, res, 400, 'Chưa chọn ảnh.', 'No image selected.');
        const mime = sniffImage(file.buffer);
        if (!mime)
            return fail(req, res, 400, 'Chỉ nhận ảnh JPEG, PNG hoặc WebP.', 'Only JPEG, PNG or WebP images.');
        const data = mime === 'image/jpeg' ? stripJpegMetadata(file.buffer) : file.buffer;
        if (data.length > config.avatarMaxBytes) {
            return fail(req, res, 413, `Ảnh đại diện tối đa ${config.avatarMaxBytes / 1024} KB.`, `Avatar must be at most ${config.avatarMaxBytes / 1024} KB.`);
        }
        const user = req.user;
        // Keep the newest N per user: drop the oldest ones that are not the current avatar.
        const existing = await store.avatars.list(user.id);
        for (const old of existing.slice(config.avatarKeepPerUser - 1))
            if (old.id !== user.avatarId)
                await store.avatars.delete(old.id);
        const { total } = await store.avatars.usage();
        if (total + data.length > config.avatarQuotaBytes) {
            return fail(req, res, 507, 'Đã hết dung lượng lưu ảnh đại diện của nhóm. Owner cần xoá bớt ảnh cũ.', 'Team avatar storage is full. The owner must remove old images.', 'QUOTA');
        }
        const id = crypto.randomUUID();
        await store.avatars.put({ id, userId: user.id, mime, size: data.length, createdAt: Date.now() }, data);
        await store.users.update(user.id, { avatarId: id });
        res.status(201).json({ avatarId: id, ...(await quota()) });
    });
    r.put('/avatar', requireMod(), async (req, res) => {
        const b = z.object({ id: ID.nullable() }).strict().safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Dữ liệu không hợp lệ.', 'Invalid data.');
        if (b.data.id) {
            const mine = (await store.avatars.list(req.user.id)).some((a) => a.id === b.data.id);
            if (!mine)
                return fail(req, res, 404, 'Không tìm thấy ảnh.', 'Image not found.');
        }
        await store.users.update(req.user.id, { avatarId: b.data.id });
        res.json({ avatarId: b.data.id });
    });
    r.delete('/avatars/:id', requireMod(), async (req, res) => {
        const id = ID.safeParse(req.params.id);
        if (!id.success || !(await store.avatars.list(req.user.id)).some((a) => a.id === id.data))
            return fail(req, res, 404, 'Không tìm thấy ảnh.', 'Image not found.');
        await store.avatars.delete(id.data);
        if (req.user.avatarId === id.data)
            await store.users.update(req.user.id, { avatarId: null });
        res.json({ ok: true, ...(await quota()) });
    });
    return r;
}
async function quota() {
    const { total } = await store.avatars.usage();
    return { quotaUsed: total, quotaTotal: config.avatarQuotaBytes, maxBytes: config.avatarMaxBytes, keepPerUser: config.avatarKeepPerUser };
}
/** Team area: everyone signed in can see the team; only the owner manages it. */
export function teamRouter() {
    const r = express.Router();
    r.use(requireMod());
    r.get('/members', async (_req, res) => {
        const users = (await store.users.list()).sort((a, b) => Number(normalizeRole(b.role) === 'owner') - Number(normalizeRole(a.role) === 'owner'));
        res.json({ members: users.map(publicUser), maxModerators: config.maxModerators, permissions: PERMISSIONS });
    });
    /** Avatars are only served to signed-in team members (private, cacheable by the browser for a day). */
    r.get('/avatar/:id', async (req, res) => {
        const id = ID.safeParse(req.params.id);
        const a = id.success ? await store.avatars.get(id.data) : null;
        if (!a)
            return res.status(404).end();
        res.set({ 'Content-Type': a.meta.mime, 'Cache-Control': 'private, max-age=86400, immutable', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        res.send(a.data);
    });
    // ---- owner only ----
    const owner = express.Router();
    owner.use(requireMod({ perm: 'team.manage' }));
    owner.get('/storage', async (_req, res) => {
        const usage = await store.avatars.usage();
        res.json({ ...usage, quota: config.avatarQuotaBytes, maxBytes: config.avatarMaxBytes, keepPerUser: config.avatarKeepPerUser });
    });
    owner.post('/members', async (req, res) => {
        const b = z
            .object({
            username: USERNAME,
            displayName: z.string().trim().max(60).nullish(),
            password: z.string().max(256),
            permissions: z.array(z.enum(PERMISSIONS)).optional(),
        })
            .safeParse(req.body);
        if (!b.success) {
            // say which field is wrong instead of always blaming the username
            const field = String(b.error.issues[0]?.path[0] ?? '');
            if (field === 'displayName')
                return fail(req, res, 400, 'Tên hiển thị tối đa 60 ký tự.', 'Display name: at most 60 characters.');
            if (field === 'password')
                return fail(req, res, 400, 'Cần nhập mật khẩu.', 'A password is required.');
            if (field === 'permissions')
                return fail(req, res, 400, 'Quyền không hợp lệ, tải lại trang rồi thử lại.', 'Unknown permission, reload the page and retry.');
            return fail(req, res, 400, 'Tên đăng nhập 3–40 ký tự, không dấu, không khoảng trắng (chữ, số, . _ -).', 'Username: 3–40 chars, no spaces or accents (letters, digits, . _ -).');
        }
        const mods = (await store.users.list()).filter((u) => normalizeRole(u.role) === 'mod');
        if (mods.length >= config.maxModerators) {
            return fail(req, res, 409, `Nhóm đã đủ ${config.maxModerators} moderator.`, `The team already has ${config.maxModerators} moderators.`, 'TEAM_FULL');
        }
        if (await store.users.byUsername(b.data.username))
            return fail(req, res, 409, 'Tên đăng nhập đã tồn tại.', 'Username already exists.');
        const weak = weakPasswordReason(b.data.password, b.data.username);
        if (weak)
            return res.status(400).json({ error: langOf(req) === 'en' ? weak.en : weak.vi, code: 'WEAK_PASSWORD' });
        // Moderators start with a temporary password and choose their own at first sign-in.
        const user = await createUser({ ...b.data, displayName: b.data.displayName || undefined, role: 'mod', mustChangePassword: true });
        await store.audit.log(req.user.username, 'team.member_created', user.id, { username: user.username, permissions: user.permissions }, req.ip);
        res.status(201).json({ member: publicUser(user) });
    });
    owner.patch('/members/:id', async (req, res) => {
        const b = z
            .object({
            disabled: z.boolean().optional(),
            permissions: z.array(z.enum(PERMISSIONS)).optional(),
            resetTotp: z.boolean().optional(),
            unlock: z.boolean().optional(),
            password: z.string().max(256).optional(),
            displayName: z.string().trim().min(1).max(60).optional(),
        })
            .strict()
            .safeParse(req.body);
        if (!b.success)
            return fail(req, res, 400, 'Dữ liệu không hợp lệ.', 'Invalid data.');
        const id = ID.safeParse(req.params.id);
        const target = id.success ? await store.users.get(id.data) : null;
        if (!target)
            return fail(req, res, 404, 'Không tìm thấy tài khoản.', 'Account not found.');
        if (normalizeRole(target.role) === 'owner' && (b.data.disabled || b.data.permissions || b.data.resetTotp || b.data.password)) {
            return fail(req, res, 400, 'Không thể chỉnh quyền hay khoá tài khoản owner.', 'The owner account cannot be restricted here.');
        }
        const patch = {};
        if (b.data.disabled !== undefined)
            patch.disabled = b.data.disabled;
        if (b.data.permissions)
            patch.permissions = [...new Set(b.data.permissions)];
        if (b.data.displayName)
            patch.displayName = b.data.displayName;
        if (b.data.resetTotp)
            Object.assign(patch, { totpEnabled: false, totpSecretEnc: null, totpLastStep: 0 });
        if (b.data.unlock)
            Object.assign(patch, { failedLogins: 0, lockedUntil: 0 });
        if (b.data.password) {
            const weak = weakPasswordReason(b.data.password, target.username);
            if (weak)
                return res.status(400).json({ error: langOf(req) === 'en' ? weak.en : weak.vi, code: 'WEAK_PASSWORD' });
            Object.assign(patch, { passwordHash: await hashPassword(b.data.password), mustChangePassword: true, passwordChangedAt: Date.now() });
        }
        await store.users.update(target.id, patch);
        // Security-relevant changes end the member's sessions immediately (permission changes apply on the next request anyway).
        if (b.data.disabled || b.data.resetTotp || b.data.password)
            await store.sessions.deleteForUser(target.id);
        await store.audit.log(req.user.username, 'team.member_updated', target.id, { ...b.data, password: b.data.password ? '***' : undefined }, req.ip);
        res.json({ member: publicUser((await store.users.get(target.id))) });
    });
    owner.post('/members/:id/revoke-sessions', async (req, res) => {
        const id = ID.safeParse(req.params.id);
        if (!id.success)
            return fail(req, res, 404, 'Không tìm thấy tài khoản.', 'Account not found.');
        const n = await store.sessions.deleteForUser(id.data);
        await store.audit.log(req.user.username, 'team.sessions_revoked', id.data, { sessions: n }, req.ip);
        res.json({ ok: true, sessions: n });
    });
    owner.delete('/members/:id/avatars', async (req, res) => {
        const id = ID.safeParse(req.params.id);
        if (!id.success)
            return fail(req, res, 404, 'Không tìm thấy tài khoản.', 'Account not found.');
        for (const a of await store.avatars.list(id.data))
            await store.avatars.delete(a.id);
        await store.users.update(id.data, { avatarId: null });
        await store.audit.log(req.user.username, 'team.avatars_cleared', id.data, undefined, req.ip);
        res.json({ ok: true });
    });
    r.use(owner);
    return r;
}
//# sourceMappingURL=routes.js.map