import crypto from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Account } from '../accounts.js';
import type { Report, ReportStatus } from '../types.js';
import type { AiFeedbackRow, AuditEntry, Device, Feedback, ReportQuery, Session, Store, User } from './types.js';

type Row = Record<string, unknown>;
const j = (v: unknown) => JSON.stringify(v);
const pj = <T>(v: unknown, d: T): T => (v ? (JSON.parse(v as string) as T) : d);

/** SQLite store (node:sqlite, WAL). Used for local development, tests and single-server deployments. */
export class SqliteStore implements Store {
  readonly kind = 'sqlite' as const;
  private db: DatabaseSync;

  constructor(file: string) {
    this.db = new DatabaseSync(file);
  }

  async init() {
    this.db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY, platform TEXT, trust REAL NOT NULL DEFAULT 0.4, reports_ok INTEGER NOT NULL DEFAULT 0,
  reports_bad INTEGER NOT NULL DEFAULT 0, banned INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, device_id TEXT NOT NULL, status TEXT NOT NULL, type TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER, doc TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, lat, lng);
CREATE INDEX IF NOT EXISTS idx_reports_device ON reports(device_id, created_at);
CREATE TABLE IF NOT EXISTS votes (report_id TEXT NOT NULL, device_id TEXT NOT NULL, value INTEGER NOT NULL, weight REAL NOT NULL,
  created_at INTEGER NOT NULL, PRIMARY KEY (report_id, device_id));
-- the PK (report_id, device_id) already covers tallies by report; a device_id index speeds a device's data-deletion
CREATE INDEX IF NOT EXISTS idx_votes_device ON votes(device_id);
CREATE TABLE IF NOT EXISTS photo_hashes (hash TEXT PRIMARY KEY, report_id TEXT NOT NULL, verdict TEXT NOT NULL DEFAULT 'unknown', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, device_id TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, doc TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, created_at);
CREATE INDEX IF NOT EXISTS idx_feedback_device ON feedback(device_id, created_at);
CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, data TEXT, ip TEXT, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
CREATE TABLE IF NOT EXISTS ai_feedback (report_id TEXT PRIMARY KEY, type TEXT NOT NULL, correct INTEGER NOT NULL, mod_decision TEXT NOT NULL,
  created_at INTEGER NOT NULL, doc TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_ai_feedback_type ON ai_feedback(type, created_at);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, doc TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS avatars (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS idx_avatars_user ON avatars(user_id, created_at);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, doc TEXT NOT NULL);
`);
  }

  async close() {
    this.db.close();
  }

  private all(sql: string, ...p: SQLInputValue[]) {
    return this.db.prepare(sql).all(...p) as Row[];
  }
  private one(sql: string, ...p: SQLInputValue[]) {
    return this.db.prepare(sql).get(...p) as Row | undefined;
  }
  private run(sql: string, ...p: SQLInputValue[]) {
    return this.db.prepare(sql).run(...p);
  }

  reports: Store['reports'] = {
    insert: async (r) => {
      this.run(
        `INSERT INTO reports (id, device_id, status, type, lat, lng, created_at, expires_at, doc) VALUES (?,?,?,?,?,?,?,?,?)`,
        r.id, r.deviceId, r.status, r.type, r.lat, r.lng, r.createdAt, r.expiresAt, j(r),
      );
    },
    save: async (r) => {
      r.updatedAt = Date.now();
      this.run(`UPDATE reports SET status=?, type=?, lat=?, lng=?, expires_at=?, doc=? WHERE id=?`, r.status, r.type, r.lat, r.lng, r.expiresAt, j(r), r.id);
    },
    get: async (id) => {
      const row = this.one('SELECT doc FROM reports WHERE id = ?', id);
      return row ? (JSON.parse(row.doc as string) as Report) : null;
    },
    delete: async (id) => {
      this.run('DELETE FROM reports WHERE id = ?', id);
      this.run('DELETE FROM votes WHERE report_id = ?', id);
    },
    list: async (q: ReportQuery) => {
      const where: string[] = [];
      const p: SQLInputValue[] = [];
      if (q.statuses?.length) {
        where.push(`status IN (${q.statuses.map(() => '?').join(',')})`);
        p.push(...q.statuses);
      }
      if (q.bbox) {
        where.push('lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?');
        p.push(q.bbox.s, q.bbox.n, q.bbox.w, q.bbox.e);
      }
      if (q.deviceId) {
        where.push('device_id = ?');
        p.push(q.deviceId);
      }
      if (q.since) {
        where.push('created_at >= ?');
        p.push(q.since);
      }
      const limit = Math.min(Math.max(1, q.limit ?? 500), 2000);
      return this.all(`SELECT doc FROM reports ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${limit}`, ...p).map(
        (r) => JSON.parse(r.doc as string) as Report,
      );
    },
    countByDeviceSince: async (deviceId, since) => Number(this.one('SELECT COUNT(*) c FROM reports WHERE device_id=? AND created_at>=?', deviceId, since)!.c),
    expireDue: async (now) => {
      const due = this.all(`SELECT doc FROM reports WHERE status='active' AND expires_at IS NOT NULL AND expires_at < ?`, now).map(
        (r) => JSON.parse(r.doc as string) as Report,
      );
      for (const r of due) {
        r.status = 'expired';
        await this.reports.save(r);
      }
      return due;
    },
  };

  private rowToDevice = (r: Row): Device => ({
    id: r.id as string,
    platform: (r.platform as string) ?? null,
    trust: r.trust as number,
    reportsOk: r.reports_ok as number,
    reportsBad: r.reports_bad as number,
    banned: Boolean(r.banned),
    createdAt: r.created_at as number,
    lastSeen: r.last_seen as number,
  });

  devices: Store['devices'] = {
    touch: async (id, platform) => {
      const now = Date.now();
      this.run(
        `INSERT INTO devices (id, platform, created_at, last_seen) VALUES (?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen, platform=COALESCE(excluded.platform, devices.platform)`,
        id, platform ?? null, now, now,
      );
      return (await this.devices.get(id))!;
    },
    get: async (id) => {
      const r = this.one('SELECT * FROM devices WHERE id = ?', id);
      return r ? this.rowToDevice(r) : null;
    },
    adjustTrust: async (id, delta, outcome) => {
      this.run(
        `UPDATE devices SET trust=MAX(0, MIN(1, trust + ?)), reports_ok=reports_ok + ?, reports_bad=reports_bad + ? WHERE id=?`,
        delta, outcome === 'ok' ? 1 : 0, outcome === 'bad' ? 1 : 0, id,
      );
    },
    setBanned: async (id, banned) => {
      this.run('UPDATE devices SET banned=? WHERE id=?', banned ? 1 : 0, id);
    },
    list: async (limit, orderBy) =>
      this.all(`SELECT * FROM devices ORDER BY ${orderBy === 'trust' ? 'trust' : 'last_seen'} DESC LIMIT ?`, limit).map(this.rowToDevice),
  };

  votes: Store['votes'] = {
    upsert: async (reportId, deviceId, value, weight) => {
      this.run(
        `INSERT INTO votes (report_id, device_id, value, weight, created_at) VALUES (?,?,?,?,?)
         ON CONFLICT(report_id, device_id) DO UPDATE SET value=excluded.value, weight=excluded.weight, created_at=excluded.created_at`,
        reportId, deviceId, value, weight, Date.now(),
      );
    },
    tally: async (reportId) => {
      const r = this.one(
        `SELECT SUM(CASE WHEN value>0 THEN 1 ELSE 0 END) up, SUM(CASE WHEN value<0 THEN 1 ELSE 0 END) down, COALESCE(SUM(value*weight),0) score
         FROM votes WHERE report_id=?`,
        reportId,
      )!;
      return { up: Number(r.up ?? 0), down: Number(r.down ?? 0), score: Number(r.score ?? 0) };
    },
    forReport: async (reportId) =>
      this.all('SELECT device_id, value FROM votes WHERE report_id=?', reportId).map((r) => ({ deviceId: r.device_id as string, value: r.value as number })),
    confirmations: async (reportId, excludeDeviceId) =>
      Number(this.one('SELECT COUNT(*) c FROM votes WHERE report_id=? AND device_id!=? AND value>0 AND weight>=0.4', reportId, excludeDeviceId)!.c),
  };

  photoHashes: Store['photoHashes'] = {
    find: async (hash) => {
      const r = this.one('SELECT report_id, verdict FROM photo_hashes WHERE hash=?', hash);
      return r ? { reportId: r.report_id as string, verdict: r.verdict as string } : null;
    },
    add: async (hash, reportId) => {
      this.run('INSERT OR IGNORE INTO photo_hashes (hash, report_id, created_at) VALUES (?,?,?)', hash, reportId, Date.now());
    },
    setVerdict: async (hashes, verdict) => {
      for (const h of hashes) this.run('UPDATE photo_hashes SET verdict=? WHERE hash=?', verdict, h);
    },
  };

  feedback: Store['feedback'] = {
    insert: async (f) => {
      this.run('INSERT INTO feedback (id, device_id, status, created_at, doc) VALUES (?,?,?,?,?)', f.id, f.deviceId, f.status, f.createdAt, j(f));
    },
    list: async (status) =>
      (status
        ? this.all('SELECT doc FROM feedback WHERE status=? ORDER BY created_at DESC LIMIT 500', status)
        : this.all('SELECT doc FROM feedback ORDER BY created_at DESC LIMIT 500')
      ).map((r) => JSON.parse(r.doc as string) as Feedback),
    listForDevice: async (deviceId) =>
      this.all('SELECT doc FROM feedback WHERE device_id=? ORDER BY created_at DESC LIMIT 50', deviceId).map((r) => JSON.parse(r.doc as string) as Feedback),
    update: async (id, patch) => {
      const r = this.one('SELECT doc FROM feedback WHERE id=?', id);
      if (!r) return;
      const f = { ...(JSON.parse(r.doc as string) as Feedback), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)), updatedAt: Date.now() };
      this.run('UPDATE feedback SET status=?, doc=? WHERE id=?', f.status, j(f), id);
    },
  };

  audit: Store['audit'] = {
    log: async (actor, action, target, data, ip) => {
      this.run(
        'INSERT INTO audit_log (id, actor, action, target, data, ip, created_at) VALUES (?,?,?,?,?,?,?)',
        crypto.randomUUID(), actor, action, target ?? null, data === undefined ? null : j(data), ip ?? null, Date.now(),
      );
    },
    list: async (limit) =>
      this.all('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?', limit).map(
        (r): AuditEntry => ({
          id: r.id as string,
          actor: r.actor as string,
          action: r.action as string,
          target: (r.target as string) ?? null,
          data: pj(r.data, null),
          ip: (r.ip as string) ?? null,
          createdAt: r.created_at as number,
        }),
      ),
  };

  aiFeedback: Store['aiFeedback'] = {
    has: async (reportId) => Boolean(this.one('SELECT 1 FROM ai_feedback WHERE report_id = ?', reportId)),
    upsert: async (row) => {
      this.run(
        `INSERT INTO ai_feedback (report_id, type, correct, mod_decision, created_at, doc) VALUES (?,?,?,?,?,?)
         ON CONFLICT(report_id) DO UPDATE SET type=excluded.type, correct=excluded.correct, mod_decision=excluded.mod_decision,
           created_at=excluded.created_at, doc=excluded.doc`,
        row.reportId, row.type, row.correct ? 1 : 0, row.modDecision, row.createdAt, j(row),
      );
    },
    recent: async (type, filter, limit) => {
      const where = ['type = ?'];
      const p: SQLInputValue[] = [type];
      if (filter.correct !== undefined) {
        where.push('correct = ?');
        p.push(filter.correct ? 1 : 0);
      }
      if (filter.modDecision) {
        where.push('mod_decision = ?');
        p.push(filter.modDecision);
      }
      return this.all(`SELECT doc FROM ai_feedback WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ?`, ...p, limit).map(
        (r) => JSON.parse(r.doc as string) as AiFeedbackRow,
      );
    },
    decisions: async (type, limit) =>
      this.all('SELECT doc FROM ai_feedback WHERE type=? ORDER BY created_at DESC LIMIT ?', type, limit).map((r) => {
        const d = JSON.parse(r.doc as string) as AiFeedbackRow;
        return { aiDecision: d.aiDecision, modDecision: d.modDecision };
      }),
  };

  users: Store['users'] = {
    count: async () => Number(this.one('SELECT COUNT(*) c FROM users')!.c),
    get: async (id) => {
      const r = this.one('SELECT doc FROM users WHERE id=?', id);
      return r ? (JSON.parse(r.doc as string) as User) : null;
    },
    byUsername: async (username) => {
      const r = this.one('SELECT doc FROM users WHERE username=?', username);
      return r ? (JSON.parse(r.doc as string) as User) : null;
    },
    insert: async (u) => {
      this.run('INSERT INTO users (id, username, doc) VALUES (?,?,?)', u.id, u.username, j(u));
    },
    update: async (id, patch) => {
      const u = await this.users.get(id);
      if (!u) return;
      const next = { ...u, ...patch };
      this.run('UPDATE users SET username=?, doc=? WHERE id=?', next.username, j(next), id);
    },
    list: async () => this.all('SELECT doc FROM users ORDER BY username').map((r) => JSON.parse(r.doc as string) as User),
  };

  sessions: Store['sessions'] = {
    insert: async (s) => {
      this.run('INSERT INTO sessions (id_hash, user_id, expires_at, doc) VALUES (?,?,?,?)', s.idHash, s.userId, s.expiresAt, j(s));
    },
    get: async (idHash) => {
      const r = this.one('SELECT doc FROM sessions WHERE id_hash=?', idHash);
      return r ? (JSON.parse(r.doc as string) as Session) : null;
    },
    update: async (idHash, patch) => {
      const s = await this.sessions.get(idHash);
      if (!s) return;
      const next = { ...s, ...patch };
      this.run('UPDATE sessions SET expires_at=?, doc=? WHERE id_hash=?', next.expiresAt, j(next), idHash);
    },
    delete: async (idHash) => {
      this.run('DELETE FROM sessions WHERE id_hash=?', idHash);
    },
    deleteForUser: async (userId) => Number(this.run('DELETE FROM sessions WHERE user_id=?', userId).changes),
    purgeExpired: async (now) => {
      this.run('DELETE FROM sessions WHERE expires_at < ?', now);
    },
  };

  avatars: Store['avatars'] = {
    put: async (m, data) => {
      this.run('INSERT INTO avatars (id, user_id, mime, size, created_at, data) VALUES (?,?,?,?,?,?)', m.id, m.userId, m.mime, m.size, m.createdAt, data);
    },
    get: async (id) => {
      const r = this.one('SELECT * FROM avatars WHERE id=?', id);
      if (!r) return null;
      return {
        meta: { id: r.id as string, userId: r.user_id as string, mime: r.mime as string, size: r.size as number, createdAt: r.created_at as number },
        data: Buffer.from(r.data as Uint8Array),
      };
    },
    list: async (userId) =>
      this.all('SELECT id, user_id, mime, size, created_at FROM avatars WHERE user_id=? ORDER BY created_at DESC', userId).map((r) => ({
        id: r.id as string,
        userId: r.user_id as string,
        mime: r.mime as string,
        size: r.size as number,
        createdAt: r.created_at as number,
      })),
    delete: async (id) => {
      this.run('DELETE FROM avatars WHERE id=?', id);
    },
    usage: async () => {
      const byUser: Record<string, number> = {};
      let total = 0;
      for (const r of this.all('SELECT user_id, SUM(size) s FROM avatars GROUP BY user_id')) {
        byUser[r.user_id as string] = Number(r.s);
        total += Number(r.s);
      }
      return { total, byUser };
    },
  };

  async eraseDevice(deviceId: string) {
    const rows = this.all('SELECT id, doc FROM reports WHERE device_id = ?', deviceId);
    const photos = rows.flatMap((r) => ((JSON.parse(r.doc as string) as Report).photos ?? []).map((p) => p.split('/').pop() ?? '')).filter(Boolean);
    let votes = 0;
    for (const r of rows) {
      votes += Number(this.run('DELETE FROM votes WHERE report_id = ?', r.id as string).changes);
      this.run('DELETE FROM photo_hashes WHERE report_id = ?', r.id as string);
    }
    const reports = Number(this.run('DELETE FROM reports WHERE device_id = ?', deviceId).changes);
    votes += Number(this.run('DELETE FROM votes WHERE device_id = ?', deviceId).changes);
    const feedback = Number(this.run('DELETE FROM feedback WHERE device_id = ?', deviceId).changes);
    this.run('DELETE FROM devices WHERE id = ?', deviceId);
    return { reports, votes, feedback, photos };
  }

  accounts: Store['accounts'] = {
    all: async () => this.all('SELECT doc FROM accounts').map((r) => pj<Account | null>(r.doc, null)).filter((a): a is Account => a !== null),
    save: async (a) => {
      this.run('INSERT INTO accounts (id, doc) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET doc=excluded.doc', a.id, j(a));
    },
    delete: async (id) => {
      this.run('DELETE FROM accounts WHERE id=?', id);
    },
  };

  settings: Store['settings'] = {
    get: async (key) => {
      const r = this.one('SELECT value FROM settings WHERE key=?', key);
      return r ? pj(r.value, null) : null;
    },
    set: async (key, value) => {
      this.run('INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at', key, j(value), Date.now());
    },
  };

  async stats() {
    const c = (sql: string, ...p: SQLInputValue[]) => Number(this.one(sql, ...p)!.c);
    const dayAgo = Date.now() - 86_400_000;
    const byStatus = (s: ReportStatus) => c(`SELECT COUNT(*) c FROM reports WHERE status=?`, s);
    return {
      reportsActive: byStatus('active'),
      reportsNeedsReview: byStatus('needs_review'),
      reportsPending: byStatus('pending'),
      reports24h: c('SELECT COUNT(*) c FROM reports WHERE created_at >= ?', dayAgo),
      feedbackOpen: c(`SELECT COUNT(*) c FROM feedback WHERE status IN ('open','in_progress')`),
      devices24h: c('SELECT COUNT(*) c FROM devices WHERE last_seen >= ?', dayAgo),
      devicesTotal: c('SELECT COUNT(*) c FROM devices'),
    };
  }
}
