import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import type { Report, ReportStatus } from './types.js';
import type { Bbox } from './geo.js';

export const db = new DatabaseSync(process.env.TRACKERRT_DB === ':memory:' ? ':memory:' : config.dbPath);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  platform TEXT,
  trust REAL NOT NULL DEFAULT 0.4,
  reports_ok INTEGER NOT NULL DEFAULT 0,
  reports_bad INTEGER NOT NULL DEFAULT 0,
  banned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  type TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  line TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  photos TEXT NOT NULL DEFAULT '[]',
  photo_hashes TEXT NOT NULL DEFAULT '[]',
  severity TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL,
  verified_by TEXT,
  ai TEXT,
  flags TEXT NOT NULL DEFAULT '[]',
  upvotes INTEGER NOT NULL DEFAULT 0,
  downvotes INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  reporter_lat REAL,
  reporter_lng REAL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER,
  reviewed_by TEXT,
  review_note TEXT,
  source TEXT NOT NULL DEFAULT 'user'
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_geo ON reports(lat, lng);
CREATE INDEX IF NOT EXISTS idx_reports_device ON reports(device_id, created_at);

CREATE TABLE IF NOT EXISTS votes (
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  value INTEGER NOT NULL,
  weight REAL NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (report_id, device_id)
);

CREATE TABLE IF NOT EXISTS photo_hashes (
  hash TEXT PRIMARY KEY,
  report_id TEXT NOT NULL,
  verdict TEXT NOT NULL DEFAULT 'unknown',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  contact TEXT,
  lat REAL,
  lng REAL,
  status TEXT NOT NULL DEFAULT 'open',
  response TEXT,
  handled_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  data TEXT,
  created_at INTEGER NOT NULL
);
`);

type Row = Record<string, unknown>;

function rowToReport(r: Row): Report {
  return {
    id: r.id as string,
    deviceId: r.device_id as string,
    type: r.type as Report['type'],
    lat: r.lat as number,
    lng: r.lng as number,
    line: r.line ? JSON.parse(r.line as string) : null,
    title: r.title as string,
    description: r.description as string,
    photos: JSON.parse(r.photos as string),
    photoHashes: JSON.parse(r.photo_hashes as string),
    severity: r.severity as Report['severity'],
    status: r.status as ReportStatus,
    verifiedBy: (r.verified_by as Report['verifiedBy']) ?? null,
    ai: r.ai ? JSON.parse(r.ai as string) : null,
    flags: JSON.parse(r.flags as string),
    upvotes: r.upvotes as number,
    downvotes: r.downvotes as number,
    score: r.score as number,
    reporterLat: (r.reporter_lat as number | null) ?? null,
    reporterLng: (r.reporter_lng as number | null) ?? null,
    createdAt: r.created_at as number,
    updatedAt: r.updated_at as number,
    expiresAt: (r.expires_at as number | null) ?? null,
    reviewedBy: (r.reviewed_by as string | null) ?? null,
    reviewNote: (r.review_note as string | null) ?? null,
    source: r.source as Report['source'],
  };
}

const insertReportStmt = db.prepare(`
INSERT INTO reports (id, device_id, type, lat, lng, line, title, description, photos, photo_hashes, severity, status,
  verified_by, ai, flags, upvotes, downvotes, score, reporter_lat, reporter_lng, created_at, updated_at, expires_at,
  reviewed_by, review_note, source)
