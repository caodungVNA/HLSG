import { currentLang } from './i18n';

export type ReportType = 'construction' | 'metro_works' | 'closure' | 'accident' | 'jam' | 'flood' | 'hazard' | 'police' | 'map_edit';
export type ReportStatus = 'pending' | 'active' | 'needs_review' | 'rejected' | 'expired';
export type Profile = 'motorbike' | 'car' | 'bicycle' | 'foot';
export type LatLng = { lat: number; lng: number };

export interface AiVerdict {
  decision: 'approve' | 'reject' | 'uncertain';
  confidence: number;
  detected_type: string;
  matches_reported_type: boolean;
  photo_shows_road_scene: boolean;
  suspicious_signals: string[];
  reasons: string[];
  suggested_title: string;
  suggested_severity: 'low' | 'medium' | 'high';
  model?: string;
  error?: string;
  verifier?: { agree: boolean; confidence: number; concerns: string[] } | null;
}

export interface Report {
  id: string;
  type: ReportType;
  lat: number;
  lng: number;
  line: [number, number][] | null;
  title: string;
  description: string;
  photos: string[];
  severity: 'low' | 'medium' | 'high';
  status: ReportStatus;
  verifiedBy: 'ai' | 'mod' | 'community' | null;
  ai: AiVerdict | null;
  flags: string[];
  upvotes: number;
  downvotes: number;
  score: number;
  createdAt: number;
  updatedAt: number;
  expiresAt: number | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  source: string;
}

export interface ModReport extends Report {
  reporter: { id: string; trust: number; ok: number; bad: number; banned: boolean } | null;
  reporterLat: number | null;
  reporterLng: number | null;
  deviceId: string;
}

export interface TileProvider {
  id: string;
  name: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string[];
  tileSize?: number;
  zoomOffset?: number;
  dark?: boolean;
}

export interface ReportTypeMeta {
  label: string;
  labelEn: string;
  radiusM: number;
  ttlHours: number;
  needsPhoto: boolean;
  modOnly: boolean;
}

export interface AppConfig {
  providers: TileProvider[];
  reportTypes: Record<ReportType, ReportTypeMeta>;
  aiReview: boolean;
  maxPhotos: number;
  defaultCenter: { lat: number; lng: number; zoom: number };
  /** Service area (Ho Chi Minh City after the 2025 merger). */
  region?: { name: string; nameEn: string; bbox: { s: number; n: number; w: number; e: number }; outline: [number, number][][] };
}

export interface RouteStep {
  instruction: string;
  maneuver: string;
  name: string;
  distance: number;
  duration: number;
  lat: number;
  lng: number;
}

export interface PlannedRoute {
  id: string;
  distance: number;
  duration: number;
  durationFreeFlow: number;
  geometry: [number, number][];
  steps: RouteStep[];
  hazardReportIds: string[];
  crowd: { othersOnRoute: number; loadIndex: number; peakUsers: number };
  passesClosure: boolean;
  label: string;
}

export interface PlanResult {
  routes: PlannedRoute[];
  recommendedIndex: number;
  shares: number[];
  computeMs: number;
  hazards: Report[];
}

export interface Place {
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: string;
}

export interface TypeQuality {
  type: ReportType;
  samples: number;
  aiApprovals: number;
  approvePrecision: number | null;
  aiRejections: number;
  rejectPrecision: number | null;
  deferred: number;
  approveThreshold: number;
  rejectThreshold: number;
  autoApprove: boolean;
  autoReject: boolean;
}

