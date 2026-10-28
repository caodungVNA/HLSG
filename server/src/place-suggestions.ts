import crypto from 'node:crypto';
import { bus } from './events.js';
import { haversine } from './geo.js';
import { addCustomPlace, searchPlaces, type CustomPlace } from './search.js';
import { store } from './store/index.js';
import { credit } from './accounts.js';

/**
 * Places and addresses suggested by app users (a new shop, an apartment block, a lane the map does not name).
 * They wait for a moderator; an approved one joins the moderator-added places and is found by search at once.
 */
export interface PlaceSuggestion {
  id: string;
  deviceId: string;
  name: string;
  address: string;
  note: string;
  lat: number;
  lng: number;
  status: 'pending' | 'approved' | 'rejected';
  /** A place of (almost) the same name already known within 150 m: likely a duplicate. */
  duplicateOf: string | null;
  createdAt: number;
  reviewedBy: string | null;
  reviewedAt: number | null;
}

const KEY = 'placeSuggestions';
const MAX_KEPT = 1000;
const PER_DEVICE_PER_DAY = 10;

export async function readSuggestions(): Promise<PlaceSuggestion[]> {
  const v = await store.settings.get(KEY);
  return Array.isArray(v) ? (v as PlaceSuggestion[]) : [];
}
let pending: number | null = null;
const write = (list: PlaceSuggestion[]) => {
  // pending ones are always kept; decided ones only as long as there is room (newest first)
  pending = list.filter((s) => s.status === 'pending').length;
  return store.settings.set(KEY, [...list.filter((s) => s.status === 'pending'), ...list.filter((s) => s.status !== 'pending')].slice(0, MAX_KEPT));
};

/** Waiting suggestions, for the moderator badge (read from the database once, then kept up to date in memory). */
export async function pendingSuggestions(): Promise<number> {
  pending ??= (await readSuggestions()).filter((s) => s.status === 'pending').length;
  return pending;
}

export async function readCustomPlaces(): Promise<CustomPlace[]> {
  const v = await store.settings.get('customPlaces');
  return Array.isArray(v) ? (v as CustomPlace[]) : [];
}

const same = (a: string, b: string) => a.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim() === b.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();

function duplicateOf(name: string, lat: number, lng: number): string | null {
  const hit = searchPlaces(name, { lat, lng }, 3).find((p) => haversine(p.lat, p.lng, lat, lng) < 150 && same(p.name, name));
  return hit ? hit.name : null;
}

export class SuggestionError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export async function suggestPlace(deviceId: string, input: { name: string; address?: string; note?: string; lat: number; lng: number }) {
  const list = await readSuggestions();
  const since = Date.now() - 24 * 3_600_000;
  if (list.filter((s) => s.deviceId === deviceId && s.createdAt > since).length >= PER_DEVICE_PER_DAY) throw new SuggestionError(429, 'TOO_MANY');
  if (list.some((s) => s.status === 'pending' && same(s.name, input.name) && haversine(s.lat, s.lng, input.lat, input.lng) < 150))
    throw new SuggestionError(409, 'ALREADY_SUGGESTED');
  const s: PlaceSuggestion = {
    id: crypto.randomUUID(),
    deviceId,
    name: input.name,
    address: input.address ?? '',
    note: input.note ?? '',
    lat: input.lat,
    lng: input.lng,
    status: 'pending',
    duplicateOf: duplicateOf(input.name, input.lat, input.lng),
    createdAt: Date.now(),
    reviewedBy: null,
    reviewedAt: null,
  };
  await write([s, ...list]);
  bus.emit('queue:changed');
  return s;
}

export async function decideSuggestion(
  id: string,
  by: string,
  decision: 'approve' | 'reject',
  patch?: { name?: string; address?: string; alt?: string[]; lat?: number; lng?: number },
) {
  const list = await readSuggestions();
  const s = list.find((x) => x.id === id);
  if (!s) throw new SuggestionError(404, 'NOT_FOUND');
  if (s.status !== 'pending') throw new SuggestionError(409, 'ALREADY_DECIDED');
  Object.assign(s, {
    name: patch?.name ?? s.name,
    address: patch?.address ?? s.address,
    lat: patch?.lat ?? s.lat,
    lng: patch?.lng ?? s.lng,
    status: decision === 'approve' ? 'approved' : 'rejected',
    reviewedBy: by,
    reviewedAt: Date.now(),
  });
  let place: CustomPlace | null = null;
  if (decision === 'approve') {
    place = { id: crypto.randomUUID(), name: s.name, alt: patch?.alt?.filter(Boolean), address: s.address || undefined, lat: s.lat, lng: s.lng };
    const places = await readCustomPlaces();
    if (places.length >= 5000) throw new SuggestionError(409, 'TOO_MANY_PLACES');
    await store.settings.set('customPlaces', [...places, place]);
    addCustomPlace(place); // into the live search index without rebuilding it
    if (s.deviceId) credit(s.deviceId, 'places');
  }
  await write(list);
  bus.emit('queue:changed');
  return { suggestion: s, place };
}

/** "Delete my data": suggestions still waiting are removed; approved places stay (they are public map data). */
export async function eraseSuggestions(deviceId: string): Promise<number> {
  const list = await readSuggestions();
  const next = list.filter((s) => s.deviceId !== deviceId || s.status === 'approved').map((s) => (s.deviceId === deviceId ? { ...s, deviceId: '' } : s));
  await write(next);
  return list.length - next.length;
}
