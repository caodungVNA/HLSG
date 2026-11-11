import type { GroupContent } from '../team/data';
import { accountHint } from './gsi';
import { currentLang } from './i18n';

export type ReportType = 'construction' | 'metro_works' | 'closure' | 'accident' | 'jam' | 'flood' | 'hazard' | 'police' | 'speed_camera' | 'map_edit';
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
  reasons_en?: string[];
  suggested_title: string;
  suggested_title_en?: string;
  suggested_severity: 'low' | 'medium' | 'high';
  model?: string;
  error?: string;
  verifier?: { agree: boolean; confidence: number; concerns: string[]; concerns_en?: string[] } | null;
}

/** Title and description in the reader's language (translations from the AI review or the source), else as written. */
export function reportText(r: { title: string; description: string; i18n?: Report['i18n'] }, lang: 'vi' | 'en') {
  const tr = r.i18n?.[lang];
  return { title: tr?.title || r.title, description: tr?.description || r.description };
}

/** AI reasons / verifier concerns in the reader's language (Vietnamese is always there; English since 1.0.17). */
export const aiReasons = (ai: AiVerdict, lang: 'vi' | 'en') => (lang === 'en' && ai.reasons_en?.length ? ai.reasons_en : ai.reasons);
export const aiConcerns = (v: NonNullable<AiVerdict['verifier']>, lang: 'vi' | 'en') => (lang === 'en' && v.concerns_en?.length ? v.concerns_en : v.concerns);

export interface Report {
  id: string;
  type: ReportType;
  lat: number;
  lng: number;
  line: [number, number][] | null;
  title: string;
  description: string;
  /** title / description per language (AI review or source feed) */
  i18n?: { vi?: { title?: string; description?: string }; en?: { title?: string; description?: string } };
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
  /** imagery providers; `labels` are transparent street/name layers drawn on top */
  kind?: 'map' | 'satellite';
  labels?: string[];
  nameEn?: string;
  /** vector style URL (MapLibre): crisp text at any zoom / screen density */
  vectorStyle?: string;
}

/** Live traffic drawn by a third party (Google, TomTom), shown as a transparent overlay. */
export interface TrafficOverlay {
  id: string;
  name: string;
  url: string;
  attribution: string;
  maxZoom: number;
  opacity?: number;
}

/** A road segment coloured from live GPS: 0 green, 1 yellow (slower than usual for this hour), 2 red. */
export interface FlowSegment {
  k: string;
  l: 0 | 1 | 2;
  v: number;
  n: number;
  p: [number, number][];
}

export interface ReportTypeMeta {
  label: string;
  labelEn: string;
  radiusM: number;
  ttlHours: number;
  needsPhoto: boolean;
  modOnly: boolean;
}

/** A place added by a moderator for search (e.g. a campus missing from OpenStreetMap). */
export interface CustomPlace {
  id: string;
  name: string;
  alt?: string[];
  address?: string;
  lat: number;
  lng: number;
}

/** A place suggested by an app user, waiting for a moderator (approved ones become CustomPlaces). */
export interface PlaceSuggestion {
  id: string;
  deviceId: string;
  name: string;
  address: string;
  note: string;
  lat: number;
  lng: number;
  status: 'pending' | 'approved' | 'rejected';
  duplicateOf: string | null;
  createdAt: number;
  reviewedBy: string | null;
}

/** Metro construction status (press sources). */
export interface MetroProjects {
  updatedAt: string;
  projects: {
    id: string;
    name: { vi: string; en: string };
    status: 'operating' | 'construction' | 'preparing' | 'planned';
    colour: string;
    facts: { vi: string; en: string }[];
    milestones: { date: string; vi: string; en: string }[];
    sources: { title: string; url: string }[];
  }[];
  vision: { vi: string; en: string; source: { title: string; url: string } };
}

/** A contributor on the leaderboard / a public profile (never an e-mail address). */
export interface ContributorProfile {
  id: string;
  name: string;
  picture: string | null;
  points: number;
  stats: { reports: number; confirms: number; places: number };
  rank: number | null;
  joinedAt: number;
}

/** The end-of-life switch as /mod sees it. */
export interface EndOfLife {
  on: boolean;
  message: string | null;
  by: string | null;
  at: number;
}

