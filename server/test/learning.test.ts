import './setup.ts';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { initStore } from '../src/store/index.ts';
import { decide } from '../src/moderation/decide.ts';
import { calibrate, calibration, formatPrecedents, precedentsFor, recordFeedback, recordOutcome, resetCalibrationCache } from '../src/moderation/learning.ts';
import type { AiVerdict, Report } from '../src/types.ts';

const verdict = (decision: AiVerdict['decision'], confidence = 0.9): AiVerdict => ({
  decision,
  confidence,
  detected_type: 'construction',
  matches_reported_type: true,
  photo_shows_road_scene: true,
  suspicious_signals: [],
  reasons: ['r'],
  suggested_title: 't',
  suggested_severity: 'medium',
});

before(() => initStore());

let seq = 0;
const report = (type: Report['type'], ai: AiVerdict): Report => ({
  id: `L${++seq}`,
  deviceId: 'd',
  type,
  lat: 10.77,
  lng: 106.7,
  line: null,
  title: `case ${seq}`,
  description: 'desc',
  photos: ['/uploads/x.jpg'],
  photoHashes: [],
  severity: 'medium',
  status: 'needs_review',
  verifiedBy: null,
  ai,
  flags: [],
  upvotes: 0,
  downvotes: 0,
  score: 0,
  reporterLat: null,
  reporterLng: null,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  expiresAt: null,
  reviewedBy: null,
  reviewNote: null,
  source: 'user',
});

test('calibrate keeps defaults with few samples and tightens / disables on low precision', () => {
  const few = calibrate({ approvals: 5, approvalsCorrect: 2, rejections: 0, rejectionsCorrect: 0 });
  assert.equal(few.autoApprove, true);
  assert.equal(few.approveThreshold, 0.9);

  const meh = calibrate({ approvals: 40, approvalsCorrect: 38, rejections: 0, rejectionsCorrect: 0 }); // 95% < 98% target
  assert.equal(meh.autoApprove, true);
  assert.ok(meh.approveThreshold > 0.9 && meh.approveThreshold <= 0.98);

  const bad = calibrate({ approvals: 40, approvalsCorrect: 28, rejections: 20, rejectionsCorrect: 10 }); // 70% / 50%
  assert.equal(bad.autoApprove, false);
  assert.equal(bad.autoReject, false);

  const great = calibrate({ approvals: 50, approvalsCorrect: 50, rejections: 30, rejectionsCorrect: 30 });
  assert.equal(great.approveThreshold, 0.85, 'proven accurate: lower bar, more auto-approvals');
  assert.equal(great.proven, true);
  assert.equal(few.proven, false);
  assert.equal(great.rejectThreshold, 0.9);
});

test('moderator decisions become precedents, AI mistakes first', async () => {
  await recordFeedback(report('flood', verdict('approve')), 'approve', null);
  await recordFeedback(report('flood', verdict('approve')), 'reject', 'photo is from 2019 news site');
  await recordFeedback(report('flood', verdict('uncertain', 0.4)), 'approve', null);
  const p = await precedentsFor('flood', 6);
  assert.equal(p[0].aiWasWrong, true);
  assert.equal(p[0].modNote, 'photo is from 2019 news site');
  const text = formatPrecedents(p);
  assert.match(text, /PAST AI MISTAKE/);
  assert.match(text, /moderator_precedents/);
});

test('learned calibration disables auto-approve for an unreliable type end-to-end', async () => {
  for (let i = 0; i < 20; i++) await recordFeedback(report('accident', verdict('approve', 0.95)), i < 12 ? 'approve' : 'reject', null); // 60%
  resetCalibrationCache();
  const cal = (await calibration()).get('accident')!;
  assert.equal(cal.samples, 20);
  assert.equal(cal.autoApprove, false);
  const d = decide({
    type: 'accident',
    ai: verdict('approve', 0.99),
    trust: 0.6,
    photoCount: 1,
    reporterDistanceKm: 0.1,
    photoReusedFromRejected: false,
    communityScore: 0,
    calibration: cal,
  });
  assert.equal(d.status, 'needs_review');
});

test('"uncertain" AI verdicts are never counted as mistakes', async () => {
  for (let i = 0; i < 20; i++) await recordFeedback(report('police', verdict('uncertain', 0.3)), 'reject', null);
  resetCalibrationCache();
  const cal = (await calibration()).get('police')!;
  assert.equal(cal.deferred, 20);
  assert.equal((await precedentsFor('police')).some((p) => p.aiWasWrong), false);
});

test('AI quality also learns from the community, never over a moderator, and only for AI-published reports', async () => {
  resetCalibrationCache();
  const before = (await calibration()).get('hazard')!;
  const confirmed = { ...report('hazard', verdict('approve', 0.95)), verifiedBy: 'ai' as const };
  const disputed = { ...report('hazard', verdict('approve', 0.95)), verifiedBy: 'ai' as const };
  const byMod = { ...report('hazard', verdict('approve', 0.95)), verifiedBy: 'ai' as const };
  const notAi = { ...report('hazard', verdict('approve', 0.95)), verifiedBy: 'community' as const };
  await recordOutcome(confirmed, 'approve', 'confirmed');
  await recordOutcome(disputed, 'reject', 'disputed');
  await recordFeedback(byMod, 'reject', 'wrong place');
  await recordOutcome(byMod, 'approve', 'lasted'); // the moderator's verdict stays
  await recordOutcome(notAi, 'approve', 'confirmed'); // not an AI decision: nothing to learn
  const after = (await calibration()).get('hazard')!;
  assert.equal(after.samples - before.samples, 3);
  assert.equal(after.aiApprovals - before.aiApprovals, 3);
  const mistakes = await precedentsFor('hazard', 10);
  assert.ok(mistakes.some((p) => p.modNote === 'wrong place' && p.aiWasWrong));
});
