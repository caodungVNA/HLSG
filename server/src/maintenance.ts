import type { NextFunction, Request, Response } from 'express';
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

/**
 * End of life: also switched on from /mod, for when the service stops rather than pauses for an upgrade. Every public page
 * goes to /tam-dung, and clients hear about it as maintenance with `endOfLife: true`, so apps already installed show the
 * notice in their maintenance screen without an update.
 */
export interface EndOfLifeState {
  on: boolean;
  message: string | null;
  by: string | null;
  at: number;
}

export type PublicMaintenance = Pick<MaintenanceState, 'on' | 'message' | 'until' | 'at'> & { endOfLife: boolean };

const KEY = 'maintenance';
const EOL_KEY = 'endOfLife';
let state: MaintenanceState = { on: false, message: null, until: null, by: null, at: 0 };
let eol: EndOfLifeState = { on: false, message: null, by: null, at: 0 };

export const maintenance = {
  /** Is the public side paused, for either reason? */
  get on() {
    return state.on || eol.on;
  },
  /** The maintenance switch itself (end of life has its own). */
  get state(): MaintenanceState {
    return state;
  },
  async load() {
    const saved = (await store.settings.get(KEY)) as Partial<MaintenanceState> | null;
    if (saved && typeof saved === 'object') state = { ...state, ...saved, on: saved.on === true };
    const savedEol = (await store.settings.get(EOL_KEY)) as Partial<EndOfLifeState> | null;
    if (savedEol && typeof savedEol === 'object') eol = { ...eol, ...savedEol, on: savedEol.on === true };
  },
  async set(p: { on: boolean; message?: string | null; until?: number | null; by: string }) {
    state = { on: p.on, message: p.message?.trim() || null, until: p.on ? (p.until ?? null) : null, by: p.by, at: Date.now() };
    await store.settings.set(KEY, state);
    bus.emit('maintenance', maintenance.public());
    return state;
  },
  public(): PublicMaintenance {
    if (eol.on) return { on: true, message: eol.message, until: null, at: eol.at, endOfLife: true };
    // the later of the two: an open page keeps whichever state is newest, and switching end of life off must count as newest
    return { on: state.on, message: state.message, until: state.until, at: Math.max(state.at, eol.at), endOfLife: false };
  },
};

export const endOfLife = {
  get on() {
    return eol.on;
  },
  get state(): EndOfLifeState {
    return eol;
  },
  async set(p: { on: boolean; message?: string | null; by: string }) {
    eol = { on: p.on, message: p.message?.trim() || null, by: p.by, at: Date.now() };
    await store.settings.set(EOL_KEY, eol);
    bus.emit('maintenance', maintenance.public());
    return eol;
  },
};

/**
 * Still open once the service has stopped: the notice, /mod (or nobody could switch this off), the project page, and the privacy
 * and data deletion pages with the account page they send people to. Google Play requires deletion to keep working.
 */
const STAYS_OPEN = /^\/(tam-dung|mod|info|nhom|gioi-thieu|about|privacy|privacy-policy|delete-data|xoa-du-lieu|xep-hang\/toi)(\/|$)/;

/** While end of life is on, sends every other page to the notice. Files (scripts, icons, version.json) pass: only pages move. */
export function endOfLifeRedirect(req: Request, res: Response, next: NextFunction) {
  if (!eol.on || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
  if (STAYS_OPEN.test(req.path) || /\.[a-z0-9]+$/i.test(req.path)) return next();
  // temporary and never stored: switching it off must take effect at once for everyone
  res.set('Cache-Control', 'no-store');
  res.redirect(302, '/tam-dung');
}