export interface Maintenance {
  on: boolean;
  message: string | null;
  /** expected end (epoch ms) */
  until: number | null;
  /** the service has stopped, rather than pausing for an upgrade: the notice at /tam-dung */
  endOfLife?: boolean;
  at: number;
}

export interface AppConfig {
  providers: TileProvider[];
  trafficLayers?: TrafficOverlay[];
  reportTypes: Record<ReportType, ReportTypeMeta>;
  aiReview: boolean;
  maxPhotos: number;
  defaultCenter: { lat: number; lng: number; zoom: number };
  vectorStyles?: { id: string; name: string; nameEn?: string; style: string; theme: 'light' | 'dark'; attribution: string }[];
  /** Maintenance mode, switched from /mod. */
  maintenance?: Maintenance;
  /** block F12 / right-click inspect on the public site (switched in /mod) */
  devtoolsGuard?: boolean;
  /** the map layer of the city's traffic cameras is on (moderators can switch it off) */
  cityCameras?: boolean;
  /** Sign in with Google for the contribution leaderboard (null = sign-in not set up on this server). */
  googleClientId?: string | null;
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

/** Road card data: state now, usual pattern (168 hour-of-week speed ratios), worst times, measured averages. */
/** Traffic camera: speed / red-light enforcement or traffic surveillance. */
export interface Camera {
  id: string;
  lat: number;
  lng: number;
  kind: 'speed' | 'red_light' | 'traffic';
  maxspeed?: number | null;
  direction?: number | null;
  name?: string;
  source: 'osm' | 'trackerrt' | 'official';
}


export type TransitMode = 'metro' | 'rail' | 'bus';
export interface TransitLine {
  id: string;
  mode: TransitMode;
  ref: string;
  name: string;
  colour: string | null;
  /** metro lines: status of their project (see the metro progress panel) */
  status?: 'operating' | 'construction' | 'preparing' | 'planned';
  /** metro lines: id of their project in the progress panel */
  project?: string;
  from: string | null;
  to: string | null;
  segs: [number, number][][];
}
/** Posted speed limit shown as a road sign (OSM maxspeed). */
/** One of the city's traffic cameras: a point on the map; `viewer + id` is the city's own page for it. */
export interface CityCamera {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface SpeedSign {
  lat: number;
  lng: number;
  limit: number;
  road: string | null;
  way: string;
}

export interface TransitStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  mode: TransitMode;
  lines: string[];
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
  kind?: 'fastest' | 'least_traffic' | 'main_roads' | 'shortest' | 'alternative';
  /** route split into stretches: 0 green, 1 yellow, 2 red; live = measured now, otherwise usual for this hour */
  traffic?: { p: [number, number][]; l: 0 | 1 | 2; live: boolean }[];
  /** cameras on this route, with their distance from the start (m) */
  cameras?: (Camera & { at: number })[];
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

export const PERMISSIONS = [
  'reports.review',
  'reports.publish',
  'reports.delete',
  'feedback.manage',
  'devices.manage',
  'live.view',
  'ai.view',
  'audit.view',
  'site.maintenance',
  'places.manage',
  'site.group',
] as const;
export type Permission = (typeof PERMISSIONS)[number] | 'team.manage';

export interface ModUser {
  id: string;
  username: string;
  displayName: string;
  role: 'owner' | 'mod';
  permissions: Permission[];
  avatarId: string | null;
  totpEnabled: boolean;
  mustChangePassword: boolean;
  disabled: boolean;
  lockedUntil: number;
  createdAt: number;
  lastLoginAt: number | null;
}

export interface AvatarMeta {
  id: string;
  mime: string;
  size: number;
  createdAt: number;
}

export interface AvatarQuota {
  quotaUsed: number;
  quotaTotal: number;
  maxBytes: number;
  keepPerUser: number;
}

export const avatarUrl = (id: string) => `${API_BASE}/api/team/avatar/${encodeURIComponent(id)}`;

export type AuthStep = { next: 'totp' } | { next: 'enroll'; otpauth: string; secret: string } | { next: 'done'; user: ModUser };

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

/** After "Delete my data": forget the old anonymous id, the next request gets a new one. */
export function resetDeviceId() {
  try {
    localStorage.removeItem('trt.device');
  } catch {
    (window as unknown as { __trtDevice?: string }).__trtDevice = undefined;
  }
}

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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Device-Id', deviceId());
  headers.set('X-Platform', 'web');
  headers.set('X-Lang', currentLang());
  // CSRF guard: a custom header cannot be sent cross-site without a CORS preflight the server rejects.
  headers.set("X-TRT-CSRF", "1");
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(API_BASE + path, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, currentLang() === 'en' ? 'Network error – check your connection.' : 'Mất kết nối mạng – kiểm tra lại đường truyền.');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  // The public API pauses during maintenance: tell the app so it can switch to the maintenance screen.
  if (res.status === 503 && data.maintenance) window.dispatchEvent(new CustomEvent('trt:maintenance', { detail: data.maintenance }));
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText, data.code);
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  config: () => request<AppConfig>('/api/config'),
  maintenance: () => request<Maintenance>('/api/maintenance'),
  cameras: (bbox: string) => request<{ cameras: Camera[] }>(`/api/cameras?bbox=${bbox}`),
  metroProjects: () => request<MetroProjects>('/api/metro/projects'),
  leaderboard: (limit = 50) =>
    request<{ total: number; top: ContributorProfile[]; points: { reports: number; confirms: number; places: number } }>(`/api/leaderboard?limit=${limit}`),
  contributor: (id: string) => request<{ profile: ContributorProfile }>(`/api/accounts/${encodeURIComponent(id)}`),
  myAccount: () =>
    request<{ account: ContributorProfile | null }>('/api/account/me').then((r) => {
      accountHint.set(!!r.account);
      return r;
    }),
  googleSignIn: (credential: string, linkCode?: string) =>
    request<{ account: ContributorProfile }>('/api/account/google', { method: 'POST', body: json({ credential, linkCode }) }),
  linkAppDevice: (code: string) => request<{ linked: boolean; account: ContributorProfile }>('/api/account/link', { method: 'POST', body: json({ code }) }),
  renameAccount: (name: string) => request<{ account: ContributorProfile }>('/api/account/me', { method: 'PATCH', body: json({ name }) }),
  signOutAccount: () => request<{ ok: boolean }>('/api/account/logout', { method: 'POST' }).finally(() => accountHint.set(false)),
  deleteAccount: () => request<{ ok: boolean }>('/api/account/me', { method: 'DELETE' }).finally(() => accountHint.set(false)),
  suggestPlace: (body: { name: string; address?: string; note?: string; lat: number; lng: number }) =>
    request<{ suggestion: { id: string; name: string; status: string } }>('/api/places/suggest', { method: 'POST', body: json(body) }),
  eraseMyData: () => request<{ ok: boolean; reports: number; feedback: number }>('/api/device/data', { method: 'DELETE' }),
  camera: (id: string) => request<{ camera: Camera }>(`/api/cameras/${encodeURIComponent(id)}`),
  transitStops: (bbox: string) => request<{ stops: TransitStop[] }>(`/api/transit/stops?bbox=${bbox}`),
  speedSigns: (bbox: string) => request<{ signs: SpeedSign[] }>(`/api/speed-limits?bbox=${bbox}`),
  cityCameras: () => request<{ viewer: string; cameras: CityCamera[] }>('/api/city-cameras'),
  transit: (modes: TransitMode[]) => request<{ lines: TransitLine[]; stops: TransitStop[] }>(`/api/transit?modes=${modes.join(',')}`),
  reports: (bbox: string, status: 'active' | 'community' = 'active') =>
    request<{ reports: Report[] }>(`/api/reports?bbox=${bbox}&status=${status}`),
  /** `alternatives`: 3 for the options screen; a reroute on the move asks for 1, which answers faster. */
  route: (from: LatLng, to: LatLng, profile: Profile, signal?: AbortSignal, alternatives = 3) =>
    request<PlanResult>('/api/route', { method: 'POST', body: json({ from, to, profile, alternatives }), signal }),
  /** fast: the offline index only (instant); without it the server also asks online geocoders (up to ~2.5 s). */
  geocode: (q: string, near?: LatLng, signal?: AbortSignal, fast = false) =>
    request<{ results: Place[] }>(
      `/api/geocode?q=${encodeURIComponent(q)}${near ? `&lat=${near.lat}&lng=${near.lng}` : ''}${fast ? '&fast=1' : ''}`,
      { signal },
    ),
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

