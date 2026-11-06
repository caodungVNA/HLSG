import crypto from 'node:crypto';
import { bus } from '../events.js';
import { haversine } from '../geo.js';
import { hourlyLimitMsg, MSG, type Msg } from '../i18n.js';
import { inRegion } from '../region.js';
import { traffic } from '../routing/traffic.js';
import { store, type Device } from '../store/index.js';
import { REPORT_TYPES, type Report, type ReportType } from '../types.js';
import { aiReview, aiVerify } from './ai.js';
import { COMMUNITY_EXPIRE_SCORE, decide, TRAFFIC_CHECKABLE, voteWeight, type Corroboration, type Decision, type DecisionInput } from './decide.js';
import { calibration, formatPrecedents, precedentsFor, recordFeedback, recordOutcome } from './learning.js';
import { loadStoredPhoto, persistPhotos, validateAndStore } from './photos.js';
import { AUTO_DECLINED, declinedNote, removedReports } from './removed.js';
import { credit } from '../accounts.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    public msg: Msg,
  ) {
    super(msg.vi);
  }
}

export interface SubmitInput {
  type: ReportType;
  lat: number;
  lng: number;
  line?: [number, number][] | null;
  title?: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high';
  reporterLat?: number | null;
  reporterLng?: number | null;
}

const DUPLICATE_RADIUS_M = 150;
const HOURLY_LIMIT_BASE = 10;

const expiryFor = (type: ReportType, from = Date.now()) => {
  const ttl = REPORT_TYPES[type].ttlHours;
  return ttl > 0 ? from + ttl * 3_600_000 : null;
};

const reporterDistanceKm = (r: Pick<Report, 'lat' | 'lng' | 'reporterLat' | 'reporterLng'>) =>
  r.reporterLat === null || r.reporterLng === null ? null : haversine(r.lat, r.lng, r.reporterLat, r.reporterLng) / 1000;

const near = (lat: number, lng: number, deg: number, statuses: Report['status'][]) =>
  store.reports.list({ statuses, bbox: { s: lat - deg, n: lat + deg, w: lng - deg, e: lng + deg }, limit: 200 });

export async function submitReport(device: Device, input: SubmitInput, files: { buffer: Buffer; size: number }[]) {
  if (device.banned) throw new HttpError(403, MSG.deviceBanned);
  const meta = REPORT_TYPES[input.type];
  if (!meta) throw new HttpError(400, MSG.badType);
  if (!inRegion(input.lat, input.lng)) throw new HttpError(422, MSG.outsideRegion);

  const limit = Math.round(HOURLY_LIMIT_BASE * (0.5 + device.trust * 1.5));
  if ((await store.reports.countByDeviceSince(device.id, Date.now() - 3_600_000)) >= limit) {
    throw new HttpError(429, hourlyLimitMsg(limit));
  }

  let photos;
  try {
    photos = validateAndStore(files);
  } catch (err) {
    throw new HttpError(400, (err as { msg?: Msg }).msg ?? MSG.badData);
  }
  await persistPhotos(photos);

  // Merge duplicates into an upvote instead of cluttering the map.
  if (!meta.modOnly && !input.line) {
    const dup = (await near(input.lat, input.lng, 0.003, ['active', 'needs_review', 'pending'])).find(
      (r) => r.type === input.type && haversine(r.lat, r.lng, input.lat, input.lng) <= DUPLICATE_RADIUS_M,
    );
    if (dup && dup.deviceId !== device.id) {
      const voted = await vote(dup.id, device, 1, input.reporterLat ?? null, input.reporterLng ?? null);
      return { merged: true, report: voted };
    }
  }

  const now = Date.now();
  const report: Report = {
    id: crypto.randomUUID(),
    deviceId: device.id,
    type: input.type,
    lat: input.lat,
    lng: input.lng,
    line: input.line && input.line.length >= 2 ? input.line : null,
    title: (input.title?.trim() || meta.label).slice(0, 120),
    description: (input.description ?? '').trim().slice(0, 2000),
    photos: photos.map((p) => p.url),
    photoHashes: photos.map((p) => p.hash),
    severity: input.severity ?? 'medium',
    status: 'pending',
    verifiedBy: null,
    ai: null,
    flags: [],
    upvotes: 0,
    downvotes: 0,
    score: 0,
    reporterLat: input.reporterLat ?? null,
    reporterLng: input.reporterLng ?? null,
    createdAt: now,
    updatedAt: now,
    expiresAt: expiryFor(input.type, now),
    reviewedBy: null,
    reviewNote: null,
    source: 'user',
  };
  // The same person sending again what a moderator took down in the last 14 days: declined without the AI review, and no penalty.
  const removed = removedReports.matchDevice(device.id, report, now);
  if (removed) {
    report.status = 'rejected';
    report.reviewedBy = AUTO_DECLINED;
    report.reviewNote = declinedNote(removed);
  }
  await store.reports.insert(report);
  for (const p of photos) await store.photoHashes.add(p.hash, report.id);
  bus.emit('queue:changed');
  if (removed) return { merged: false, report };

  // Review asynchronously; the client gets an immediate "pending" response and a realtime update later.
  void review(report.id).catch((err) => console.error('[review]', err));
  return { merged: false, report };
}

