import { bus } from './events.js';
import { store } from './store/index.js';
const KEY = 'maintenance';
let state = { on: false, message: null, until: null, by: null, at: 0 };
export const maintenance = {
    get on() {
        return state.on;
    },
    get state() {
        return state;
    },
    async load() {
        const saved = (await store.settings.get(KEY));
        if (saved && typeof saved === 'object')
            state = { ...state, ...saved, on: saved.on === true };
    },
    async set(p) {
        state = { on: p.on, message: p.message?.trim() || null, until: p.on ? (p.until ?? null) : null, by: p.by, at: Date.now() };
        await store.settings.set(KEY, state);
        bus.emit('maintenance', maintenance.public());
        return state;
    },
    public() {
        return { on: state.on, message: state.message, until: state.until, at: state.at };
    },
};
//# sourceMappingURL=maintenance.js.map