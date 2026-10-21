import { config } from '../config.js';
import { MongoStore } from './mongo.js';
import { SqliteStore } from './sqlite.js';
/**
 * Storage backend: MongoDB when MONGODB_URI is set (production, e.g. the MatBao hosted MongoDB 7),
 * otherwise SQLite in DATA_DIR (development / tests / single server).
 */
export let store = createStore();
function createStore() {
    if (process.env.TRACKERRT_DB === ':memory:')
        return new SqliteStore(':memory:');
    if (config.mongoUri)
        return new MongoStore(config.mongoUri, config.mongoDb || undefined);
    return new SqliteStore(config.dbPath);
}
let ready = null;
export function initStore() {
    ready ??= store.init();
    return ready;
}
/** Tests only: swap in another store. */
export function useStore(s) {
    store = s;
    ready = null;
}
//# sourceMappingURL=index.js.map