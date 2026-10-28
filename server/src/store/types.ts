import type { Bbox } from '../geo.js';
import type { Account } from '../accounts.js';
import type { Report, ReportStatus, ReportType } from '../types.js';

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

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string | null;
  data: unknown;
  ip: string | null;
  createdAt: number;
}

export interface AiFeedbackRow {
  reportId: string;
  type: ReportType;
  title: string;
  description: string;
  photoCount: number;
  aiDecision: 'approve' | 'reject' | 'uncertain';
  aiConfidence: number;
  aiDetected: string;
  aiReasons: string[];
  modDecision: 'approve' | 'reject';
  modNote: string | null;
  correct: boolean;
  createdAt: number;
}

export type Role = 'owner' | 'mod';

/** Moderator / admin account. Passwords are scrypt hashes; TOTP secrets are AES-256-GCM encrypted at rest. */
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  /** Granted by the owner (ignored for the owner, who has everything). */
  permissions: string[];
  /** Currently selected avatar (stored in MongoDB GridFS / SQLite blob). */
  avatarId: string | null;
  passwordHash: string;
  mustChangePassword: boolean;
  totpSecretEnc: string | null;
  totpEnabled: boolean;
  totpLastStep: number;
  failedLogins: number;
  lockedUntil: number;
  disabled: boolean;
  createdAt: number;
  lastLoginAt: number | null;
  passwordChangedAt: number;
}

/** Server-side session. Only the SHA-256 of the cookie value is stored, so a database leak does not leak sessions. */
export interface Session {
  idHash: string;
  userId: string;
  stage: 'totp' | 'enroll' | 'full';
  createdAt: number;
  lastSeen: number;
  expiresAt: number;
  absoluteExpiresAt: number;
  ip: string | null;
  userAgent: string | null;
}

export interface AvatarMeta {
  id: string;
  userId: string;
  mime: string;
  size: number;
  createdAt: number;
}

export interface ReportQuery {
  statuses?: ReportStatus[];
  bbox?: Bbox | null;
  limit?: number;
  deviceId?: string;
  since?: number;
}

export interface Store {
  readonly kind: 'sqlite' | 'mongodb';
  init(): Promise<void>;
  close(): Promise<void>;

  reports: {
    insert(r: Report): Promise<void>;
    save(r: Report): Promise<void>;
    get(id: string): Promise<Report | null>;
    delete(id: string): Promise<void>;
    list(q: ReportQuery): Promise<Report[]>;
    countByDeviceSince(deviceId: string, since: number): Promise<number>;
    /** Marks active reports past their expiry as expired and returns them. */
    expireDue(now: number): Promise<Report[]>;
  };
  devices: {
    touch(id: string, platform?: string): Promise<Device>;
    get(id: string): Promise<Device | null>;
    adjustTrust(id: string, delta: number, outcome?: 'ok' | 'bad'): Promise<void>;
    setBanned(id: string, banned: boolean): Promise<void>;
    list(limit: number, orderBy: 'lastSeen' | 'trust'): Promise<Device[]>;
  };
  votes: {
    upsert(reportId: string, deviceId: string, value: 1 | -1, weight: number): Promise<void>;
    tally(reportId: string): Promise<{ up: number; down: number; score: number }>;
    forReport(reportId: string): Promise<{ deviceId: string; value: number }[]>;
    /** "Still there" votes from other nearby devices (weight >= 0.4). */
    confirmations(reportId: string, excludeDeviceId: string): Promise<number>;
  };
  photoHashes: {
    find(hash: string): Promise<{ reportId: string; verdict: string } | null>;
    add(hash: string, reportId: string): Promise<void>;
    setVerdict(hashes: string[], verdict: 'ok' | 'rejected'): Promise<void>;
  };
  feedback: {
    insert(f: Feedback): Promise<void>;
    list(status?: string): Promise<Feedback[]>;
    listForDevice(deviceId: string): Promise<Feedback[]>;
    update(id: string, patch: { status?: string; response?: string; handledBy?: string }): Promise<void>;
  };
  audit: {
    log(actor: string, action: string, target?: string | null, data?: unknown, ip?: string | null): Promise<void>;
    list(limit: number): Promise<AuditEntry[]>;
  };
  aiFeedback: {
    upsert(row: AiFeedbackRow): Promise<void>;
    has(reportId: string): Promise<boolean>;
    recent(type: ReportType, filter: { correct?: boolean; modDecision?: 'approve' | 'reject' }, limit: number): Promise<AiFeedbackRow[]>;
    decisions(type: ReportType, limit: number): Promise<{ aiDecision: string; modDecision: string }[]>;
  };
  users: {
    count(): Promise<number>;
    get(id: string): Promise<User | null>;
    byUsername(username: string): Promise<User | null>;
    insert(u: User): Promise<void>;
    update(id: string, patch: Partial<User>): Promise<void>;
    list(): Promise<User[]>;
  };
  sessions: {
    insert(s: Session): Promise<void>;
    get(idHash: string): Promise<Session | null>;
    update(idHash: string, patch: Partial<Session>): Promise<void>;
    delete(idHash: string): Promise<void>;
    deleteForUser(userId: string): Promise<number>;
    purgeExpired(now: number): Promise<void>;
  };
  avatars: {
    put(meta: AvatarMeta, data: Buffer): Promise<void>;
    get(id: string): Promise<{ meta: AvatarMeta; data: Buffer } | null>;
    list(userId: string): Promise<AvatarMeta[]>;
    delete(id: string): Promise<void>;
    /** Total bytes used by all avatars, and per user. */
    usage(): Promise<{ total: number; byUser: Record<string, number> }>;
  };
  /**
   * Durable copy of report photos (MongoDB GridFS). The upload folder is only a fast local cache: on hosts whose disk
   * is wiped at every redeploy, photos still load from here. Absent on SQLite (its upload folder is the store).
   */
  /**
   * Deletes everything one device sent (its reports and their votes, its own votes, feedback, the device record) for a
   * user's data-deletion request; returns the photo names of the deleted reports so their files can be removed too.
   */
  eraseDevice(deviceId: string): Promise<{ reports: number; votes: number; feedback: number; photos: string[] }>;
  photos?: {
    delete(name: string): Promise<void>;
    put(name: string, mime: string, data: Buffer): Promise<void>;
    get(name: string): Promise<{ mime: string; data: Buffer } | null>;
    has(name: string): Promise<boolean>;
  };
  /** Small site-wide settings (e.g. maintenance mode), stored as JSON. */
  /** Contributor accounts (Google sign-in, leaderboard). */
  accounts: {
    all(): Promise<Account[]>;
    save(a: Account): Promise<void>;
    delete(id: string): Promise<void>;
  };
  settings: {
    get(key: string): Promise<unknown | null>;
    set(key: string, value: unknown): Promise<void>;
  };
  stats(): Promise<Record<string, number>>;
}
