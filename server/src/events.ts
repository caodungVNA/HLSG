import { EventEmitter } from 'node:events';
import type { Report } from './types.js';

export interface BusEvents {
  'report:upsert': [Report];
  'report:remove': [Report];
  'queue:changed': [];
  /** The automatic review of a report finished: its sender is told the outcome at once. */
  'report:reviewed': [Report];
  'feedback:new': [];
  maintenance: [{ on: boolean; message: string | null; until: number | null; at: number; endOfLife: boolean }];
}

class Bus extends EventEmitter<BusEvents> {}
export const bus = new Bus();
bus.setMaxListeners(50);