  auth: {
    state: () => request<{ setupRequired: boolean; stage: string | null; user: ModUser | null }>('/api/auth/state'),
    setup: (code: string, username: string, password: string) =>
      request<AuthStep>('/api/auth/setup', { method: 'POST', body: json({ code, username, password }) }),
    login: (username: string, password: string) => request<AuthStep>('/api/auth/login', { method: 'POST', body: json({ username, password }) }),
    twoFactor: (code: string) => request<{ user: ModUser }>('/api/auth/2fa', { method: 'POST', body: json({ code }) }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
    logoutAll: () => request<{ ok: boolean }>('/api/auth/logout-all', { method: 'POST' }),
    changePassword: (current: string, next: string) =>
      request<{ ok: boolean }>('/api/auth/password', { method: 'POST', body: json({ current, next }) }),
    updateProfile: (displayName: string) => request<{ user: ModUser }>('/api/auth/profile', { method: 'PATCH', body: json({ displayName }) }),
    avatars: () => request<{ avatars: AvatarMeta[]; current: string | null } & AvatarQuota>('/api/auth/avatars'),
    uploadAvatar: (image: Blob) => {
      const fd = new FormData();
      fd.append('avatar', image, image.type === 'image/webp' ? 'avatar.webp' : image.type === 'image/png' ? 'avatar.png' : 'avatar.jpg');
      return request<{ avatarId: string } & AvatarQuota>('/api/auth/avatar', { method: 'POST', body: fd });
    },
    useAvatar: (id: string | null) => request<{ avatarId: string | null }>('/api/auth/avatar', { method: 'PUT', body: json({ id }) }),
    deleteAvatar: (id: string) => request<{ ok: boolean } & AvatarQuota>(`/api/auth/avatars/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  team: {
    members: () => request<{ members: ModUser[]; maxModerators: number; permissions: Permission[] }>('/api/team/members'),
    storage: () =>
      request<{ total: number; byUser: Record<string, number>; quota: number; maxBytes: number; keepPerUser: number }>('/api/team/storage'),
    create: (body: { username: string; displayName?: string; password: string; permissions: Permission[] }) =>
      request<{ member: ModUser }>('/api/team/members', { method: 'POST', body: json(body) }),
    update: (
      id: string,
      body: { disabled?: boolean; permissions?: Permission[]; resetTotp?: boolean; unlock?: boolean; password?: string; displayName?: string },
    ) => request<{ member: ModUser }>(`/api/team/members/${encodeURIComponent(id)}`, { method: 'PATCH', body: json(body) }),
    revokeSessions: (id: string) => request<{ ok: boolean }>(`/api/team/members/${encodeURIComponent(id)}/revoke-sessions`, { method: 'POST' }),
    clearAvatars: (id: string) => request<{ ok: boolean }>(`/api/team/members/${encodeURIComponent(id)}/avatars`, { method: 'DELETE' }),
  },

  mod: {
    whoami: () => request<{ name: string; username: string; role: 'owner' | 'mod'; permissions: Permission[] }>('/api/mod/whoami'),
    maintenance: () => request<Maintenance & { by: string | null }>('/api/mod/maintenance'),
    site: () => request<{ devtoolsGuard: boolean; cityCameras: boolean }>('/api/mod/site'),
    group: () => request<{ content: GroupContent | null; updatedAt: number; updatedBy: string | null }>('/api/mod/group'),
    setGroup: (body: GroupContent) => request<{ content: GroupContent; updatedAt: number; updatedBy: string | null }>('/api/mod/group', { method: 'PUT', body: json(body) }),
    /** the /info page as one HTML file, with the saved content baked in */
    exportInfo: async (): Promise<Blob> => {
      const res = await fetch(API_BASE + '/api/mod/group/export', {
        credentials: 'same-origin',
        headers: { 'X-TRT-CSRF': '1', 'X-Device-Id': deviceId(), 'X-Platform': 'web', 'X-Lang': currentLang() },
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new ApiError(res.status, j.error ?? res.statusText);
      }
      return res.blob();
    },
    groupPhoto: (file: Blob) => {
      const fd = new FormData();
      fd.append('photo', file, 'photo.jpg');
      return request<{ url: string }>('/api/mod/group/photo', { method: 'POST', body: fd });
    },
    setSite: (body: { devtoolsGuard?: boolean; cityCameras?: boolean }) =>
      request<{ devtoolsGuard: boolean; cityCameras: boolean }>('/api/mod/site', { method: 'PUT', body: json(body) }),
    places: () => request<{ places: CustomPlace[] }>('/api/mod/places'),
    cameras: () => request<{ cameras: Camera[] }>('/api/mod/cameras'),
    addCameras: (list: Omit<Camera, 'id' | 'source'>[]) =>
      request<{ added: number; skipped: number }>('/api/mod/cameras', { method: 'POST', body: json(list) }),
    removeCamera: (id: string) => request<{ ok: boolean }>(`/api/mod/cameras/${id}`, { method: 'DELETE' }),
    addPlace: (body: Omit<CustomPlace, 'id'>) => request<{ place: CustomPlace }>('/api/mod/places', { method: 'POST', body: json(body) }),
    placeSuggestions: (status = 'pending') => request<{ suggestions: PlaceSuggestion[] }>(`/api/mod/place-suggestions?status=${status}`),
    decidePlace: (id: string, decision: 'approve' | 'reject', patch?: { name?: string; address?: string; alt?: string[]; lat?: number; lng?: number }) =>
      request<{ suggestion: PlaceSuggestion; place: CustomPlace | null }>(`/api/mod/place-suggestions/${id}/decision`, {
        method: 'POST',
        body: json({ decision, patch }),
      }),
    removePlace: (id: string) => request<{ ok: boolean }>(`/api/mod/places/${id}`, { method: 'DELETE' }),
    setMaintenance: (body: { on: boolean; message?: string | null; until?: number | null }) =>
      request<Maintenance & { by: string | null }>('/api/mod/maintenance', { method: 'PUT', body: json(body) }),
    endOfLife: () => request<EndOfLife>('/api/mod/end-of-life'),
    setEndOfLife: (body: { on: boolean; message?: string | null }) => request<EndOfLife>('/api/mod/end-of-life', { method: 'PUT', body: json(body) }),
    stats: () => request<Record<string, number>>('/api/mod/stats'),
    reports: (status: string, q = '') => request<{ reports: ModReport[] }>(`/api/mod/reports?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    decide: (id: string, decision: 'approve' | 'reject', note?: string, patch?: Record<string, unknown>) =>
      request<{ report: Report }>(`/api/mod/reports/${id}/decision?d=${decision}`, { method: 'POST', body: json({ decision, note, patch }) }),
    reanalyze: (id: string) => request<{ report: Report }>(`/api/mod/reports/${id}/reanalyze`, { method: 'POST' }),
    remove: (id: string) => request<{ ok: boolean }>(`/api/mod/reports/${id}`, { method: 'DELETE' }),
    publish: (data: Record<string, unknown>, photos: File[]) => {
      const fd = new FormData();
      fd.append('data', JSON.stringify(data));
      photos.forEach((p) => fd.append('photos', p));
      return request<{ report: Report }>('/api/mod/reports', { method: 'POST', body: fd });
    },
    feedback: () => request<{ feedback: (Feedback & { deviceId: string })[] }>('/api/mod/feedback'),
    updateFeedback: (id: string, body: { status?: string; response?: string }) =>
      request<{ ok: boolean }>(`/api/mod/feedback/${id}`, { method: 'PATCH', body: json(body) }),
    devices: () =>
      request<{ devices: { id: string; platform: string | null; trust: number; reportsOk: number; reportsBad: number; banned: boolean; lastSeen: number }[] }>(
        '/api/mod/devices',
      ),
    ban: (id: string, banned: boolean) =>
      request<{ ok: boolean }>(`/api/mod/devices/${id}/ban`, { method: 'POST', body: json({ banned }) }),
    aiQuality: () =>
      request<{
        minSamples: number;
        aiEnabled: boolean;
        types: TypeQuality[];
        status?: {
          model: string;
          lastOk: number;
          lastError: string;
          lastErrorAt: number;
          ok: number;
          failed: number;
          fallbacks: number;
          retryQueue: number;
          lastMs?: number;
          avgMs?: number;
        };
      }>('/api/mod/ai-quality'),
    audit: () =>
      request<{ entries: { id: string; actor: string; action: string; target: string | null; data: unknown; createdAt: number }[] }>(
        '/api/mod/audit',
      ),
  },
};
