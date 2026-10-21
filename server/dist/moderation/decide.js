import { REPORT_TYPES } from '../types.js';
export const AUTO_APPROVE_CONFIDENCE = 0.9;
export const AUTO_REJECT_CONFIDENCE = 0.9;
export const VERIFIER_MIN_CONFIDENCE = 0.8;
export const COMMUNITY_APPROVE_SCORE = 3;
export const COMMUNITY_EXPIRE_SCORE = -2;
/** Types whose truth can be checked against live GPS speeds (people really are stopped/slow there). */
export const TRAFFIC_CHECKABLE = new Set(['jam', 'accident', 'closure', 'flood']);
/**
 * Fuse AI verdicts, live data, reputation and community votes into a status.
 * Principle: publish automatically only with *independent evidence* – a photo confirmed by two AI passes,
 * or other people / live GPS data confirming the same thing. A reporter's word alone (text, no photo) is
 * never enough, however confident the AI sounds. Everything else goes to a moderator.
 */
export function decide(input) {
    const meta = REPORT_TYPES[input.type];
    const flags = [];
    const ai = input.ai;
    const cal = input.calibration ?? {
        approveThreshold: AUTO_APPROVE_CONFIDENCE,
        rejectThreshold: AUTO_REJECT_CONFIDENCE,
        autoApprove: true,
        autoReject: true,
    };
    const corr = input.corroboration ?? { independentReports: 0, slowTraffic: null };
    if (input.photoReusedFromRejected)
        flags.push('photo_reused_from_rejected');
    if (meta.needsPhoto && input.photoCount === 0)
        flags.push('missing_photo');
    if (input.reporterDistanceKm === null)
        flags.push('no_reporter_gps');
    else if (input.reporterDistanceKm > meta.maxReporterDistanceKm)
        flags.push('reporter_far_from_location');
    if (input.trust < 0.2)
        flags.push('low_trust_device');
    if (ai?.error)
        flags.push('ai_error');
    if (ai && ai.suspicious_signals.length)
        flags.push('ai_suspicious');
    if (corr.slowTraffic === false && TRAFFIC_CHECKABLE.has(input.type))
        flags.push('live_traffic_contradicts');
    if (input.verifier && !input.verifier.agree)
        flags.push('ai_verifier_disagreed');
    const human = (reason = 'needs_human') => ({ status: 'needs_review', verifiedBy: null, flags, reason });
    // --- clear-cut rejections ---
    if (input.photoReusedFromRejected && input.trust < 0.7)
        return { status: 'rejected', verifiedBy: 'ai', flags, reason: 'reused_photo' };
    if (cal.autoReject && ai && ai.decision === 'reject' && ai.confidence >= cal.rejectThreshold && input.trust < 0.75) {
        return { status: 'rejected', verifiedBy: 'ai', flags, reason: 'ai_rejected' };
    }
    // Permanent map edits are never auto-published; the AI only pre-screens them for moderators.
    if (meta.modOnly)
        return human('map_edit');
    const aiAgainst = !!ai && ai.decision === 'reject';
    // --- path 1: photo evidence verified by two independent AI passes ---
    const photoCandidate = input.photoCount > 0 &&
        cal.autoApprove &&
        !!ai &&
        ai.decision === 'approve' &&
        ai.confidence >= cal.approveThreshold &&
        ai.matches_reported_type &&
        ai.photo_shows_road_scene &&
        // Any warning sends it to a human – except a missing reporter GPS fix (web, indoor, denied permission) once the AI
        // has proven itself on this report type: the photo, checked twice, is the evidence then.
        flags.every((f) => cal.proven && f === 'no_reporter_gps') &&
        input.trust >= 0.3;
    if (photoCandidate) {
        if (input.verifier === undefined)
            return human('run_verifier');
        if (input.verifier && input.verifier.agree && input.verifier.confidence >= VERIFIER_MIN_CONFIDENCE && input.verifier.concerns.length === 0) {
            return { status: 'active', verifiedBy: 'ai', flags, reason: 'ai_verified' };
        }
    }
    // --- path 2: independent corroboration (other devices and/or live GPS speeds) for photo-less alerts ---
    const reporterOnSite = input.reporterDistanceKm !== null && input.reporterDistanceKm <= meta.maxReporterDistanceKm;
    const trafficConfirms = corr.slowTraffic === true && TRAFFIC_CHECKABLE.has(input.type);
    const corroborated = corr.independentReports >= 1 || trafficConfirms;
    if (!meta.needsPhoto &&
        corroborated &&
        reporterOnSite &&
        input.trust >= 0.3 &&
        !aiAgainst &&
        !flags.includes('live_traffic_contradicts') &&
        !flags.includes('low_trust_device')) {
        return { status: 'active', verifiedBy: 'community', flags, reason: 'corroborated' };
    }
    // --- path 3: weighted community votes (nearby, trusted voters count most) ---
    if (input.communityScore >= COMMUNITY_APPROVE_SCORE && !aiAgainst && !flags.includes('live_traffic_contradicts')) {
        return { status: 'active', verifiedBy: 'community', flags, reason: 'community' };
    }
    return human();
}
/** Weight of a community vote: trusted voters near the spot count most. */
export function voteWeight(voterTrust, distanceKm) {
    const proximity = distanceKm === null ? 0.3 : distanceKm <= 1 ? 1 : distanceKm <= 5 ? 0.5 : 0.15;
    return Math.round(Math.max(0.05, voterTrust * 2 * proximity) * 100) / 100;
}
//# sourceMappingURL=decide.js.map