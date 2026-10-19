import { bus } from './events.js';
import { store } from './store/index.js';

/**
 * Maintenance mode: switched on from /mod. While it is on, the public site shows /maintenance, the apps show a
 * maintenance screen and public API calls answer 503; moderator sign-in and the moderator API keep working.
 */
export interface MaintenanceState {
  on: boolean;
  message: string | null;
  /** Expected end time (epoch ms), shown to users; informational only. */
  until: number | null;
  by: string | null;
  at: number;
}

export type PublicMaintenance = Pick<MaintenanceState, 'on' | 'message' | 'until' | 'at'>;

const KEY = 'maintenance';
let state: MaintenanceState = { on: false, message: null, until: null, by: null, at: 0 };

export const maintenance = {
  get on() {
    return state.on;
  },
  get state(): MaintenanceState {
    return state;
  },
  async load() {
    const saved = (await store.settings.get(KEY)) as Partial<MaintenanceState> | null;
    if (saved && typeof saved === 'object') state = { ...state, ...saved, on: saved.on === true };
  },
  async set(p: { on: boolean; message?: string | null; until?: number | null; by: string }) {
    state = { on: p.on, message: p.message?.trim() || null, until: p.on ? (p.until ?? null) : null, by: p.by, at: Date.now() };
    await store.settings.set(KEY, state);
    bus.emit('maintenance', maintenance.public());
    return state;
  },
  public(): PublicMaintenance {
    return { on: state.on, message: state.message, until: state.until, at: state.at };
  },
};
