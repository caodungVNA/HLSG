import { config } from '../config.js';
import { MongoStore } from './mongo.js';
import { SqliteStore } from './sqlite.js';
import type { Store } from './types.js';

export type * from './types.js';

/**
 * Storage backend: MongoDB when MONGODB_URI is set (production, e.g. the MatBao hosted MongoDB 7),
 * otherwise SQLite in DATA_DIR (development / tests / single server).
 */
export let store: Store = createStore();

function createStore(): Store {
  if (process.env.TRACKERRT_DB === ':memory:') return new SqliteStore(':memory:');
  if (config.mongoUri) return new MongoStore(config.mongoUri, config.mongoDb || undefined);
  return new SqliteStore(config.dbPath);
}

let ready: Promise<void> | null = null;
export function initStore(): Promise<void> {
  ready ??= store.init();
  return ready;
}

/** Tests only: swap in another store. */
export function useStore(s: Store) {
  store = s;
  ready = null;
}