VALUES (:id, :device_id, :type, :lat, :lng, :line, :title, :description, :photos, :photo_hashes, :severity, :status,
  :verified_by, :ai, :flags, :upvotes, :downvotes, :score, :reporter_lat, :reporter_lng, :created_at, :updated_at,
  :expires_at, :reviewed_by, :review_note, :source)`);

function reportParams(r: Report) {
  return {
    id: r.id,
    device_id: r.deviceId,
    type: r.type,
    lat: r.lat,
    lng: r.lng,
    line: r.line ? JSON.stringify(r.line) : null,
    title: r.title,
    description: r.description,
    photos: JSON.stringify(r.photos),
    photo_hashes: JSON.stringify(r.photoHashes),
    severity: r.severity,
    status: r.status,
    verified_by: r.verifiedBy,
    ai: r.ai ? JSON.stringify(r.ai) : null,
    flags: JSON.stringify(r.flags),
    upvotes: r.upvotes,
    downvotes: r.downvotes,
    score: r.score,
    reporter_lat: r.reporterLat,
    reporter_lng: r.reporterLng,
    created_at: r.createdAt,
    updated_at: r.updatedAt,
    expires_at: r.expiresAt,
    reviewed_by: r.reviewedBy,
    review_note: r.reviewNote,
    source: r.source,
  };
}

export const reportsRepo = {
  insert(r: Report) {
    insertReportStmt.run(reportParams(r));
  },
  save(r: Report) {
    r.updatedAt = Date.now();
    db.prepare(
      `UPDATE reports SET type=:type, lat=:lat, lng=:lng, line=:line, title=:title, description=:description,
       photos=:photos, photo_hashes=:photo_hashes, severity=:severity, status=:status, verified_by=:verified_by, ai=:ai,
       flags=:flags, upvotes=:upvotes, downvotes=:downvotes, score=:score, updated_at=:updated_at,
       expires_at=:expires_at, reviewed_by=:reviewed_by, review_note=:review_note WHERE id=:id`,
    ).run(Object.fromEntries(Object.entries(reportParams(r)).filter(([k]) => !['device_id', 'reporter_lat', 'reporter_lng', 'created_at', 'source'].includes(k))));
  },
  get(id: string): Report | null {
    const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as Row | undefined;
    return row ? rowToReport(row) : null;
  },
  delete(id: string) {
    db.prepare('DELETE FROM reports WHERE id = ?').run(id);
  },
  list(opts: { statuses?: ReportStatus[]; bbox?: Bbox | null; limit?: number; deviceId?: string; since?: number }) {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (opts.statuses?.length) {
      where.push(`status IN (${opts.statuses.map(() => '?').join(',')})`);
      params.push(...opts.statuses);
    }
    if (opts.bbox) {
      where.push('lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?');
      params.push(opts.bbox.s, opts.bbox.n, opts.bbox.w, opts.bbox.e);
    }
    if (opts.deviceId) {
      where.push('device_id = ?');
      params.push(opts.deviceId);
    }
    if (opts.since) {
      where.push('created_at >= ?');
      params.push(opts.since);
    }
    const sql = `SELECT * FROM reports ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY created_at DESC LIMIT ${Math.min(opts.limit ?? 500, 2000)}`;
    return (db.prepare(sql).all(...params) as Row[]).map(rowToReport);
  },
  near(lat: number, lng: number, radiusDeg: number, statuses: ReportStatus[]) {
    return this.list({
      statuses,
      bbox: { s: lat - radiusDeg, n: lat + radiusDeg, w: lng - radiusDeg, e: lng + radiusDeg },
      limit: 200,
    });
  },
  countByDeviceSince(deviceId: string, since: number): number {
    const r = db.prepare('SELECT COUNT(*) AS c FROM reports WHERE device_id = ? AND created_at >= ?').get(deviceId, since) as Row;
    return Number(r.c);
  },
  expireDue(now: number): Report[] {
    const rows = db
      .prepare(`SELECT * FROM reports WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?`)
      .all(now) as Row[];
    const due = rows.map(rowToReport);
    for (const r of due) {
      r.status = 'expired';
      this.save(r);
    }
    return due;
  },
};

export interface Device {
  id: string;
  platform: string | null;
  trust: number;
  reportsOk: number;
  reportsBad: number;
  banned: boolean;
  createdAt: number;
  lastSeen: number;
}

const rowToDevice = (r: Row): Device => ({
  id: r.id as string,
  platform: (r.platform as string) ?? null,
  trust: r.trust as number,
  reportsOk: r.reports_ok as number,
  reportsBad: r.reports_bad as number,
  banned: Boolean(r.banned),
  createdAt: r.created_at as number,
  lastSeen: r.last_seen as number,
});

export const devicesRepo = {
  touch(id: string, platform?: string): Device {
    const now = Date.now();
    db.prepare(
      `INSERT INTO devices (id, platform, created_at, last_seen) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen, platform = COALESCE(excluded.platform, devices.platform)`,
    ).run(id, platform ?? null, now, now);
    return this.get(id)!;
  },
  get(id: string): Device | null {
    const r = db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as Row | undefined;
    return r ? rowToDevice(r) : null;
  },
  adjustTrust(id: string, delta: number, outcome?: 'ok' | 'bad') {
    db.prepare(
      `UPDATE devices SET trust = MAX(0, MIN(1, trust + ?)),
        reports_ok = reports_ok + ?, reports_bad = reports_bad + ? WHERE id = ?`,
    ).run(delta, outcome === 'ok' ? 1 : 0, outcome === 'bad' ? 1 : 0, id);
  },
  setBanned(id: string, banned: boolean) {
    db.prepare('UPDATE devices SET banned = ? WHERE id = ?').run(banned ? 1 : 0, id);
  },
  list(limit = 200, orderBy: 'last_seen' | 'trust' = 'last_seen'): Device[] {
    return (db.prepare(`SELECT * FROM devices ORDER BY ${orderBy} DESC LIMIT ?`).all(limit) as Row[]).map(rowToDevice);
  },
};

export const votesRepo = {
  upsert(reportId: string, deviceId: string, value: 1 | -1, weight: number) {
    db.prepare(
      `INSERT INTO votes (report_id, device_id, value, weight, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(report_id, device_id) DO UPDATE SET value = excluded.value, weight = excluded.weight, created_at = excluded.created_at`,
    ).run(reportId, deviceId, value, weight, Date.now());
  },
  tally(reportId: string): { up: number; down: number; score: number } {
    const r = db
      .prepare(
        `SELECT SUM(CASE WHEN value > 0 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN value < 0 THEN 1 ELSE 0 END) AS down,
         COALESCE(SUM(value * weight), 0) AS score FROM votes WHERE report_id = ?`,
      )
      .get(reportId) as Row;
    return { up: Number(r.up ?? 0), down: Number(r.down ?? 0), score: Number(r.score ?? 0) };
  },
  /**
   * Independent confirmations: "still there" votes (or merged duplicate reports) from other devices that were
   * near the spot. Weight >= 0.4 means a nearby voter (see voteWeight), so far-away clicks don't count.
   */
  confirmations(reportId: string, excludeDeviceId: string): number {
    const r = db
      .prepare(`SELECT COUNT(*) AS c FROM votes WHERE report_id = ? AND device_id != ? AND value > 0 AND weight >= 0.4`)
      .get(reportId, excludeDeviceId) as Row;
    return Number(r.c);
  },
  forReport(reportId: string): { deviceId: string; value: number }[] {
    return (db.prepare('SELECT device_id, value FROM votes WHERE report_id = ?').all(reportId) as Row[]).map((r) => ({
      deviceId: r.device_id as string,
      value: r.value as number,
    }));
  },
};

export const photoHashRepo = {
  find(hash: string): { reportId: string; verdict: string } | null {
    const r = db.prepare('SELECT report_id, verdict FROM photo_hashes WHERE hash = ?').get(hash) as Row | undefined;
    return r ? { reportId: r.report_id as string, verdict: r.verdict as string } : null;
  },
  add(hash: string, reportId: string) {
    db.prepare('INSERT OR IGNORE INTO photo_hashes (hash, report_id, created_at) VALUES (?, ?, ?)').run(hash, reportId, Date.now());
  },
  setVerdict(hashes: string[], verdict: 'ok' | 'rejected') {
    const stmt = db.prepare('UPDATE photo_hashes SET verdict = ? WHERE hash = ?');
    for (const h of hashes) stmt.run(verdict, h);
  },
};

export interface Feedback {
  id: string;
  deviceId: string;
  kind: string;
  message: string;
  contact: string | null;
  lat: number | null;
  lng: number | null;
  status: 'open' | 'in_progress' | 'resolved' | 'dismissed';
  response: string | null;
  handledBy: string | null;
  createdAt: number;
  updatedAt: number;
}

const rowToFeedback = (r: Row): Feedback => ({
  id: r.id as string,
  deviceId: r.device_id as string,
  kind: r.kind as string,
  message: r.message as string,
  contact: (r.contact as string) ?? null,
  lat: (r.lat as number) ?? null,
  lng: (r.lng as number) ?? null,
  status: r.status as Feedback['status'],
  response: (r.response as string) ?? null,
  handledBy: (r.handled_by as string) ?? null,
  createdAt: r.created_at as number,
  updatedAt: r.updated_at as number,
});

export const feedbackRepo = {
  insert(f: Feedback) {
    db.prepare(
      `INSERT INTO feedback (id, device_id, kind, message, contact, lat, lng, status, response, handled_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(f.id, f.deviceId, f.kind, f.message, f.contact, f.lat, f.lng, f.status, f.response, f.handledBy, f.createdAt, f.updatedAt);
  },
  list(status?: string): Feedback[] {
    const rows = status
      ? db.prepare('SELECT * FROM feedback WHERE status = ? ORDER BY created_at DESC LIMIT 500').all(status)
      : db.prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 500').all();
    return (rows as Row[]).map(rowToFeedback);
  },
  listForDevice(deviceId: string): Feedback[] {
    return (db.prepare('SELECT * FROM feedback WHERE device_id = ? ORDER BY created_at DESC LIMIT 50').all(deviceId) as Row[]).map(rowToFeedback);
  },
  update(id: string, patch: { status?: string; response?: string; handledBy?: string }) {
    db.prepare(
      `UPDATE feedback SET status = COALESCE(?, status), response = COALESCE(?, response), handled_by = COALESCE(?, handled_by),
       updated_at = ? WHERE id = ?`,
    ).run(patch.status ?? null, patch.response ?? null, patch.handledBy ?? null, Date.now(), id);
  },
};

