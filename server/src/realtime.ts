import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { config } from './config.js';
import { devicesRepo, stats } from './db.js';
import { bus } from './events.js';
import { parseBbox, regionKey, regionsForBbox } from './geo.js';
import { segmentsNear } from './routing/graph.js';
import { lookupRoute } from './routing/router.js';
import { graphStore } from './routing/store.js';
import { traffic } from './routing/traffic.js';
import { inRegion } from './region.js';
import { REPORT_TYPES, toPublic, type Report } from './types.js';

const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function setupRealtime(http: HttpServer) {
  const io = new Server(http, {
    cors: { origin: config.corsOrigins === '*' ? true : config.corsOrigins.split(',') },
    // Websocket first for low latency; polling remains as an automatic fallback behind strict proxies.
    transports: ['websocket', 'polling'],
    pingInterval: 10_000,
    pingTimeout: 8_000,
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: true },
    maxHttpBufferSize: 64 * 1024,
  });

  const socketsByDevice = new Map<string, Set<string>>();

  io.on('connection', (socket: Socket) => {
    const deviceId = String(socket.handshake.auth?.deviceId ?? '');
    const modToken = String(socket.handshake.auth?.modToken ?? '');
    const isMod = modToken !== '' && config.modTokens.has(modToken);
    if (!DEVICE_ID_RE.test(deviceId) && !isMod) {
      socket.emit('error_msg', 'deviceId không hợp lệ');
      socket.disconnect(true);
      return;
    }
    if (isMod) socket.join('mods');
    if (deviceId) {
      devicesRepo.touch(deviceId, String(socket.handshake.auth?.platform ?? '') || undefined);
      let set = socketsByDevice.get(deviceId);
      if (!set) socketsByDevice.set(deviceId, (set = new Set()));
      set.add(socket.id);
      socket.join(`d:${deviceId}`);
    }

    let lastLoc = 0;
    let regions: string[] = [];

    socket.on('viewport', (bboxStr: unknown) => {
      const b = parseBbox(bboxStr);
      if (!b) return;
      const next = regionsForBbox(b, 36);
      for (const r of regions) if (!next.includes(r)) socket.leave(r);
      for (const r of next) socket.join(r);
      regions = next;
    });

    socket.on('loc', (msg: { lat?: number; lng?: number; speed?: number; heading?: number }) => {
      const now = Date.now();
      if (now - lastLoc < 1500 || !deviceId) return; // server-side throttle
      lastLoc = now;
      const { lat, lng } = msg ?? {};
      if (typeof lat !== 'number' || typeof lng !== 'number' || !inRegion(lat, lng)) return; // outside service area
      const speedKmh = typeof msg.speed === 'number' && msg.speed >= 0 ? msg.speed * 3.6 : 0;
      traffic.updatePosition(deviceId, lat, lng, speedKmh, typeof msg.heading === 'number' ? msg.heading : 0);
      traffic.keepAliveNav(deviceId);
    });

    socket.on('nav:start', (routeId: unknown, ack?: (r: { ok: boolean }) => void) => {
      const r = typeof routeId === 'string' ? lookupRoute(routeId) : null;
      if (r && deviceId) traffic.startNav(deviceId, routeId as string, r.segKeys);
      ack?.({ ok: Boolean(r) });
    });

    socket.on('nav:stop', () => deviceId && traffic.endNav(deviceId));

    socket.on('disconnect', () => {
      if (!deviceId) return;
      const set = socketsByDevice.get(deviceId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        socketsByDevice.delete(deviceId);
        traffic.removeDevice(deviceId);
      }
    });
  });

  const emitReport = (event: 'report:upsert' | 'report:remove', r: Report) => {
    const payload = toPublic(r);
    io.to(regionKey(r.lat, r.lng)).to('mods').emit(event, payload);
  };

  bus.on('report:upsert', (r) => {
    emitReport('report:upsert', r);
    traffic.recomputePenalties();
    if (r.status === 'active') suggestReroutes(r);
  });
  bus.on('report:remove', (r) => {
    emitReport('report:remove', r);
    traffic.recomputePenalties();
  });
  bus.on('queue:changed', () => io.to('mods').emit('queue:changed'));
  bus.on('feedback:new', () => io.to('mods').emit('feedback:new'));

  /** Push a reroute hint to every navigating device whose route crosses a newly active hazard. */
  function suggestReroutes(r: Report) {
    const g = graphStore.graph;
    const meta = REPORT_TYPES[r.type];
    if (!g || meta.multiplier <= 1.2 || meta.radiusM <= 0) return;
    const keys = new Set(segmentsNear(g, r.lat, r.lng, meta.radiusM).map((s) => g.segKey[s]));
    if (r.line) for (const [lat, lng] of r.line) for (const s of segmentsNear(g, lat, lng, meta.radiusM)) keys.add(g.segKey[s]);
    for (const deviceId of traffic.sessionsThrough(keys)) {
      io.to(`d:${deviceId}`).emit('reroute:suggested', { reportId: r.id, type: r.type, title: r.title });
    }
  }

  // Live traffic heat cells, broadcast per region every 3 s (only regions with listeners receive data).
  setInterval(() => {
    traffic.refresh();
    const cells = traffic.heatmap();
    const byRegion = new Map<string, typeof cells>();
    for (const c of cells) {
      const k = regionKey(c.lat, c.lng);
      let arr = byRegion.get(k);
      if (!arr) byRegion.set(k, (arr = []));
      arr.push(c);
    }
    for (const [room, list] of byRegion) io.to(room).emit('traffic', { cells: list, at: Date.now() });
    io.to('mods').emit('traffic:all', { cells, online: traffic.onlineCount, navigating: traffic.sessions.size, at: Date.now() });
  }, 3000).unref();

  setInterval(() => {
    io.to('mods').emit('stats', { ...stats(), online: traffic.onlineCount, navigating: traffic.sessions.size, sockets: io.engine.clientsCount });
  }, 5000).unref();

  return io;
}
