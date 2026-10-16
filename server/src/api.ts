import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { aiConfigured, config } from './config.js';
import { auditRepo, devicesRepo, feedbackRepo, reportsRepo, stats, type Device } from './db.js';
import { bus } from './events.js';
import { parseBbox } from './geo.js';
import { geocode, reverseGeocode, tileProviders } from './maps.js';
import { calibration, MIN_SAMPLES } from './moderation/learning.js';
import { HttpError, modDecision, review, submitReport, vote } from './moderation/pipeline.js';
import { bboxForTrip, planRoutes, RouteError } from './routing/router.js';
import { graphStore } from './routing/store.js';
import { traffic } from './routing/traffic.js';
import { langOf, MSG, pick } from './i18n.js';
import { inRegion, regionForClients } from './region.js';
import { REPORT_TYPE_KEYS, REPORT_TYPES, toPublic, type ReportStatus } from './types.js';

const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

declare module 'express-serve-static-core' {
  interface Request {
    device?: Device;
    modName?: string;
  }
}

/** Anonymous identity: clients generate a random id once and send it as X-Device-Id. No login required. */
function requireDevice(req: Request, _res: Response, next: NextFunction) {
  const id = String(req.header('x-device-id') ?? '');
  if (!DEVICE_ID_RE.test(id)) return next(new HttpError(400, MSG.badDevice));
  req.device = devicesRepo.touch(id, req.header('x-platform') ?? undefined);
  next();
}

function requireMod(req: Request, _res: Response, next: NextFunction) {
  const auth = req.header('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const name = token ? config.modTokens.get(token) : undefined;
  if (!name) return next(new HttpError(401, MSG.needMod));
  req.modName = name;
  next();
}

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown> | unknown) => (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxPhotoBytes, files: config.maxPhotos, fields: 20, fieldSize: 64 * 1024 },
});

const deviceKey = (req: Request) => String(req.header('x-device-id') ?? req.ip);
const limiter = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: deviceKey,
    handler: (req, res) => res.status(429).json({ error: pick(langOf(req), MSG.rateLimited) }),
  });

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const lineSchema = z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).max(500);

const ReportInput = z.object({
  type: z.enum(REPORT_TYPE_KEYS as [string, ...string[]]),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  line: lineSchema.nullish(),
  title: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  severity: z.enum(['low', 'medium', 'high']).optional(),
  reporterLat: z.number().min(-90).max(90).nullish(),
  reporterLng: z.number().min(-180).max(180).nullish(),
});