export const auditRepo = {
  log(actor: string, action: string, target?: string, data?: unknown) {
    db.prepare('INSERT INTO audit_log (actor, action, target, data, created_at) VALUES (?, ?, ?, ?, ?)').run(
      actor,
      action,
      target ?? null,
      data === undefined ? null : JSON.stringify(data),
      Date.now(),
    );
  },
  list(limit = 200) {
    return (db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?').all(limit) as Row[]).map((r) => ({
      id: r.id as number,
      actor: r.actor as string,
      action: r.action as string,
      target: r.target as string | null,
      data: r.data ? JSON.parse(r.data as string) : null,
      createdAt: r.created_at as number,
    }));
  },
};

export function stats() {
  const one = (sql: string, ...p: (string | number)[]) => Number((db.prepare(sql).get(...p) as Row).c);
  const dayAgo = Date.now() - 86_400_000;
  return {
    reportsActive: one(`SELECT COUNT(*) c FROM reports WHERE status='active'`),
    reportsNeedsReview: one(`SELECT COUNT(*) c FROM reports WHERE status='needs_review'`),
    reportsPending: one(`SELECT COUNT(*) c FROM reports WHERE status='pending'`),
    reports24h: one(`SELECT COUNT(*) c FROM reports WHERE created_at >= ?`, dayAgo),
    rejected24h: one(`SELECT COUNT(*) c FROM reports WHERE status='rejected' AND updated_at >= ?`, dayAgo),
    aiApproved24h: one(`SELECT COUNT(*) c FROM reports WHERE verified_by='ai' AND updated_at >= ?`, dayAgo),
    feedbackOpen: one(`SELECT COUNT(*) c FROM feedback WHERE status IN ('open','in_progress')`),
    devices24h: one(`SELECT COUNT(*) c FROM devices WHERE last_seen >= ?`, dayAgo),
    devicesTotal: one(`SELECT COUNT(*) c FROM devices`),
  };
}
