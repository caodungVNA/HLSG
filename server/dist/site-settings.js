import { store } from './store/index.js';
const DEFAULTS = { devtoolsGuard: true };
let current = { ...DEFAULTS };
export const siteSettings = {
    get: () => current,
    async load() {
        const v = (await store.settings.get('site'));
        current = { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) };
    },
    async set(patch) {
        current = { ...current, ...patch };
        await store.settings.set('site', current);
        return current;
    },
};
//# sourceMappingURL=site-settings.js.map