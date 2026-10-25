export type LatLng = { lat: number; lng: number };

export const REPORT_TYPES = {
  construction: {
    label: 'Công trình đang thi công',
    labelEn: 'Construction',
    radiusM: 120,
    multiplier: 4,
    ttlHours: 24 * 30,
    needsPhoto: true,
    modOnly: false,
    maxReporterDistanceKm: 3,
  },
  metro_works: {
    label: 'Rào chắn thi công metro',
    labelEn: 'Metro works barrier',
    radiusM: 150,
    multiplier: 6,
    ttlHours: 24 * 90,
    needsPhoto: true,
    modOnly: false,
    maxReporterDistanceKm: 3,
  },
  closure: {
    label: 'Đường bị chặn / cấm',
    labelEn: 'Road closed',
    radiusM: 60,
    multiplier: 1000,
    ttlHours: 24 * 7,
    needsPhoto: true,
    modOnly: false,
    maxReporterDistanceKm: 3,
  },
  accident: {
    label: 'Tai nạn',
    labelEn: 'Accident',
    radiusM: 80,
    multiplier: 3,
    ttlHours: 2,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  jam: {
    label: 'Kẹt xe',
    labelEn: 'Traffic jam',
    radiusM: 150,
    multiplier: 2.2,
    ttlHours: 1,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  flood: {
    label: 'Ngập nước',
    labelEn: 'Flooding',
    radiusM: 120,
    multiplier: 5,
    ttlHours: 6,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  hazard: {
    label: 'Nguy hiểm trên đường',
    labelEn: 'Road hazard',
    radiusM: 50,
    multiplier: 1.3,
    ttlHours: 6,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  police: {
    label: 'CSGT',
    labelEn: 'Police',
    radiusM: 0,
    multiplier: 1,
    ttlHours: 2,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  // Fixed enforcement cameras ("phạt nguội"): they stay for a year and feed the camera layer / route warnings.
  speed_camera: {
    label: 'Camera phạt nguội',
    labelEn: 'Enforcement camera',
    radiusM: 0,
    multiplier: 1,
    ttlHours: 24 * 365,
    needsPhoto: false,
    modOnly: false,
    maxReporterDistanceKm: 2,
  },
  map_edit: {
    label: 'Sửa bản đồ (đường mới, đổi chiều, đổi tên...)',
    labelEn: 'Map edit (new road, direction, name...)',
    radiusM: 0,
    multiplier: 1,
    ttlHours: 0,
    needsPhoto: true,
    modOnly: true,
    maxReporterDistanceKm: 1000,
  },
} as const;

export type ReportType = keyof typeof REPORT_TYPES;
export const REPORT_TYPE_KEYS = Object.keys(REPORT_TYPES) as ReportType[];

export type ReportStatus = 'pending' | 'active' | 'needs_review' | 'rejected' | 'expired';
export type VerifiedBy = 'ai' | 'mod' | 'community' | null;

export interface AiVerdict {
  decision: 'approve' | 'reject' | 'uncertain';
  confidence: number;
  detected_type: string;
  matches_reported_type: boolean;
  photo_shows_road_scene: boolean;
  suspicious_signals: string[];
  reasons: string[];
  /** English version of reasons (same order); missing on reviews made before it existed */
  reasons_en?: string[];
  suggested_title: string;
  suggested_title_en?: string;
  suggested_severity: 'low' | 'medium' | 'high';
  model?: string;
  error?: string;
  /** Second, adversarial AI pass (only run for auto-approve candidates). */
  verifier?: { agree: boolean; confidence: number; concerns: string[]; concerns_en?: string[] } | null;
}

export interface Report {
  id: string;
  deviceId: string;
  type: ReportType;
  lat: number;
  lng: number;
  /** Optional polyline (e.g. a closed street segment or a proposed new road) */
  line: [number, number][] | null;
  title: string;
  description: string;
  /**
   * The title / description in each language (from the AI review or the source feed); apps show the one matching
   * the reader's language and fall back to title / description as written.
   */
  i18n?: { vi?: { title?: string; description?: string }; en?: { title?: string; description?: string } };
  photos: string[];
  photoHashes: string[];
  severity: 'low' | 'medium' | 'high';
  status: ReportStatus;
  verifiedBy: VerifiedBy;
  ai: AiVerdict | null;
  flags: string[];
  upvotes: number;
  downvotes: number;
  score: number;
  reporterLat: number | null;
  reporterLng: number | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: number | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  source: 'user' | 'seed' | 'auto' | 'official';
}

export type PublicReport = Omit<Report, 'deviceId' | 'photoHashes' | 'reporterLat' | 'reporterLng'>;

export function toPublic(r: Report): PublicReport {
  const { deviceId: _d, photoHashes: _h, reporterLat: _a, reporterLng: _b, ...rest } = r;
  return rest;
}

export type RouteProfile = 'car' | 'motorbike' | 'bicycle' | 'foot';
