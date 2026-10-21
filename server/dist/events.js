import { EventEmitter } from 'node:events';
class Bus extends EventEmitter {
}
export const bus = new Bus();
bus.setMaxListeners(50);
//# sourceMappingURL=events.js.map