/** Independent evidence for a report: confirmations from other nearby devices + live GPS speeds. */
async function corroborationFor(r: Report): Promise<Corroboration> {
  return {
    independentReports: await store.votes.confirmations(r.id, r.deviceId),
    slowTraffic: TRAFFIC_CHECKABLE.has(r.type) ? traffic.slowTrafficAt(r.lat, r.lng) : null,
  };
}

async function isReusedRejectedPhoto(r: Report) {
  for (const h of r.photoHashes) {
    const hit = await store.photoHashes.find(h);
    if (hit !== null && hit.reportId !== r.id && hit.verdict === 'rejected') return true;
  }
  return false;
}

async function baseInput(r: Report): Promise<DecisionInput> {
  return {
    type: r.type,
    ai: r.ai,
    trust: (await store.devices.get(r.deviceId))?.trust ?? 0.4,
    photoCount: r.photos.length,
    reporterDistanceKm: reporterDistanceKm(r),
    photoReusedFromRejected: await isReusedRejectedPhoto(r),
    communityScore: r.score,
    calibration: (await calibration()).get(r.type),
    corroboration: await corroborationFor(r),
  };
}

async function applyOutcome(r: Report, d: Decision) {
  const wasActive = r.status === 'active';
  r.status = d.status;
  r.verifiedBy = d.verifiedBy;
  r.flags = d.flags;
  if (d.status === 'active' && !wasActive) {
    r.expiresAt = expiryFor(r.type);
    if (r.source === 'user') credit(r.deviceId, 'reports');
  }
  if (d.status === 'rejected') {
    await store.devices.adjustTrust(r.deviceId, -0.05, 'bad');
    await store.photoHashes.setVerdict(r.photoHashes, 'rejected');
  }
  await store.reports.save(r);
  bus.emit(d.status === 'active' ? 'report:upsert' : 'report:remove', r);
  bus.emit('queue:changed');
}

/**
 * Automated review, run immediately when a report arrives (results are pushed to clients in real time).
 * Pass 1: AI vision review with moderator precedents. Pass 2 (only for auto-approve candidates with photos):
 * an independent adversarial check. Photo-less reports are published only with independent corroboration.
 */
