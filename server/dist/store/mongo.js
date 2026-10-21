import crypto from 'node:crypto';
import { GridFSBucket, MongoClient } from 'mongodb';
const s = (v) => String(v);
const strip = (d) => {
    if (!d)
        return null;
    const { _id, ...rest } = d;
    void _id;
    return rest;
};
export class MongoStore {
    uri;
    dbName;
    kind = 'mongodb';
    client;
    db;
    constructor(uri, dbName) {
        this.uri = uri;
        this.dbName = dbName;
        this.client = new MongoClient(uri, {
            maxPoolSize: 20,
            serverSelectionTimeoutMS: 10_000,
            retryWrites: true,
            appName: 'TrackerRT',
        });
    }
    c(name) {
        return this.db.collection(name);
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
    reports = {
        insert: async (r) => {
            await this.c('reports').insertOne({ ...r, _id: s(r.id) });
        },
        save: async (r) => {
            r.updatedAt = Date.now();
            await this.c('reports').replaceOne({ _id: s(r.id) }, { ...r });
        },
        get: async (id) => strip(await this.c('reports').findOne({ _id: s(id) })),
        delete: async (id) => {
            await this.c('reports').deleteOne({ _id: s(id) });
            await this.c('votes').deleteMany({ reportId: s(id) });
        },
        list: async (q) => {
            const f = {};
            if (q.statuses?.length)
                f.status = { $in: q.statuses.map(s) };
            if (q.bbox) {
                f.lat = { $gte: Number(q.bbox.s), $lte: Number(q.bbox.n) };
                f.lng = { $gte: Number(q.bbox.w), $lte: Number(q.bbox.e) };
            }
            if (q.deviceId)
                f.deviceId = s(q.deviceId);
            if (q.since)
                f.createdAt = { $gte: Number(q.since) };
            const limit = Math.min(Math.max(1, q.limit ?? 500), 2000);
            const docs = await this.c('reports').find(f).sort({ createdAt: -1 }).limit(limit).toArray();
            return docs.map((d) => strip(d));
        },
        countByDeviceSince: async (deviceId, since) => this.c('reports').countDocuments({ deviceId: s(deviceId), createdAt: { $gte: Number(since) } }),
        expireDue: async (now) => {
            const docs = await this.c('reports')
                .find({ status: 'active', expiresAt: { $ne: null, $lt: Number(now) } })
                .toArray();
            const due = docs.map((d) => strip(d));
            for (const r of due) {
                r.status = 'expired';
                await this.reports.save(r);
            }
            return due;
        },
    };
    devices = {
        touch: async (id, platform) => {
            const now = Date.now();
            const res = await this.c('devices').findOneAndUpdate({ _id: s(id) }, {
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
            }, { upsert: true, returnDocument: 'after' });
            return strip(res);
        },
        get: async (id) => strip(await this.c('devices').findOne({ _id: s(id) })),
        adjustTrust: async (id, delta, outcome) => {
            // Clamp to [0, 1] with an aggregation-pipeline update (atomic).
            await this.c('devices').updateOne({ _id: s(id) }, [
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
            await this.c('devices').updateOne({ _id: s(id) }, { $set: { banned: Boolean(banned) } });
        },
        list: async (limit, orderBy) => (await this.c('devices')
            .find({})
            .sort(orderBy === 'trust' ? { trust: -1 } : { lastSeen: -1 })
            .limit(limit)
            .toArray()).map((d) => strip(d)),
    };
    votes = {
        upsert: async (reportId, deviceId, value, weight) => {
            await this.c('votes').updateOne({ _id: `${s(reportId)}:${s(deviceId)}` }, { $set: { reportId: s(reportId), deviceId: s(deviceId), value: value > 0 ? 1 : -1, weight: Number(weight), createdAt: Date.now() } }, { upsert: true });
        },
        tally: async (reportId) => {
            const [r] = await this.c('votes')
                .aggregate([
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
        forReport: async (reportId) => (await this.c('votes').find({ reportId: s(reportId) }).toArray()).map((v) => ({
            deviceId: v.deviceId,
            value: v.value,
        })),
        confirmations: async (reportId, excludeDeviceId) => this.c('votes').countDocuments({ reportId: s(reportId), deviceId: { $ne: s(excludeDeviceId) }, value: { $gt: 0 }, weight: { $gte: 0.4 } }),
    };
    photoHashes = {
        find: async (hash) => {
            const d = await this.c('photo_hashes').findOne({ _id: s(hash) });
            return d ? { reportId: d.reportId, verdict: d.verdict } : null;
        },
        add: async (hash, reportId) => {
            await this.c('photo_hashes').updateOne({ _id: s(hash) }, { $setOnInsert: { reportId: s(reportId), verdict: 'unknown', createdAt: Date.now() } }, { upsert: true });
        },
        setVerdict: async (hashes, verdict) => {
            if (hashes.length)
                await this.c('photo_hashes').updateMany({ _id: { $in: hashes.map(s) } }, { $set: { verdict } });
        },
    };
    feedback = {
        insert: async (f) => {
            await this.c('feedback').insertOne({ ...f, _id: s(f.id) });
        },
        list: async (status) => (await this.c('feedback')
            .find(status ? { status: s(status) } : {})
            .sort({ createdAt: -1 })
            .limit(500)
            .toArray()).map((d) => strip(d)),
        listForDevice: async (deviceId) => (await this.c('feedback').find({ deviceId: s(deviceId) }).sort({ createdAt: -1 }).limit(50).toArray()).map((d) => strip(d)),
        update: async (id, patch) => {
            const set = { updatedAt: Date.now() };
            if (patch.status !== undefined)
                set.status = s(patch.status);
            if (patch.response !== undefined)
                set.response = s(patch.response);
            if (patch.handledBy !== undefined)
                set.handledBy = s(patch.handledBy);
            await this.c('feedback').updateOne({ _id: s(id) }, { $set: set });
        },
    };
    audit = {
        log: async (actor, action, target, data, ip) => {
            const id = crypto.randomUUID();
            await this.c('audit').insertOne({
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
        list: async (limit) => (await this.c('audit').find({}).sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => strip(d)),
    };
    aiFeedback = {
        upsert: async (row) => {
            await this.c('ai_feedback').replaceOne({ _id: s(row.reportId) }, { ...row }, { upsert: true });
        },
        recent: async (type, filter, limit) => {
            const f = { type: s(type) };
            if (filter.correct !== undefined)
                f.correct = Boolean(filter.correct);
            if (filter.modDecision)
                f.modDecision = filter.modDecision === 'approve' ? 'approve' : 'reject';
            return (await this.c('ai_feedback').find(f).sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => strip(d));
        },
        decisions: async (type, limit) => (await this.c('ai_feedback')
            .find({ type: s(type) }, { projection: { aiDecision: 1, modDecision: 1 } })
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray()).map((d) => ({ aiDecision: d.aiDecision, modDecision: d.modDecision })),
    };
    users = {
        count: async () => this.c('users').countDocuments({}),
        get: async (id) => strip(await this.c('users').findOne({ _id: s(id) })),
        byUsername: async (username) => strip(await this.c('users').findOne({ usernameLower: s(username).toLowerCase() })),
        insert: async (u) => {
            await this.c('users').insertOne({ ...u, usernameLower: u.username.toLowerCase(), _id: s(u.id) });
        },
        update: async (id, patch) => {
            const set = { ...patch };
            delete set.id;
            if (typeof patch.username === 'string')
                set.usernameLower = patch.username.toLowerCase();
            await this.c('users').updateOne({ _id: s(id) }, { $set: set });
        },
        list: async () => (await this.c('users').find({}).sort({ username: 1 }).toArray()).map((d) => strip(d)),
    };
    sessions = {
        insert: async (sess) => {
            await this.c('sessions').insertOne({ ...sess, expiresAtDate: new Date(sess.expiresAt), _id: s(sess.idHash) });
        },
        get: async (idHash) => {
            const d = await this.c('sessions').findOne({ _id: s(idHash) });
            if (!d)
                return null;
            const { expiresAtDate, ...rest } = strip(d);
            void expiresAtDate;
            return rest;
        },
        update: async (idHash, patch) => {
            const set = { ...patch };
            if (patch.expiresAt)
                set.expiresAtDate = new Date(patch.expiresAt);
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
    bucket() {
        return new GridFSBucket(this.db, { bucketName: 'avatars' });
    }
    avatars = {
        put: async (m, data) => {
            await new Promise((resolve, reject) => {
                const up = this.bucket().openUploadStreamWithId(s(m.id), `${s(m.userId)}.img`, {
                    metadata: { userId: s(m.userId), mime: s(m.mime), size: Number(m.size), createdAt: Number(m.createdAt) },
                });
                up.once('finish', () => resolve()).once('error', reject);
                up.end(data);
            });
        },
        get: async (id) => {
            const [file] = await this.bucket().find({ _id: s(id) }).limit(1).toArray();
            if (!file)
                return null;
            const chunks = [];
            await new Promise((resolve, reject) => {
                this.bucket()
                    .openDownloadStream(s(id))
                    .on('data', (c) => chunks.push(c))
                    .once('end', () => resolve())
                    .once('error', reject);
            });
            const md = file.metadata;
            return { meta: { id: s(id), userId: md.userId, mime: md.mime, size: md.size, createdAt: md.createdAt }, data: Buffer.concat(chunks) };
        },
        list: async (userId) => (await this.bucket().find({ 'metadata.userId': s(userId) }).sort({ 'metadata.createdAt': -1 }).toArray()).map((f) => ({
            id: String(f._id),
            userId: f.metadata.userId,
            mime: f.metadata.mime,
            size: f.length,
            createdAt: f.metadata.createdAt,
        })),
        delete: async (id) => {
            try {
                await this.bucket().delete(s(id));
            }
            catch {
                /* already gone */
            }
        },
        usage: async () => {
            const rows = await this.db
                .collection('avatars.files')
                .aggregate([{ $group: { _id: '$metadata.userId', total: { $sum: '$length' } } }])
                .toArray();
            const byUser = {};
            let total = 0;
            for (const r of rows) {
                byUser[r._id] = r.total;
                total += r.total;
            }
            return { total, byUser };
        },
    };
    /** Report photos in GridFS (bucket "photos"), keyed by their content-hash file name. */
    photoBucket() {
        return new GridFSBucket(this.db, { bucketName: 'photos' });
    }
    photos = {
        put: async (name, mime, data) => {
            if (await this.photos.has(name))
                return; // same content = same name: already stored
            await new Promise((resolve, reject) => {
                const up = this.photoBucket().openUploadStreamWithId(s(name), s(name), { metadata: { mime: s(mime) } });
                up.once('finish', () => resolve()).once('error', reject);
                up.end(data);
            });
        },
        get: async (name) => {
            const [file] = await this.photoBucket().find({ _id: s(name) }).limit(1).toArray();
            if (!file)
                return null;
            const chunks = [];
            await new Promise((resolve, reject) => {
                this.photoBucket()
                    .openDownloadStream(s(name))
                    .on('data', (c) => chunks.push(c))
                    .once('end', () => resolve())
                    .once('error', reject);
            });
            return { mime: file.metadata.mime, data: Buffer.concat(chunks) };
        },
        has: async (name) => (await this.db.collection('photos.files').countDocuments({ _id: s(name) }, { limit: 1 })) > 0,
    };
    settings = {
        get: async (key) => (await this.c('settings').findOne({ _id: s(key) }))?.value ?? null,
        set: async (key, value) => {
            await this.c('settings').updateOne({ _id: s(key) }, { $set: { value, updatedAt: Date.now() } }, { upsert: true });
        },
    };
    async stats() {
        const dayAgo = Date.now() - 86_400_000;
        const reports = this.c('reports');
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
//# sourceMappingURL=mongo.js.map