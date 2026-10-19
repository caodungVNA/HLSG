import { store } from './store/index.js';

/** Site options moderators switch in /mod. Defaults apply until a moderator changes them. */
export interface SiteSettings {
  /** Block F12 / right-click "Inspect" / view-source shortcuts on the public website (deterrent only). */
  devtoolsGuard: boolean;
}

const DEFAULTS: SiteSettings = { devtoolsGuard: true };
let current: SiteSettings = { ...DEFAULTS };

export const siteSettings = {
  get: () => current,
  async load() {
    const v = (await store.settings.get('site')) as Partial<SiteSettings> | null;
    current = { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) };
  },
  async set(patch: Partial<SiteSettings>) {
    current = { ...current, ...patch };
    await store.settings.set('site', current);
    return current;
  },
};