export async function review(reportId: string): Promise<Report | null> {
  const started = Date.now();
  const report = await store.reports.get(reportId);
  if (!report) return null;
  const input = await baseInput(report);
  const nearby = (await near(report.lat, report.lng, 0.005, ['active']))
    .filter((r) => r.id !== report.id)
    .map((r) => ({ type: r.type, title: r.title, distanceM: haversine(r.lat, r.lng, report.lat, report.lng) }))
    .filter((r) => r.distanceM <= 500)
    .slice(0, 5);

  const photos = (await Promise.all(report.photos.map(loadStoredPhoto))).filter((p): p is NonNullable<typeof p> => p !== null);
  // The adversarial second pass does not depend on the first one (it never sees it), so it starts at the same time:
  // an auto-approval then takes one AI round-trip instead of two. Its answer is only used when the first pass approves.
  const verifierRun = photos.length ? aiVerify(report, photos).catch(() => null) : null;
  const ai = await aiReview(report, photos, {
    reporterTrust: input.trust,
    reporterDistanceKm: input.reporterDistanceKm,
    nearbyActive: nearby,
    photoReusedFromRejected: input.photoReusedFromRejected,
    precedents: formatPrecedents(await precedentsFor(report.type)),
  });

  let fresh = await store.reports.get(reportId);
  if (!fresh || fresh.reviewedBy) return fresh; // a moderator acted while AI was running: theirs wins
  fresh.ai = ai;
  let d = decide({ ...(await baseInput(fresh)), ai });
  if (d.reason === 'run_verifier') {
    const verifier = verifierRun ? await verifierRun : await aiVerify(fresh, photos);
    fresh = await store.reports.get(reportId);
    if (!fresh || fresh.reviewedBy) return fresh;
    fresh.ai = ai ? { ...ai, verifier } : null;
    d = decide({ ...(await baseInput(fresh)), ai: fresh.ai, verifier });
  }
  if (ai?.suggested_title && fresh.title === REPORT_TYPES[fresh.type].label) fresh.title = ai.suggested_title.slice(0, 120);
  // titles in both languages, so Vietnamese readers never get an English title and the other way round
  if (ai?.suggested_title || ai?.suggested_title_en)
    fresh.i18n = {
      vi: { title: ai.suggested_title?.slice(0, 120) || undefined },
      en: { title: ai.suggested_title_en?.slice(0, 120) || undefined },
    };
  await applyOutcome(fresh, d);
  bus.emit('report:reviewed', fresh);
  console.log(`[review] ${fresh.id.slice(0, 8)} ${fresh.type} ${photos.length} photo(s) → ${fresh.status} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  return fresh;
}

/**
 * Re-evaluate a report waiting for review when new evidence arrives (a confirmation, live traffic data)
 * without calling the AI again. Only ever promotes to active; never rejects on its own.
 */
export async function reconsider(reportId: string): Promise<Report | null> {
  const r = await store.reports.get(reportId);
  if (!r || r.status !== 'needs_review' || r.reviewedBy) return r;
  const d = decide({ ...(await baseInput(r)), verifier: r.ai?.verifier ?? null });
  if (d.status === 'active') {
    await applyOutcome(r, d);
    return r;
  }
  if (d.flags.join() !== r.flags.join()) {
    r.flags = d.flags;
    await store.reports.save(r);
  }
  return r;
}

/**
 * Reports whose AI review failed (provider overloaded, network) are reviewed again automatically: after 2, 5, 10,
 * 20 and 40 minutes. Moderators can still decide at any time; their decision always wins.
 */
const aiRetries = new Map<string, { n: number; at: number }>();
const AI_RETRY_MIN = [2, 5, 10, 20, 40, 60, 120, 240, 480, 720, 1440, 1440];
/** Reports still waiting for a successful AI review (shown on the moderator page). */
export function aiRetryQueue() {
  return [...aiRetries.values()].filter((v) => v.n < AI_RETRY_MIN.length).length;
}

export async function retryFailedAiReviews(now = Date.now()) {
  let retried = 0;
  for (const r of await store.reports.list({ statuses: ['needs_review', 'pending'], since: now - 3 * 24 * 3_600_000, limit: 300 })) {
    if (r.reviewedBy || !r.ai?.error) continue;
    const st = aiRetries.get(r.id) ?? { n: 0, at: r.updatedAt ?? r.createdAt };
    if (st.n >= AI_RETRY_MIN.length || now - st.at < AI_RETRY_MIN[st.n] * 60_000) continue;
    aiRetries.set(r.id, { n: st.n + 1, at: now });
    await review(r.id).catch((err) => console.error('[review retry]', (err as Error).message));
    retried++;
    if (retried >= 3) break; // gentle on free AI quotas
  }
  return retried;
}

/** Periodic sweep: recent reports whose truth can be checked against live GPS speeds. */
export async function reconsiderPending() {
  const since = Date.now() - 3 * 3_600_000;
  let promoted = 0;
  for (const r of await store.reports.list({ statuses: ['needs_review'], since, limit: 500 })) {
    if (!TRAFFIC_CHECKABLE.has(r.type)) continue;
    if ((await reconsider(r.id))?.status === 'active') promoted++;
  }
  return promoted;
}

export async function vote(reportId: string, device: Device, value: 1 | -1, lat: number | null, lng: number | null) {
  if (device.banned) throw new HttpError(403, MSG.deviceBanned);
  const r = await store.reports.get(reportId);
  if (!r) throw new HttpError(404, MSG.reportNotFound);
  if (r.deviceId === device.id) throw new HttpError(400, MSG.selfVote);
  if (r.status === 'rejected' || r.status === 'expired') throw new HttpError(409, MSG.reportInactive);

  const distKm = lat === null || lng === null ? null : haversine(lat, lng, r.lat, r.lng) / 1000;
  // a first "still there" on a live alert counts for the leaderboard (changing one's vote does not count twice)
  const firstConfirm = value === 1 && r.status === 'active' && !(await store.votes.forReport(r.id)).some((v) => v.deviceId === device.id);
  await store.votes.upsert(r.id, device.id, value, voteWeight(device.trust, distKm));
  if (firstConfirm) credit(device.id, 'confirms');
  const t = await store.votes.tally(r.id);
  r.upvotes = t.up;
  r.downvotes = t.down;
  r.score = Math.round(t.score * 100) / 100;

  const meta = REPORT_TYPES[r.type];
  if (r.status === 'active') {
    if (r.score <= COMMUNITY_EXPIRE_SCORE && r.verifiedBy !== 'mod') {
      r.status = 'expired';
      if (Date.now() - r.createdAt < 30 * 60_000) await store.devices.adjustTrust(r.deviceId, -0.05, 'bad');
      await store.reports.save(r);
      // taken down by users soon after the AI published it: the AI was wrong
      if (Date.now() - r.createdAt < 3 * 3_600_000) await recordOutcome(r, 'reject', 'disputed').catch(() => {});
      bus.emit('report:remove', r);
      return r;
    }
    if (r.score <= COMMUNITY_EXPIRE_SCORE - 1 && r.verifiedBy === 'mod' && !r.flags.includes('community_disputed')) {
      // Moderator-approved items are never auto-expired by votes, but disputes are surfaced to moderators.
      r.flags = [...r.flags, 'community_disputed'];
      bus.emit('queue:changed');
    }
    if (value === 1 && meta.ttlHours > 0 && meta.ttlHours <= 24 && r.expiresAt) {
      // "Still there" confirmations extend short-lived alerts.
      r.expiresAt = Math.max(r.expiresAt, Date.now() + (meta.ttlHours * 3_600_000) / 2);
    }
    await store.reports.save(r);
    bus.emit('report:upsert', r);
    // another device on the spot says "still there": the AI's approval was right
    if (value === 1 && r.score > 0) await recordOutcome(r, 'approve', 'confirmed').catch(() => {});
    return r;
  }

  await store.reports.save(r);
  // New confirmation = new evidence: re-check immediately so a now-corroborated alert goes live in real time.
  const after = r.status === 'needs_review' ? await reconsider(r.id) : r;
  if (after?.status !== 'active') bus.emit('queue:changed');
  return after ?? r;
}

export interface ModPatch {
  type?: ReportType;
  title?: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high';
  lat?: number;
  lng?: number;
  line?: [number, number][] | null;
  expiresInHours?: number | null;
}

export async function modDecision(reportId: string, modName: string, decision: 'approve' | 'reject', note?: string, patch?: ModPatch, ip?: string) {
  const r = await store.reports.get(reportId);
  if (!r) throw new HttpError(404, MSG.reportNotFound);
  const wasActive = r.status === 'active';
  if (patch) {
    if (patch.type && REPORT_TYPES[patch.type]) r.type = patch.type;
    if (patch.title !== undefined) r.title = patch.title.slice(0, 120);
    if (patch.description !== undefined) r.description = patch.description.slice(0, 2000);
    if (patch.severity) r.severity = patch.severity;
    if (patch.lat !== undefined && patch.lng !== undefined && inRegion(patch.lat, patch.lng)) {
      r.lat = patch.lat;
      r.lng = patch.lng;
    }
    if (patch.line !== undefined) r.line = patch.line;
  }
  r.reviewedBy = modName;
  r.reviewNote = note?.slice(0, 1000) ?? null;

  r.flags = r.flags.filter((f) => f !== 'community_disputed');
  if (decision === 'approve') {
    r.status = 'active';
    r.verifiedBy = 'mod';
    r.expiresAt =
      patch?.expiresInHours === null
        ? null
        : patch?.expiresInHours
          ? Date.now() + patch.expiresInHours * 3_600_000
          : expiryFor(r.type);
    if (!wasActive) {
      await store.devices.adjustTrust(r.deviceId, 0.05, 'ok');
      if (r.source === 'user') credit(r.deviceId, 'reports');
    }
    await store.photoHashes.setVerdict(r.photoHashes, 'ok');
  } else {
    r.status = 'rejected';
    if (!wasActive || r.verifiedBy !== 'mod') await store.devices.adjustTrust(r.deviceId, -0.1, 'bad');
    await store.photoHashes.setVerdict(r.photoHashes, 'rejected');
  }
  // Voters who agreed with the final outcome earn a little trust; those who disagreed lose a little.
  for (const v of await store.votes.forReport(r.id)) {
    const agreed = v.value > 0 === (decision === 'approve');
    await store.devices.adjustTrust(v.deviceId, agreed ? 0.01 : -0.01);
  }
  await store.reports.save(r);
  await recordFeedback(r, decision, note ?? null);
  await store.audit.log(modName, `report.${decision}`, r.id, { note, patch, aiDecision: r.ai?.decision ?? null }, ip);
  bus.emit(r.status === 'active' ? 'report:upsert' : 'report:remove', r);
  bus.emit('queue:changed');
  return r;
}

export async function expireDue() {
  const due = await store.reports.expireDue(Date.now());
  for (const r of due) {
    bus.emit('report:remove', r);
    // lived its whole lifetime on the map and nobody disputed it
    if (r.downvotes === 0) await recordOutcome(r, 'approve', 'lasted').catch(() => {});
  }
  return due.length;
}
