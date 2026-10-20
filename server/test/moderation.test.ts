import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide, voteWeight } from '../src/moderation/decide.ts';
import { sniffImage, stripJpegMetadata } from '../src/moderation/photos.ts';
import type { AiVerdict } from '../src/types.ts';

const ai = (over: Partial<AiVerdict> = {}): AiVerdict => ({
  decision: 'approve',
  confidence: 0.95,
  detected_type: 'construction',
  matches_reported_type: true,
  photo_shows_road_scene: true,
  suspicious_signals: [],
  reasons: [],
  suggested_title: 'Thi công',
  suggested_severity: 'medium',
  ...over,
});

const base = {
  type: 'construction' as const,
  trust: 0.5,
  photoCount: 1,
  reporterDistanceKm: 0.2,
  photoReusedFromRejected: false,
  communityScore: 0,
};

const agree = { agree: true, confidence: 0.92, concerns: [] };

test('photo report: first pass alone never publishes – it asks for the adversarial verifier', () => {
  const d = decide({ ...base, ai: ai() });
  assert.equal(d.status, 'needs_review');
  assert.equal(d.reason, 'run_verifier');
});

test('photo report: both AI passes agree -> published automatically', () => {
  const d = decide({ ...base, ai: ai(), verifier: agree });
  assert.equal(d.status, 'active');
  assert.equal(d.reason, 'ai_verified');
});

test('photo report: verifier disagrees, has concerns, or failed -> moderator', () => {
  assert.equal(decide({ ...base, ai: ai(), verifier: { agree: false, confidence: 0.9, concerns: ['ảnh chụp màn hình'] } }).status, 'needs_review');
  assert.equal(decide({ ...base, ai: ai(), verifier: { agree: true, confidence: 0.9, concerns: ['hơi mờ'] } }).status, 'needs_review');
  assert.equal(decide({ ...base, ai: ai(), verifier: { agree: true, confidence: 0.6, concerns: [] } }).status, 'needs_review');
  assert.equal(decide({ ...base, ai: ai(), verifier: null }).status, 'needs_review');
});

test('AI unavailable never auto-publishes photo-required reports', () => {
  assert.equal(decide({ ...base, ai: null }).status, 'needs_review');
});

test('missing photo for construction goes to a moderator even with AI approval', () => {
  const d = decide({ ...base, photoCount: 0, ai: ai(), verifier: agree });
  assert.equal(d.status, 'needs_review');
  assert.ok(d.flags.includes('missing_photo'));
});

test('reporter far away blocks auto approval', () => {
  const d = decide({ ...base, reporterDistanceKm: 40, ai: ai(), verifier: agree });
  assert.equal(d.status, 'needs_review');
  assert.ok(d.flags.includes('reporter_far_from_location'));
});

test('suspicious signals block auto approval', () => {
  assert.equal(decide({ ...base, ai: ai({ suspicious_signals: ['screenshot'] }), verifier: agree }).status, 'needs_review');
});

test('confidence just under the threshold goes to a moderator', () => {
  assert.equal(decide({ ...base, ai: ai({ confidence: 0.88 }), verifier: agree }).status, 'needs_review');
});

test('confident AI rejection rejects, unless reporter is highly trusted', () => {
  assert.equal(decide({ ...base, ai: ai({ decision: 'reject', confidence: 0.95 }) }).status, 'rejected');
  assert.equal(decide({ ...base, trust: 0.9, ai: ai({ decision: 'reject', confidence: 0.95 }) }).status, 'needs_review');
});

test('map edits always require a moderator', () => {
  assert.equal(decide({ ...base, type: 'map_edit', ai: ai(), verifier: agree }).status, 'needs_review');
});

test('reused rejected photo is rejected', () => {
  assert.equal(decide({ ...base, photoReusedFromRejected: true, ai: ai() }).status, 'rejected');
});

test('community score can publish but not against an AI rejection', () => {
  assert.equal(decide({ ...base, ai: null, communityScore: 3.2 }).status, 'active');
  assert.equal(decide({ ...base, ai: ai({ decision: 'reject', confidence: 0.6 }), communityScore: 5 }).status, 'needs_review');
});

const jam = { ...base, type: 'jam' as const, photoCount: 0, trust: 0.5, ai: null };

test('text-only alert is never published on the reporter word alone, even if AI "approves"', () => {
  assert.equal(decide({ ...jam, trust: 0.95 }).status, 'needs_review');
  assert.equal(decide({ ...jam, ai: ai({ detected_type: 'jam', confidence: 0.99 }) }).status, 'needs_review');
});

test('text-only jam goes live when live GPS speeds confirm it', () => {
  const d = decide({ ...jam, corroboration: { independentReports: 0, slowTraffic: true } });
  assert.equal(d.status, 'active');
  assert.equal(d.reason, 'corroborated');
});

test('text-only jam goes live when another nearby device confirms it', () => {
  assert.equal(decide({ ...jam, corroboration: { independentReports: 1, slowTraffic: null } }).status, 'active');
});

test('live traffic that is flowing normally contradicts a jam report', () => {
  const d = decide({ ...jam, corroboration: { independentReports: 2, slowTraffic: false } });
  assert.equal(d.status, 'needs_review');
  assert.ok(d.flags.includes('live_traffic_contradicts'));
  assert.equal(decide({ ...jam, communityScore: 5, corroboration: { independentReports: 2, slowTraffic: false } }).status, 'needs_review');
});

test('corroboration does not override missing reporter GPS or an AI rejection', () => {
  const c = { independentReports: 3, slowTraffic: true };
  assert.equal(decide({ ...jam, reporterDistanceKm: null, corroboration: c }).status, 'needs_review');
  assert.equal(decide({ ...jam, ai: ai({ decision: 'reject', confidence: 0.7 }), corroboration: c }).status, 'needs_review');
});
test('vote weight favours trusted, nearby voters', () => {
  assert.ok(voteWeight(0.8, 0.3) > voteWeight(0.8, 10));
  assert.ok(voteWeight(0.9, 0.3) > voteWeight(0.2, 0.3));
});

test('jpeg EXIF (APP1) is stripped, image data preserved', () => {
  const soi = Buffer.from([0xff, 0xd8]);
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46]);
  const exifPayload = Buffer.from('Exif\0\0GPSDATA');
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, exifPayload.length + 2]), exifPayload]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0x33, 0xff, 0xd9]);
  const jpg = Buffer.concat([soi, app0, app1, sos]);
  assert.equal(sniffImage(Buffer.concat([jpg, Buffer.alloc(8)])), 'image/jpeg');
  const out = stripJpegMetadata(jpg);
  assert.equal(out.includes(Buffer.from('GPSDATA')), false);
  assert.ok(out.includes(app0));
  assert.ok(out.subarray(-9).equals(sos));
});

test('a proven AI may publish a verified photo without the reporter GPS fix; an unproven one may not', () => {
  const verifier = { agree: true, confidence: 0.95, concerns: [] };
  const noGps = { ...base, reporterDistanceKm: null, verifier };
  assert.equal(decide({ ...noGps, ai: ai({ confidence: 0.87 }), calibration: { approveThreshold: 0.85, rejectThreshold: 0.9, autoApprove: true, autoReject: true, proven: true } }).status, 'active');
  assert.equal(decide({ ...noGps, ai: ai({ confidence: 0.95 }) }).status, 'needs_review');
});
