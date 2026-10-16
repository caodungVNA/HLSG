import { EventEmitter } from 'node:events';
import type { Report } from './types.js';

export interface BusEvents {
  'report:upsert': [Report];
  'report:remove': [Report];
  'queue:changed': [];
  'feedback:new': [];
}

class Bus extends EventEmitter<BusEvents> {}
export const bus = new Bus();
bus.setMaxListeners(50);
