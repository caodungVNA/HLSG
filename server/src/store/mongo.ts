import crypto from 'node:crypto';
import { GridFSBucket, MongoClient, type ObjectId, type Collection, type Db, type Document, type Filter } from 'mongodb';
import type { Account } from '../accounts.js';
import type { Report, ReportType } from '../types.js';
import type { AiFeedbackRow, AuditEntry, AvatarMeta, Device, Feedback, ReportQuery, Session, Store, User } from './types.js';

/**
 * MongoDB store (production). Every value used in a filter is a primitive coming from validated input,
 * and string ids are forced with String(): user-controlled objects can never become query operators
 * (prevents NoSQL injection such as {"$ne": null}).
 */
type WithId<T> = T & { _id: string };
const s = (v: unknown) => String(v);
const strip = <T>(d: (T & { _id?: unknown }) | null): T | null => {
  if (!d) return null;
  const { _id, ...rest } = d as Record<string, unknown>;
  void _id;
  return rest as T;
};

export class MongoStore implements Store {
  readonly kind = 'mongodb' as const;
  private client: MongoClient;
  private db!: Db;

  constructor(
    private uri: string,
    private dbName?: string,
  ) {
    this.client = new MongoClient(uri, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 10_000,
      retryWrites: true,
      appName: 'TrackerRT',
    });
  }

  private c<T extends Document>(name: string): Collection<WithId<T>> {
    return this.db.collection<WithId<T>>(name);
  }

  async init() {
    await this.client.connect();
    this.db = this.client.db(this.dbName || undefined);
    await Promise.all([
      this.c('reports').createIndexes([
        { key: { status: 1, lat: 1, lng: 1 } },
        { key: { deviceId: 1, createdAt: -1 } },
        { key: { status: 1, expiresAt: 1 } },
        { key: { status: 1, createdAt: -1 } }, // moderation queues: newest first per status
        { key: { createdAt: -1 } },
      ]),
      this.c('votes').createIndex({ reportId: 1 }),
      this.c('feedback').createIndexes([{ key: { status: 1, createdAt: -1 } }, { key: { deviceId: 1, createdAt: -1 } }]),
      this.c('audit').createIndex({ createdAt: -1 }),
      this.c('ai_feedback').createIndex({ type: 1, createdAt: -1 }),
      this.c('users').createIndex({ usernameLower: 1 }, { unique: true }),
      this.c('sessions').createIndexes([
        { key: { userId: 1 } },
        // TTL index: MongoDB deletes expired sessions on its own.
        { key: { expiresAtDate: 1 }, expireAfterSeconds: 0 },
      ]),
      this.c('devices').createIndexes([{ key: { lastSeen: -1 } }, { key: { trust: -1 } }]),
    ]);
  }

  async close() {
    await this.client.close();
  }

  reports: Store['reports'] = {
    insert: async (r) => {
      await this.c<Report>('reports').insertOne({ ...r, _id: s(r.id) });
    },
    save: async (r) => {
      r.updatedAt = Date.now();
      await this.c<Report>('reports').replaceOne({ _id: s(r.id) }, { ...r });
    },
    get: async (id) => strip<Report>(await this.c<Report>('reports').findOne({ _id: s(id) })),
    delete: async (id) => {
      await this.c('reports').deleteOne({ _id: s(id) });
      await this.c('votes').deleteMany({ reportId: s(id) });
    },
    list: async (q: ReportQuery) => {
      const f: Filter<WithId<Report>> = {};
      if (q.statuses?.length) f.status = { $in: q.statuses.map(s) as Report['status'][] };
      if (q.bbox) {
        f.lat = { $gte: Number(q.bbox.s), $lte: Number(q.bbox.n) };
        f.lng = { $gte: Number(q.bbox.w), $lte: Number(q.bbox.e) };
      }
      if (q.deviceId) f.deviceId = s(q.deviceId);
      if (q.since) f.createdAt = { $gte: Number(q.since) };
      const limit = Math.min(Math.max(1, q.limit ?? 500), 2000);
      const docs = await this.c<Report>('reports').find(f).sort({ createdAt: -1 }).limit(limit).toArray();
      return docs.map((d) => strip<Report>(d)!);
    },
    countByDeviceSince: async (deviceId, since) =>
      this.c<Report>('reports').countDocuments({ deviceId: s(deviceId), createdAt: { $gte: Number(since) } }),
    expireDue: async (now) => {
      const docs = await this.c<Report>('reports')
        .find({ status: 'active', expiresAt: { $ne: null, $lt: Number(now) } })
        .toArray();
      const due = docs.map((d) => strip<Report>(d)!);
      for (const r of due) {
        r.status = 'expired';
        await this.reports.save(r);
      }
      return due;
    },
  };

  devices: Store['devices'] = {
    touch: async (id, platform) => {
      const now = Date.now();
      const res = await this.c<Device>('devices').findOneAndUpdate(
        { _id: s(id) },
        {
          $set: { lastSeen: now, ...(platform ? { platform: s(platform).slice(0, 40) } : {}) },
          $setOnInsert: {
            id: s(id),
            trust: 0.4,
            reportsOk: 0,
            reportsBad: 0,
            banned: false,
            createdAt: now,
            ...(platform ? {} : { platform: null }),
          },
        },
        { upsert: true, returnDocument: 'after' },
      );
      return strip<Device>(res)!;
    },
    get: async (id) => strip<Device>(await this.c<Device>('devices').findOne({ _id: s(id) })),
    adjustTrust: async (id, delta, outcome) => {
      // Clamp to [0, 1] with an aggregation-pipeline update (atomic).
      await this.c<Device>('devices').updateOne({ _id: s(id) }, [
        {
          $set: {
            trust: { $max: [0, { $min: [1, { $add: ['$trust', Number(delta)] }] }] },
            reportsOk: { $add: ['$reportsOk', outcome === 'ok' ? 1 : 0] },
            reportsBad: { $add: ['$reportsBad', outcome === 'bad' ? 1 : 0] },
          },
        },
      ]);
    },
    setBanned: async (id, banned) => {
      await this.c<Device>('devices').updateOne({ _id: s(id) }, { $set: { banned: Boolean(banned) } });
    },
    list: async (limit, orderBy) =>
      (
        await this.c<Device>('devices')
          .find({})
          .sort(orderBy === 'trust' ? { trust: -1 } : { lastSeen: -1 })
          .limit(limit)
          .toArray()
      ).map((d) => strip<Device>(d)!),
  };

  votes: Store['votes'] = {
    upsert: async (reportId, deviceId, value, weight) => {
      await this.c('votes').updateOne(
        { _id: `${s(reportId)}:${s(deviceId)}` },
        { $set: { reportId: s(reportId), deviceId: s(deviceId), value: value > 0 ? 1 : -1, weight: Number(weight), createdAt: Date.now() } },
        { upsert: true },
      );
    },
    tally: async (reportId) => {
      const [r] = await this.c('votes')
        .aggregate<{ up: number; down: number; score: number }>([
          { $match: { reportId: s(reportId) } },
          {
            $group: {
              _id: null,
              up: { $sum: { $cond: [{ $gt: ['$value', 0] }, 1, 0] } },
              down: { $sum: { $cond: [{ $lt: ['$value', 0] }, 1, 0] } },
              score: { $sum: { $multiply: ['$value', '$weight'] } },
            },
          },
        ])
        .toArray();
      return { up: r?.up ?? 0, down: r?.down ?? 0, score: r?.score ?? 0 };
    },
    forReport: async (reportId) =>
      (await this.c<{ deviceId: string; value: number }>('votes').find({ reportId: s(reportId) }).toArray()).map((v) => ({
        deviceId: v.deviceId,
        value: v.value,
      })),
    confirmations: async (reportId, excludeDeviceId) =>
      this.c('votes').countDocuments({ reportId: s(reportId), deviceId: { $ne: s(excludeDeviceId) }, value: { $gt: 0 }, weight: { $gte: 0.4 } }),
  };

  photoHashes: Store['photoHashes'] = {
    find: async (hash) => {
      const d = await this.c<{ reportId: string; verdict: string }>('photo_hashes').findOne({ _id: s(hash) });
      return d ? { reportId: d.reportId, verdict: d.verdict } : null;
    },
    add: async (hash, reportId) => {
      await this.c('photo_hashes').updateOne(
        { _id: s(hash) },
        { $setOnInsert: { reportId: s(reportId), verdict: 'unknown', createdAt: Date.now() } },
        { upsert: true },
      );
    },
    setVerdict: async (hashes, verdict) => {
      if (hashes.length) await this.c('photo_hashes').updateMany({ _id: { $in: hashes.map(s) } }, { $set: { verdict } });
    },
  };

  feedback: Store['feedback'] = {
    insert: async (f) => {
      await this.c<Feedback>('feedback').insertOne({ ...f, _id: s(f.id) });
    },
    list: async (status) =>
      (
        await this.c<Feedback>('feedback')
          .find(status ? { status: s(status) as Feedback['status'] } : {})
          .sort({ createdAt: -1 })
          .limit(500)
          .toArray()
      ).map((d) => strip<Feedback>(d)!),
    listForDevice: async (deviceId) =>
      (await this.c<Feedback>('feedback').find({ deviceId: s(deviceId) }).sort({ createdAt: -1 }).limit(50).toArray()).map((d) => strip<Feedback>(d)!),
    update: async (id, patch) => {
      const set: Record<string, unknown> = { updatedAt: Date.now() };
      if (patch.status !== undefined) set.status = s(patch.status);
      if (patch.response !== undefined) set.response = s(patch.response);
      if (patch.handledBy !== undefined) set.handledBy = s(patch.handledBy);
      await this.c('feedback').updateOne({ _id: s(id) }, { $set: set });
    },
  };

  audit: Store['audit'] = {
    log: async (actor, action, target, data, ip) => {
      const id = crypto.randomUUID();
      await this.c<AuditEntry>('audit').insertOne({
        _id: id,
        id,
        actor: s(actor),
        action: s(action),
        target: target ?? null,
        data: data ?? null,
        ip: ip ?? null,
        createdAt: Date.now(),
      });
    },
    list: async (limit) => (await this.c<AuditEntry>('audit').find({}).sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => strip<AuditEntry>(d)!),
  };

  aiFeedback: Store['aiFeedback'] = {
    has: async (reportId) => (await this.c<AiFeedbackRow>('ai_feedback').countDocuments({ _id: s(reportId) }, { limit: 1 })) > 0,
    upsert: async (row) => {
      await this.c<AiFeedbackRow>('ai_feedback').replaceOne({ _id: s(row.reportId) }, { ...row }, { upsert: true });
    },
    recent: async (type, filter, limit) => {
      const f: Filter<WithId<AiFeedbackRow>> = { type: s(type) as ReportType };
      if (filter.correct !== undefined) f.correct = Boolean(filter.correct);
      if (filter.modDecision) f.modDecision = filter.modDecision === 'approve' ? 'approve' : 'reject';
      return (await this.c<AiFeedbackRow>('ai_feedback').find(f).sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => strip<AiFeedbackRow>(d)!);
    },
    decisions: async (type, limit) =>
      (
        await this.c<AiFeedbackRow>('ai_feedback')
          .find({ type: s(type) as ReportType }, { projection: { aiDecision: 1, modDecision: 1 } })
          .sort({ createdAt: -1 })
          .limit(limit)
          .toArray()
      ).map((d) => ({ aiDecision: d.aiDecision, modDecision: d.modDecision })),
  };

  users: Store['users'] = {
    count: async () => this.c('users').countDocuments({}),
    get: async (id) => strip<User>(await this.c<User>('users').findOne({ _id: s(id) })),
    byUsername: async (username) => strip<User>(await this.c<User & { usernameLower: string }>('users').findOne({ usernameLower: s(username).toLowerCase() })),
    insert: async (u) => {
      await this.c<User & { usernameLower: string }>('users').insertOne({ ...u, usernameLower: u.username.toLowerCase(), _id: s(u.id) });
    },
    update: async (id, patch) => {
      const set: Record<string, unknown> = { ...patch };
      delete set.id;
      if (typeof patch.username === 'string') set.usernameLower = patch.username.toLowerCase();
      await this.c('users').updateOne({ _id: s(id) }, { $set: set });
    },
    list: async () => (await this.c<User>('users').find({}).sort({ username: 1 }).toArray()).map((d) => strip<User>(d)!),
  };

  sessions: Store['sessions'] = {
    insert: async (sess) => {
      await this.c<Session & { expiresAtDate: Date }>('sessions').insertOne({ ...sess, expiresAtDate: new Date(sess.expiresAt), _id: s(sess.idHash) });
    },
    get: async (idHash) => {
      const d = await this.c<Session & { expiresAtDate?: Date }>('sessions').findOne({ _id: s(idHash) });
      if (!d) return null;
      const { expiresAtDate, ...rest } = strip<Session & { expiresAtDate?: Date }>(d)!;
      void expiresAtDate;
      return rest;
    },
    update: async (idHash, patch) => {
      const set: Record<string, unknown> = { ...patch };
      if (patch.expiresAt) set.expiresAtDate = new Date(patch.expiresAt);
      await this.c('sessions').updateOne({ _id: s(idHash) }, { $set: set });
    },
    delete: async (idHash) => {
      await this.c('sessions').deleteOne({ _id: s(idHash) });
    },
    deleteForUser: async (userId) => (await this.c('sessions').deleteMany({ userId: s(userId) })).deletedCount,
    purgeExpired: async (now) => {
      await this.c('sessions').deleteMany({ expiresAt: { $lt: Number(now) } });
    },
  };

  /** Avatars live in GridFS (bucket "avatars"); metadata carries the owner so quotas can be summed server-side. */
  private bucket() {
    return new GridFSBucket(this.db, { bucketName: 'avatars' });
  }

  avatars: Store['avatars'] = {
    put: async (m, data) => {
      await new Promise<void>((resolve, reject) => {
        const up = this.bucket().openUploadStreamWithId(s(m.id) as unknown as ObjectId, `${s(m.userId)}.img`, {
          metadata: { userId: s(m.userId), mime: s(m.mime), size: Number(m.size), createdAt: Number(m.createdAt) },
        });
        up.once('finish', () => resolve()).once('error', reject);
        up.end(data);
      });
    },
    get: async (id) => {
      const [file] = await this.bucket().find({ _id: s(id) as unknown as never }).limit(1).toArray();
      if (!file) return null;
      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        this.bucket()
          .openDownloadStream(s(id) as unknown as never)
          .on('data', (c: Buffer) => chunks.push(c))
          .once('end', () => resolve())
          .once('error', reject);
      });
      const md = file.metadata as { userId: string; mime: string; size: number; createdAt: number };
      return { meta: { id: s(id), userId: md.userId, mime: md.mime, size: md.size, createdAt: md.createdAt }, data: Buffer.concat(chunks) };
    },
    list: async (userId) =>
      (await this.bucket().find({ 'metadata.userId': s(userId) }).sort({ 'metadata.createdAt': -1 }).toArray()).map(
        (f): AvatarMeta => ({
          id: String(f._id),
          userId: (f.metadata as { userId: string }).userId,
          mime: (f.metadata as { mime: string }).mime,
          size: f.length,
          createdAt: (f.metadata as { createdAt: number }).createdAt,
        }),
      ),
    delete: async (id) => {
      try {
        await this.bucket().delete(s(id) as unknown as never);
      } catch {
        /* already gone */
      }
    },
    usage: async () => {
      const rows = await this.db
        .collection('avatars.files')
        .aggregate<{ _id: string; total: number }>([{ $group: { _id: '$metadata.userId', total: { $sum: '$length' } } }])
        .toArray();
      const byUser: Record<string, number> = {};
      let total = 0;
      for (const r of rows) {
        byUser[r._id] = r.total;
        total += r.total;
      }
      return { total, byUser };
    },
  };

  /** Report photos in GridFS (bucket "photos"), keyed by their content-hash file name. */
  private photoBucket() {
    return new GridFSBucket(this.db, { bucketName: 'photos' });
  }

  async eraseDevice(deviceId: string) {
    const id = s(deviceId);
    const mine = await this.c<Report>('reports').find({ deviceId: id }, { projection: { _id: 1, photos: 1 } }).toArray();
    const ids = mine.map((r) => String(r._id));
    const photos = mine.flatMap((r) => (r.photos ?? []).map((p) => p.split('/').pop() ?? '')).filter(Boolean);
    const v1 = ids.length ? await this.c('votes').deleteMany({ reportId: { $in: ids } }) : { deletedCount: 0 };
    if (ids.length) await this.c('photo_hashes').deleteMany({ reportId: { $in: ids } });
    const reports = await this.c('reports').deleteMany({ deviceId: id });
    const v2 = await this.c('votes').deleteMany({ deviceId: id });
    const feedback = await this.c('feedback').deleteMany({ deviceId: id });
    await this.c('devices').deleteOne({ _id: id });
    return { reports: reports.deletedCount, votes: v1.deletedCount + v2.deletedCount, feedback: feedback.deletedCount, photos };
  }

  photos: NonNullable<Store['photos']> = {
    delete: async (name) => {
      await this.photoBucket().delete(s(name) as unknown as ObjectId).catch(() => {}); // already gone is fine
    },
    put: async (name, mime, data) => {
      if (await this.photos.has(name)) return; // same content = same name: already stored
      await new Promise<void>((resolve, reject) => {
        const up = this.photoBucket().openUploadStreamWithId(s(name) as unknown as ObjectId, s(name), { metadata: { mime: s(mime) } });
        up.once('finish', () => resolve()).once('error', reject);
        up.end(data);
      });
    },
    get: async (name) => {
      const [file] = await this.photoBucket().find({ _id: s(name) as unknown as never }).limit(1).toArray();
      if (!file) return null;
      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        this.photoBucket()
          .openDownloadStream(s(name) as unknown as never)
          .on('data', (c: Buffer) => chunks.push(c))
          .once('end', () => resolve())
          .once('error', reject);
      });
      return { mime: (file.metadata as { mime: string }).mime, data: Buffer.concat(chunks) };
    },
    has: async (name) => (await this.db.collection('photos.files').countDocuments({ _id: s(name) as unknown as never }, { limit: 1 })) > 0,
  };

  accounts: Store['accounts'] = {
    all: async () => (await this.c<Account>('accounts').find({}).toArray()).map((d) => strip<Account>(d)!),
    save: async (a) => {
      await this.c<Account>('accounts').replaceOne({ _id: s(a.id) }, { ...a }, { upsert: true });
    },
    delete: async (id) => {
      await this.c<Account>('accounts').deleteOne({ _id: s(id) });
    },
  };

  settings: Store['settings'] = {
    get: async (key) => (await this.c<{ value: unknown }>('settings').findOne({ _id: s(key) }))?.value ?? null,
    set: async (key, value) => {
      await this.c<{ value: unknown; updatedAt: number }>('settings').updateOne({ _id: s(key) }, { $set: { value, updatedAt: Date.now() } }, { upsert: true });
    },
  };

  async stats() {
    const dayAgo = Date.now() - 86_400_000;
    const reports = this.c<Report>('reports');
    const [reportsActive, reportsNeedsReview, reportsPending, reports24h, feedbackOpen, devices24h, devicesTotal] = await Promise.all([
      reports.countDocuments({ status: 'active' }),
      reports.countDocuments({ status: 'needs_review' }),
      reports.countDocuments({ status: 'pending' }),
      reports.countDocuments({ createdAt: { $gte: dayAgo } }),
      this.c('feedback').countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      this.c('devices').countDocuments({ lastSeen: { $gte: dayAgo } }),
      this.c('devices').estimatedDocumentCount(),
    ]);
    return { reportsActive, reportsNeedsReview, reportsPending, reports24h, feedbackOpen, devices24h, devicesTotal };
  }
}
