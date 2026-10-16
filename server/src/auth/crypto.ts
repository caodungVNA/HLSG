import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

// ---------------------------------------------------------------------------
// Passwords: scrypt (memory-hard), per-user random salt, constant-time compare.
// Format: scrypt$N$r$p$salt$hash (base64url)
// ---------------------------------------------------------------------------
const SCRYPT = { N: 1 << 15, r: 8, p: 1, keylen: 64, maxmem: 128 * 1024 * 1024 };

function scryptAsync(password: string, salt: Buffer, N: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password.normalize('NFKC'), salt, SCRYPT.keylen, { N, r, p, maxmem: SCRYPT.maxmem }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scryptAsync(password, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64url'), hash.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, N, r, p, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'), Number(N), Number(r), Number(p));
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** A precomputed hash used to spend the same time on unknown usernames (no user-enumeration timing leak). */
let dummyHash: Promise<string> | null = null;
export const getDummyHash = () => (dummyHash ??= hashPassword(crypto.randomBytes(16).toString('hex')));

const COMMON = new Set(['password', '123456789012', 'qwertyuiopas', 'trackerrt', 'matkhau', 'admin', 'administrator', '1234567890ab']);

/** Returns a reason the password is too weak, or null. */
export function weakPasswordReason(pw: string, username: string): { vi: string; en: string } | null {
  if (pw.length < 12) return { vi: 'Mật khẩu cần tối thiểu 12 ký tự.', en: 'Password must be at least 12 characters.' };
  if (pw.length > 256) return { vi: 'Mật khẩu quá dài.', en: 'Password is too long.' };
  const lower = pw.toLowerCase();
  if (COMMON.has(lower) || lower.includes(username.toLowerCase())) return { vi: 'Mật khẩu quá dễ đoán.', en: 'Password is too easy to guess.' };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  if (classes < 3) return { vi: 'Dùng ít nhất 3 loại: chữ thường, chữ hoa, số, ký tự đặc biệt.', en: 'Use at least 3 of: lowercase, uppercase, digits, symbols.' };
  return null;
}

// ---------------------------------------------------------------------------
// TOTP (RFC 6238): SHA-1, 6 digits, 30 s step, ±1 step tolerance, replay protection via last used step.
// ---------------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, '').replace(/\s/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error('invalid base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

export function totpAt(secretB32: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secretB32)).update(counter).digest();
  const offset = h[h.length - 1] & 0xf;
  const code = (h.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

/** Returns the matched time step (to store for replay protection) or null. */
export function verifyTotp(secretB32: string, code: string, lastUsedStep: number, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / 30_000);
  for (const s of [step, step - 1, step + 1]) {
    if (s <= lastUsedStep) continue; // each code works once
    const expected = Buffer.from(totpAt(secretB32, s));
    if (crypto.timingSafeEqual(expected, Buffer.from(code))) return s;
  }
  return null;
}

export const otpauthUri = (secret: string, username: string) =>
  `otpauth://totp/${encodeURIComponent(`TrackerRT:${username}`)}?secret=${secret}&issuer=TrackerRT&algorithm=SHA1&digits=6&period=30`;

// ---------------------------------------------------------------------------
// Secret box: AES-256-GCM for data at rest (2FA secrets). Key from SECRET_KEY or an auto-generated key file.
// ---------------------------------------------------------------------------
let key: Buffer | null = null;
function dataKey(): Buffer {
  if (key) return key;
  const raw = config.secretKey;
  if (raw) {
    const k = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (k.length !== 32) throw new Error('SECRET_KEY must be 32 bytes (64 hex chars or base64)');
    return (key = k);
  }
  const file = path.join(config.dataDir, 'secret.key');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return (key = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex'));
}

export function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', dataKey(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), enc.toString('base64url')].join('.');
}

export function unseal(sealed: string): string {
  const [v, iv, tag, enc] = sealed.split('.');
  if (v !== 'v1') throw new Error('unknown sealed format');
  const d = crypto.createDecipheriv('aes-256-gcm', dataKey(), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64url')), d.final()]).toString('utf8');
}

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
