import crypto from 'node:crypto';
import { auditRepo, devicesRepo, photoHashRepo, reportsRepo, votesRepo, type Device } from '../db.js';
import { bus } from '../events.js';
import { haversine } from '../geo.js';
import { REPORT_TYPES, type Report, type ReportType } from '../types.js';
import { aiReview, aiVerify } from './ai.js';
import { inRegion } from '../region.js';
import { traffic } from '../routing/traffic.js';
import { hourlyLimitMsg, MSG, type Msg } from '../i18n.js';
import { COMMUNITY_EXPIRE_SCORE, decide, TRAFFIC_CHECKABLE, voteWeight, type Corroboration, type Decision, type DecisionInput } from './decide.js';
import { calibration, formatPrecedents, precedentsFor, recordFeedback } from './learning.js';
import { loadStoredPhoto, validateAndStore } from './photos.js';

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

export async function submitReport(device: Device, input: SubmitInput, files: { buffer: Buffer; size: number }[]) {
  if (device.banned) throw new HttpError(403, MSG.deviceBanned);
  const meta = REPORT_TYPES[input.type];
  if (!meta) throw new HttpError(400, MSG.badType);
  if (!inRegion(input.lat, input.lng)) throw new HttpError(422, MSG.outsideRegion);

  const limit = Math.round(HOURLY_LIMIT_BASE * (0.5 + device.trust * 1.5));
  if (reportsRepo.countByDeviceSince(device.id, Date.now() - 3_600_000) >= limit) {
    throw new HttpError(429, hourlyLimitMsg(limit));
  }

  let photos;
  try {
    photos = validateAndStore(files);
  } catch (err) {
    throw new HttpError(400, (err as { msg?: Msg }).msg ?? MSG.badData);
  }

  // Merge duplicates into an upvote instead of cluttering the map.
  if (!meta.modOnly && !input.line) {
    const dup = reportsRepo
      .near(input.lat, input.lng, 0.003, ['active', 'needs_review', 'pending'])
      .find((r) => r.type === input.type && haversine(r.lat, r.lng, input.lat, input.lng) <= DUPLICATE_RADIUS_M);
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
  reportsRepo.insert(report);
  for (const p of photos) photoHashRepo.add(p.hash, report.id);
  bus.emit('queue:changed');

  // Review asynchronously; the client gets an immediate "pending" response and a realtime update later.
  void review(report.id).catch((err) => console.error('[review]', err));
  return { merged: false, report };
}

/** Independent evidence for a report: confirmations from other nearby devices + live GPS speeds. */
function corroborationFor(r: Report): Corroboration {
  return {
    independentReports: votesRepo.confirmations(r.id, r.deviceId),
    slowTraffic: TRAFFIC_CHECKABLE.has(r.type) ? traffic.slowTrafficAt(r.lat, r.lng) : null,
  };
}

function isReusedRejectedPhoto(r: Report) {
  return r.photoHashes.some((h) => {
    const hit = photoHashRepo.find(h);
    return hit !== null && hit.reportId !== r.id && hit.verdict === 'rejected';
  });
}

function baseInput(r: Report): DecisionInput {
  return {
    type: r.type,
    ai: r.ai,
    trust: devicesRepo.get(r.deviceId)?.trust ?? 0.4,
    photoCount: r.photos.length,
    reporterDistanceKm: reporterDistanceKm(r),
    photoReusedFromRejected: isReusedRejectedPhoto(r),
    communityScore: r.score,
    calibration: calibration().get(r.type),
    corroboration: corroborationFor(r),
  };
}

function applyOutcome(r: Report, d: Decision) {
  const wasActive = r.status === 'active';
  r.status = d.status;
  r.verifiedBy = d.verifiedBy;
  r.flags = d.flags;
  if (d.status === 'active' && !wasActive) r.expiresAt = expiryFor(r.type);
  if (d.status === 'rejected') {
    devicesRepo.adjustTrust(r.deviceId, -0.05, 'bad');
    photoHashRepo.setVerdict(r.photoHashes, 'rejected');
  }
  reportsRepo.save(r);
  bus.emit(d.status === 'active' ? 'report:upsert' : 'report:remove', r);
  bus.emit('queue:changed');
}

/**
 * Automated review, run immediately when a report arrives (results are pushed to clients in real time).
 * Pass 1: AI vision review with moderator precedents. Pass 2 (only for auto-approve candidates with photos):
 * an independent adversarial check. Photo-less reports are published only with independent corroboration.
 */
export async function review(reportId: string): Promise<Report | null> {
  const report = reportsRepo.get(reportId);
  if (!report) return null;
  const input = baseInput(report);
  const nearby = reportsRepo
    .near(report.lat, report.lng, 0.005, ['active'])
    .filter((r) => r.id !== report.id)
    .map((r) => ({ type: r.type, title: r.title, distanceM: haversine(r.lat, r.lng, report.lat, report.lng) }))
    .filter((r) => r.distanceM <= 500)
    .slice(0, 5);

  const photos = report.photos.map(loadStoredPhoto).filter((p): p is NonNullable<typeof p> => p !== null);
  const ai = await aiReview(report, photos, {
    reporterTrust: input.trust,
    reporterDistanceKm: input.reporterDistanceKm,
    nearbyActive: nearby,
    photoReusedFromRejected: input.photoReusedFromRejected,
    precedents: formatPrecedents(precedentsFor(report.type)),
  });

  let fresh = reportsRepo.get(reportId);
  if (!fresh || fresh.reviewedBy) return fresh; // a moderator acted while AI was running: theirs wins
  fresh.ai = ai;
  let d = decide({ ...baseInput(fresh), ai });
  if (d.reason === 'run_verifier') {
    const verifier = await aiVerify(fresh, photos);
    fresh = reportsRepo.get(reportId);
    if (!fresh || fresh.reviewedBy) return fresh;
    fresh.ai = ai ? { ...ai, verifier } : null;
    d = decide({ ...baseInput(fresh), ai: fresh.ai, verifier });
  }
  if (ai?.suggested_title && fresh.title === REPORT_TYPES[fresh.type].label) fresh.title = ai.suggested_title.slice(0, 120);
  applyOutcome(fresh, d);
  return fresh;
}

/**
 * Re-evaluate a report waiting for review when new evidence arrives (a confirmation, live traffic data)
 * without calling the AI again. Only ever promotes to active; never rejects on its own.
 */
export function reconsider(reportId: string): Report | null {
  const r = reportsRepo.get(reportId);
  if (!r || r.status !== 'needs_review' || r.reviewedBy) return r;
  const d = decide({ ...baseInput(r), verifier: r.ai?.verifier ?? null });
  if (d.status === 'active') {
    applyOutcome(r, d);
    return r;
  }
  if (d.flags.join() !== r.flags.join()) {
    r.flags = d.flags;
    reportsRepo.save(r);
  }
  return r;
}

/** Periodic sweep: recent reports whose truth can be checked against live GPS speeds. */
export function reconsiderPending() {
  const since = Date.now() - 3 * 3_600_000;
  let promoted = 0;
  for (const r of reportsRepo.list({ statuses: ['needs_review'], since, limit: 500 })) {
    if (!TRAFFIC_CHECKABLE.has(r.type)) continue;
    if (reconsider(r.id)?.status === 'active') promoted++;
  }
  return promoted;
}
export async function vote(reportId: string, device: Device, value: 1 | -1, lat: number | null, lng: number | null) {
  if (device.banned) throw new HttpError(403, MSG.deviceBanned);
  const r = reportsRepo.get(reportId);
  if (!r) throw new HttpError(404, MSG.reportNotFound);
  if (r.deviceId === device.id) throw new HttpError(400, MSG.selfVote);
  if (r.status === 'rejected' || r.status === 'expired') throw new HttpError(409, MSG.reportInactive);

  const distKm = lat === null || lng === null ? null : haversine(lat, lng, r.lat, r.lng) / 1000;
  votesRepo.upsert(r.id, device.id, value, voteWeight(device.trust, distKm));
  const t = votesRepo.tally(r.id);
  r.upvotes = t.up;
  r.downvotes = t.down;
  r.score = Math.round(t.score * 100) / 100;

  const meta = REPORT_TYPES[r.type];
  if (r.status === 'active') {
    if (r.score <= COMMUNITY_EXPIRE_SCORE && r.verifiedBy !== 'mod') {
      r.status = 'expired';
      if (Date.now() - r.createdAt < 30 * 60_000) devicesRepo.adjustTrust(r.deviceId, -0.05, 'bad');
      reportsRepo.save(r);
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
    reportsRepo.save(r);
    bus.emit('report:upsert', r);
    return r;
  }

  reportsRepo.save(r);
  // New confirmation = new evidence: re-check immediately so a now-corroborated alert goes live in real time.
  const after = r.status === 'needs_review' ? reconsider(r.id) : r;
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

export function modDecision(reportId: string, modName: string, decision: 'approve' | 'reject', note?: string, patch?: ModPatch) {
  const r = reportsRepo.get(reportId);
  if (!r) throw new HttpError(404, MSG.reportNotFound);
  const wasActive = r.status === 'active';
  if (patch) {
    if (patch.type && REPORT_TYPES[patch.type]) r.type = patch.type;
    if (patch.title !== undefined) r.title = patch.title.slice(0, 120);
    if (patch.description !== undefined) r.description = patch.description.slice(0, 2000);
    if (patch.severity) r.severity = patch.severity;
    if (patch.lat !== undefined && patch.lng !== undefined) {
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
    if (!wasActive) devicesRepo.adjustTrust(r.deviceId, 0.05, 'ok');
    photoHashRepo.setVerdict(r.photoHashes, 'ok');
  } else {
    r.status = 'rejected';
    if (!wasActive || r.verifiedBy !== 'mod') devicesRepo.adjustTrust(r.deviceId, -0.1, 'bad');
    photoHashRepo.setVerdict(r.photoHashes, 'rejected');
  }
  // Voters who agreed with the final outcome earn a little trust; those who disagreed lose a little.
  for (const v of votesRepo.forReport(r.id)) {
    const agreed = (v.value > 0) === (decision === 'approve');
    devicesRepo.adjustTrust(v.deviceId, agreed ? 0.01 : -0.01);
  }
  reportsRepo.save(r);
  recordFeedback(r, decision, note ?? null);
  auditRepo.log(modName, `report.${decision}`, r.id, { note, patch, aiDecision: r.ai?.decision ?? null });
  bus.emit(r.status === 'active' ? 'report:upsert' : 'report:remove', r);
  bus.emit('queue:changed');
  return r;
}

export function expireDue() {
  const due = reportsRepo.expireDue(Date.now());
  for (const r of due) bus.emit('report:remove', r);
  return due.length;
}