export function apiRouter() {
  const r = express.Router();
  r.use(express.json({ limit: '256kb' }));

  r.get('/health', (_req, res) => {
    res.json({
      ok: true,
      graph: graphStore.graph ? { version: graphStore.graph.version, segments: graphStore.graph.segCount, tiles: graphStore.loadedTiles } : null,
      ai: aiConfigured(),
      online: traffic.onlineCount,
      time: Date.now(),
    });
  });

  r.get('/version', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ server: config.appVersion, minClient: config.minClientVersion });
  });

  r.get(
    '/config',
    wrap(async (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.json({
        providers: await tileProviders(),
        reportTypes: REPORT_TYPES,
        aiReview: aiConfigured(),
        maxPhotos: config.maxPhotos,
        version: { server: config.appVersion, minClient: config.minClientVersion },
        region: regionForClients(),
        graphVersion: graphStore.graph?.version ?? null,
        defaultCenter: { lat: 10.7769, lng: 106.7009, zoom: 13 },
      });
    }),
  );

  r.get(
    '/geocode',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const q = String(req.query.q ?? '').trim();
      if (q.length < 2) return res.json({ results: [] });
      const lat = req.query.lat ? Number(req.query.lat) : undefined;
      const lng = req.query.lng ? Number(req.query.lng) : undefined;
      // Only places inside the service area are offered.
      res.json({ results: (await geocode(q.slice(0, 200), lat, lng)).filter((p) => inRegion(p.lat, p.lng)) });
    }),
  );

  r.get(
    '/reverse',
    limiter(60_000, 60),
    wrap(async (req, res) => {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new HttpError(400, MSG.badLatLng);
      res.json({ result: await reverseGeocode(lat, lng) });
    }),
  );

  r.post(
    '/route',
    limiter(60_000, 40),
    wrap(async (req, res) => {
      const body = z
        .object({
          from: latLng,
          to: latLng,
          profile: z.enum(['car', 'motorbike', 'bicycle', 'foot']).default('motorbike'),
          alternatives: z.number().int().min(1).max(4).optional(),
          avoidHazards: z.boolean().optional(),
          balanceCrowd: z.boolean().optional(),
        })
        .parse(req.body);
      if (!inRegion(body.from.lat, body.from.lng) || !inRegion(body.to.lat, body.to.lng)) {
        return res.status(422).json({ error: pick(langOf(req), MSG.outsideRegion), code: 'OUTSIDE_REGION' });
      }
      try {
        const bbox = bboxForTrip(body.from, body.to, config.maxRouteKm);
        const g = await graphStore.ensure(bbox);
        if (traffic.graph !== g) traffic.attach(g);
        const result = planRoutes(g, traffic, body.from, body.to, { ...body, lang: langOf(req) });
        const hazardIds = new Set(result.routes.flatMap((x) => x.hazardReportIds));
        const hazards = [...hazardIds].map((id) => reportsRepo.get(id)).filter((x) => x !== null).map((x) => toPublic(x!));
        res.json({ ...result, hazards });
      } catch (err) {
        if (err instanceof RouteError) {
          const status = err.code === 'NO_ROUTE' ? 404 : err.code === 'GRAPH_UNAVAILABLE' ? 503 : 422;
          return res.status(status).json({ error: pick(langOf(req), err.msg), code: err.code });
        }
        if (err instanceof Error && /Overpass|fetch failed|aborted|timeout/i.test(err.message)) {
          return res.status(503).json({ error: pick(langOf(req), MSG.graphUnavailable), code: 'GRAPH_UNAVAILABLE' });
        }
        throw err;
      }
    }),
  );

  r.get('/reports', (req, res) => {
    const bbox = parseBbox(req.query.bbox);
    const statusParam = String(req.query.status ?? 'active');
    const statuses: ReportStatus[] =
      statusParam === 'community' ? ['active', 'needs_review', 'pending'] : statusParam === 'review' ? ['needs_review', 'pending'] : ['active'];
    const list = reportsRepo.list({ statuses, bbox, limit: Number(req.query.limit) || 500 });
    res.set('Cache-Control', 'no-store');
    res.json({ reports: list.map(toPublic) });
  });

  r.get('/reports/:id', (req, res, next) => {
    const rep = reportsRepo.get(req.params.id);
    if (!rep) return next(new HttpError(404, MSG.notFound));
    res.json({ report: toPublic(rep) });
  });

  r.post(
    '/reports',
    requireDevice,
    limiter(60_000, 6),
    upload.array('photos', config.maxPhotos),
    wrap(async (req, res) => {
      const raw = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;
      const input = ReportInput.parse(raw);
      const files = ((req.files as Express.Multer.File[]) ?? []).map((f) => ({ buffer: f.buffer, size: f.size }));
      const out = await submitReport(req.device!, input as Parameters<typeof submitReport>[1], files);
      res.status(out.merged ? 200 : 201).json({ merged: out.merged, report: toPublic(out.report) });
    }),
  );

  r.post(
    '/reports/:id/vote',
    requireDevice,
    limiter(60_000, 30),
    wrap(async (req, res) => {
      const b = z
        .object({ value: z.union([z.literal(1), z.literal(-1)]), lat: z.number().nullish(), lng: z.number().nullish() })
        .parse(req.body);
      const rep = await vote(req.params.id, req.device!, b.value, b.lat ?? null, b.lng ?? null);
      res.json({ report: toPublic(rep) });
    }),
  );

  r.get('/me', requireDevice, (req, res) => {
    const d = req.device!;
    res.json({
      device: { trust: d.trust, reportsOk: d.reportsOk, reportsBad: d.reportsBad, banned: d.banned, since: d.createdAt },
      reports: reportsRepo.list({ deviceId: d.id, limit: 50 }).map(toPublic),
      feedback: feedbackRepo.listForDevice(d.id),
    });
  });

  r.post(
    '/feedback',
    requireDevice,
    limiter(60 * 60_000, 10),
    wrap(async (req, res) => {
      const b = z
        .object({
          kind: z.enum(['bug', 'feature', 'complaint', 'map_issue', 'other']),
          message: z.string().min(5).max(4000),
          contact: z.string().max(200).nullish(),
          lat: z.number().nullish(),
          lng: z.number().nullish(),
        })
        .parse(req.body);
      const now = Date.now();
      const f = {
        id: crypto.randomUUID(),
        deviceId: req.device!.id,
        kind: b.kind,
        message: b.message,
        contact: b.contact ?? null,
        lat: b.lat ?? null,
        lng: b.lng ?? null,
        status: 'open' as const,
        response: null,
        handledBy: null,
        createdAt: now,
        updatedAt: now,
      };
      feedbackRepo.insert(f);
      bus.emit('feedback:new');
      res.status(201).json({ feedback: f });
    }),
  );

  // ---------------- Moderator API ----------------
  const mod = express.Router();
  mod.use(requireMod);

  mod.get('/whoami', (req, res) => res.json({ name: req.modName }));
  mod.get('/stats', (_req, res) => res.json({ ...stats(), online: traffic.onlineCount, navigating: traffic.sessions.size }));

  mod.get('/reports', (req, res) => {
    const status = String(req.query.status ?? 'needs_review');
    const statuses = (status === 'all' ? ['pending', 'needs_review', 'active', 'rejected', 'expired'] : status.split(',')) as ReportStatus[];
    let list = reportsRepo.list({ statuses, bbox: parseBbox(req.query.bbox), limit: Number(req.query.limit) || 300 });
    if (statuses.includes('needs_review') && !statuses.includes('active')) {
      // Active reports disputed by the community also belong in the review queue.
      const disputed = reportsRepo.list({ statuses: ['active'], limit: 300 }).filter((r) => r.flags.includes('community_disputed'));
      list = [...disputed, ...list];
    }
    res.json({
      reports: list.map((rep) => {
        const d = devicesRepo.get(rep.deviceId);
        return {
          ...toPublic(rep),
          reporter: d ? { id: d.id.slice(0, 8), trust: d.trust, ok: d.reportsOk, bad: d.reportsBad, banned: d.banned } : null,
          reporterLat: rep.reporterLat,
          reporterLng: rep.reporterLng,
          deviceId: rep.deviceId,
        };
      }),
    });
  });

  mod.post(
    '/reports/:id/decision',
    wrap(async (req, res) => {
      const b = z
        .object({
          decision: z.enum(['approve', 'reject']),
          note: z.string().max(1000).optional(),
          patch: z
            .object({
              type: z.enum(REPORT_TYPE_KEYS as [string, ...string[]]).optional(),
              title: z.string().max(120).optional(),
              description: z.string().max(2000).optional(),
              severity: z.enum(['low', 'medium', 'high']).optional(),
              lat: z.number().optional(),
              lng: z.number().optional(),
              line: lineSchema.nullable().optional(),
              expiresInHours: z.number().positive().max(24 * 365).nullable().optional(),
            })
            .optional(),
        })
        .parse(req.body);
      const rep = modDecision(req.params.id, req.modName!, b.decision, b.note, b.patch as Parameters<typeof modDecision>[4]);
      res.json({ report: toPublic(rep) });
    }),
  );

  mod.post(
    '/reports/:id/reanalyze',
    wrap(async (req, res) => {
      const existing = reportsRepo.get(req.params.id);
      if (!existing) throw new HttpError(404, MSG.notFound);
      existing.reviewedBy = null;
      existing.status = 'pending';
      reportsRepo.save(existing);
      auditRepo.log(req.modName!, 'report.reanalyze', existing.id);
      const rep = await review(existing.id);
      res.json({ report: rep ? toPublic(rep) : null });
    }),
  );

  mod.delete('/reports/:id', (req, res) => {
    const rep = reportsRepo.get(req.params.id);
    if (rep) {
      reportsRepo.delete(rep.id);
      auditRepo.log(req.modName!, 'report.delete', rep.id, { title: rep.title });
      bus.emit('report:remove', rep);
      bus.emit('queue:changed');
    }
    res.json({ ok: true });
  });

  /** Moderators can publish official notices (e.g. a metro construction closure) directly. */
  mod.post(
    '/reports',
    upload.array('photos', config.maxPhotos),
    wrap(async (req, res) => {
      const raw = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;
      const input = ReportInput.parse(raw);
      const modDevice = devicesRepo.touch(`mod_${crypto.createHash('sha1').update(req.modName!).digest('hex').slice(0, 16)}`, 'mod');
      devicesRepo.adjustTrust(modDevice.id, 1);
      const files = ((req.files as Express.Multer.File[]) ?? []).map((f) => ({ buffer: f.buffer, size: f.size }));
      const out = await submitReport({ ...modDevice, trust: 1 }, input as Parameters<typeof submitReport>[1], files);
      const rep = modDecision(out.report.id, req.modName!, 'approve', 'Đăng trực tiếp bởi moderator');
      res.status(201).json({ report: toPublic(rep) });
    }),
  );

  mod.get('/feedback', (req, res) => res.json({ feedback: feedbackRepo.list(req.query.status ? String(req.query.status) : undefined) }));
  mod.patch(
    '/feedback/:id',
    wrap(async (req, res) => {
      const b = z
        .object({ status: z.enum(['open', 'in_progress', 'resolved', 'dismissed']).optional(), response: z.string().max(4000).optional() })
        .parse(req.body);
      feedbackRepo.update(req.params.id, { ...b, handledBy: req.modName });
      auditRepo.log(req.modName!, 'feedback.update', req.params.id, b);
      res.json({ ok: true });
    }),
  );

  mod.get('/devices', (req, res) =>
    res.json({ devices: devicesRepo.list(300, req.query.sort === 'trust' ? 'trust' : 'last_seen') }),
  );
  mod.post(
    '/devices/:id/ban',
    wrap(async (req, res) => {
      const banned = z.object({ banned: z.boolean() }).parse(req.body).banned;
      devicesRepo.setBanned(req.params.id, banned);
      auditRepo.log(req.modName!, banned ? 'device.ban' : 'device.unban', req.params.id);
      res.json({ ok: true });
    }),
  );
  mod.get('/audit', (_req, res) => res.json({ entries: auditRepo.list(300) }));

  /** How well the AI matches moderators, per report type, and the thresholds learned from that. */
  mod.get('/ai-quality', (_req, res) => {
    res.json({ minSamples: MIN_SAMPLES, aiEnabled: aiConfigured(), types: [...calibration().values()] });
  });

  r.use('/mod', mod);

  // Error handler: consistent JSON errors
  r.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const lang = langOf(req);
    if (err instanceof HttpError) return res.status(err.status).json({ error: pick(lang, err.msg) });
    if (err instanceof z.ZodError) return res.status(400).json({ error: pick(lang, MSG.badData), details: err.issues });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: `${lang === 'en' ? 'Upload error' : 'Lỗi tải ảnh'}: ${err.message}` });
    if (err instanceof SyntaxError) return res.status(400).json({ error: pick(lang, MSG.badJson) });
    console.error('[api]', err);
    res.status(500).json({ error: pick(lang, MSG.server) });
  });

  return r;
}