export interface Feedback {
  id: string;
  kind: string;
  message: string;
  contact: string | null;
  lat: number | null;
  lng: number | null;
  status: 'open' | 'in_progress' | 'resolved' | 'dismissed';
  response: string | null;
  handledBy: string | null;
  createdAt: number;
}

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function deviceId(): string {
  const KEY = 'trt.device';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Private mode: fall back to a per-session id kept in memory.
    const w = window as unknown as { __trtDevice?: string };
    return (w.__trtDevice ??= crypto.randomUUID().replace(/-/g, ''));
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { modToken?: string } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Device-Id', deviceId());
  headers.set('X-Platform', 'web');
  headers.set('X-Lang', currentLang());
  if (init.modToken) headers.set('Authorization', `Bearer ${init.modToken}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(API_BASE + path, { ...init, headers });
  } catch {
    throw new ApiError(0, currentLang() === 'en' ? 'Network error – check your connection.' : 'Mất kết nối mạng – kiểm tra lại đường truyền.');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText, data.code);
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  config: () => request<AppConfig>('/api/config'),
  reports: (bbox: string, status: 'active' | 'community' = 'active') =>
    request<{ reports: Report[] }>(`/api/reports?bbox=${bbox}&status=${status}`),
  route: (from: LatLng, to: LatLng, profile: Profile, signal?: AbortSignal) =>
    request<PlanResult>('/api/route', { method: 'POST', body: json({ from, to, profile, alternatives: 3 }), signal }),
  geocode: (q: string, near?: LatLng, signal?: AbortSignal) =>
    request<{ results: Place[] }>(`/api/geocode?q=${encodeURIComponent(q)}${near ? `&lat=${near.lat}&lng=${near.lng}` : ''}`, { signal }),
  reverse: (p: LatLng) => request<{ result: Place | null }>(`/api/reverse?lat=${p.lat}&lng=${p.lng}`),
  submitReport: (data: Record<string, unknown>, photos: File[]) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(data));
    photos.forEach((p) => fd.append('photos', p));
    return request<{ merged: boolean; report: Report }>('/api/reports', { method: 'POST', body: fd });
  },
  vote: (id: string, value: 1 | -1, at?: LatLng | null) =>
    request<{ report: Report }>(`/api/reports/${id}/vote`, { method: 'POST', body: json({ value, lat: at?.lat, lng: at?.lng }) }),
  feedback: (body: { kind: string; message: string; contact?: string; lat?: number; lng?: number }) =>
    request<{ feedback: Feedback }>('/api/feedback', { method: 'POST', body: json(body) }),
  me: () =>
    request<{ device: { trust: number; reportsOk: number; reportsBad: number; banned: boolean }; reports: Report[]; feedback: Feedback[] }>(
      '/api/me',
    ),

  mod: {
    whoami: (token: string) => request<{ name: string }>('/api/mod/whoami', { modToken: token }),
    stats: (token: string) => request<Record<string, number>>('/api/mod/stats', { modToken: token }),
    reports: (token: string, status: string) => request<{ reports: ModReport[] }>(`/api/mod/reports?status=${status}`, { modToken: token }),
    decide: (token: string, id: string, decision: 'approve' | 'reject', note?: string, patch?: Record<string, unknown>) =>
      request<{ report: Report }>(`/api/mod/reports/${id}/decision`, { method: 'POST', body: json({ decision, note, patch }), modToken: token }),
    reanalyze: (token: string, id: string) => request<{ report: Report }>(`/api/mod/reports/${id}/reanalyze`, { method: 'POST', modToken: token }),
    remove: (token: string, id: string) => request<{ ok: boolean }>(`/api/mod/reports/${id}`, { method: 'DELETE', modToken: token }),
    publish: (token: string, data: Record<string, unknown>, photos: File[]) => {
      const fd = new FormData();
      fd.append('data', JSON.stringify(data));
      photos.forEach((p) => fd.append('photos', p));
      return request<{ report: Report }>('/api/mod/reports', { method: 'POST', body: fd, modToken: token });
    },
    feedback: (token: string) => request<{ feedback: (Feedback & { deviceId: string })[] }>('/api/mod/feedback', { modToken: token }),
    updateFeedback: (token: string, id: string, body: { status?: string; response?: string }) =>
      request<{ ok: boolean }>(`/api/mod/feedback/${id}`, { method: 'PATCH', body: json(body), modToken: token }),
    devices: (token: string) =>
      request<{ devices: { id: string; platform: string | null; trust: number; reportsOk: number; reportsBad: number; banned: boolean; lastSeen: number }[] }>(
        '/api/mod/devices',
        { modToken: token },
      ),
    ban: (token: string, id: string, banned: boolean) =>
      request<{ ok: boolean }>(`/api/mod/devices/${id}/ban`, { method: 'POST', body: json({ banned }), modToken: token }),
    aiQuality: (token: string) =>
      request<{ minSamples: number; aiEnabled: boolean; types: TypeQuality[] }>('/api/mod/ai-quality', { modToken: token }),
    audit: (token: string) =>
      request<{ entries: { id: number; actor: string; action: string; target: string | null; data: unknown; createdAt: number }[] }>(
        '/api/mod/audit',
        { modToken: token },
      ),
  },
};
