import { Server } from 'socket.io';
import { sessionFromCookie } from './auth/session.js';
import { config } from './config.js';
import { bus } from './events.js';
import { parseBbox, regionKey, regionsForBbox } from './geo.js';
import { inRegion } from './region.js';
import { segmentsNear } from './routing/graph.js';
import { lookupRoute } from './routing/router.js';
import { graphStore } from './routing/store.js';
import { traffic } from './routing/traffic.js';
import { store } from './store/index.js';
import { REPORT_TYPES, toPublic } from './types.js';
const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export function setupRealtime(http) {
    const io = new Server(http, {
        // Same-origin by default; extra browser origins must be listed explicitly (CORS_ORIGINS).
        cors: config.corsOrigins.length ? { origin: config.corsOrigins, credentials: true } : undefined,
        allowRequest: (req, cb) => {
            // Browsers always send Origin on websocket upgrades: reject foreign pages (cross-site websocket hijacking).
            const origin = req.headers.origin;
            if (!origin)
                return cb(null, true); // native apps
            try {
                const o = new URL(origin);
                const host = req.headers['x-forwarded-host'] ?? req.headers.host;
                return cb(null, o.host === host || config.corsOrigins.includes(o.origin));
            }
            catch {
                return cb(null, false);
            }
        },
        // Websocket first for low latency; polling remains as an automatic fallback behind strict proxies.
        transports: ['websocket', 'polling'],
        pingInterval: 10_000,
        pingTimeout: 8_000,
        connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: false },
        maxHttpBufferSize: 32 * 1024,
    });
    // Authenticate moderators from their HttpOnly session cookie (no tokens in the handshake).
    io.use(async (socket, next) => {
        try {
            const wantsMod = socket.handshake.auth?.mod === true;
            if (wantsMod) {
                const found = await sessionFromCookie(socket.handshake.headers.cookie);
                if (!found || found.session.stage !== 'full' || found.user.mustChangePassword)
                    return next(new Error('unauthorized'));
                socket.data.mod = { userId: found.user.id, sessionHash: found.session.idHash };
            }
            next();
        }
        catch {
            next(new Error('unauthorized'));
        }
    });
    const socketsByDevice = new Map();
    io.on('connection', (socket) => {
        const deviceId = String(socket.handshake.auth?.deviceId ?? '');
        const isMod = Boolean(socket.data.mod);
        if (!DEVICE_ID_RE.test(deviceId) && !isMod) {
            socket.disconnect(true);
            return;
        }
        if (isMod)
            socket.join('mods');
        if (DEVICE_ID_RE.test(deviceId)) {
            void store.devices.touch(deviceId, String(socket.handshake.auth?.platform ?? '').slice(0, 40) || undefined).catch(() => { });
            let set = socketsByDevice.get(deviceId);
            if (!set)
                socketsByDevice.set(deviceId, (set = new Set()));
            set.add(socket.id);
            socket.join(`d:${deviceId}`);
        }
        let lastLoc = 0;
        let lastViewport = 0;
        let regions = [];
        socket.on('viewport', (bboxStr) => {
            const now = Date.now();
            if (now - lastViewport < 250)
                return; // pan spam guard
            lastViewport = now;
            const b = parseBbox(bboxStr);
            if (!b)
                return;
            const next = regionsForBbox(b, 36);
            for (const r of regions)
                if (!next.includes(r))
                    socket.leave(r);
            for (const r of next)
                socket.join(r);
            regions = next;
        });
        socket.on('loc', (msg) => {
            const now = Date.now();
            if (now - lastLoc < 1500 || !DEVICE_ID_RE.test(deviceId))
                return; // server-side throttle
            lastLoc = now;
            const { lat, lng } = msg ?? {};
            if (typeof lat !== 'number' || typeof lng !== 'number' || !inRegion(lat, lng))
                return; // outside service area
            const speed = typeof msg.speed === 'number' && msg.speed >= 0 && msg.speed < 70 ? msg.speed * 3.6 : 0;
            traffic.updatePosition(deviceId, lat, lng, speed, typeof msg.heading === 'number' ? msg.heading : 0);
            traffic.keepAliveNav(deviceId);
        });
        socket.on('nav:start', (routeId, ack) => {
            const r = typeof routeId === 'string' && routeId.length < 64 ? lookupRoute(routeId) : null;
            if (r && DEVICE_ID_RE.test(deviceId))
                traffic.startNav(deviceId, routeId, r.segKeys);
            if (typeof ack === 'function')
                ack({ ok: Boolean(r) });
        });
        socket.on('nav:stop', () => DEVICE_ID_RE.test(deviceId) && traffic.endNav(deviceId));
        socket.on('disconnect', () => {
            if (!DEVICE_ID_RE.test(deviceId))
                return;
            const set = socketsByDevice.get(deviceId);
            set?.delete(socket.id);
            if (set && set.size === 0) {
                socketsByDevice.delete(deviceId);
                traffic.removeDevice(deviceId);
            }
        });
    });
    // Revoked / expired moderator sessions lose their live feed within a minute.
    setInterval(async () => {
        for (const s of await io.in('mods').fetchSockets()) {
            const mod = s.data.mod;
            const sess = mod ? await store.sessions.get(mod.sessionHash) : null;
            if (!sess || sess.expiresAt < Date.now())
                s.disconnect(true);
        }
    }, 60_000).unref();
    const emitReport = (event, r) => {
        const payload = toPublic(r);
        io.to(regionKey(r.lat, r.lng)).to('mods').emit(event, payload);
    };
    bus.on('report:upsert', (r) => {
        emitReport('report:upsert', r);
        traffic.applyReport(r);
        if (r.status === 'active')
            suggestReroutes(r);
    });
    bus.on('report:remove', (r) => {
        emitReport('report:remove', r);
        traffic.applyReport({ ...r, status: r.status === 'active' ? 'expired' : r.status });
    });
    bus.on('queue:changed', () => io.to('mods').emit('queue:changed'));
    bus.on('feedback:new', () => io.to('mods').emit('feedback:new'));
    // Every open map/app switches to (or leaves) the maintenance screen immediately.
    bus.on('maintenance', (m) => io.emit('maintenance', m));
    /** Push a reroute hint to every navigating device whose route crosses a newly active hazard. */
    function suggestReroutes(r) {
        const g = graphStore.graph;
        const meta = REPORT_TYPES[r.type];
        if (!g || meta.multiplier <= 1.2 || meta.radiusM <= 0)
            return;
        const keys = new Set(segmentsNear(g, r.lat, r.lng, meta.radiusM).map((s) => g.segKey[s]));
        if (r.line)
            for (const [lat, lng] of r.line)
                for (const s of segmentsNear(g, lat, lng, meta.radiusM))
                    keys.add(g.segKey[s]);
        for (const deviceId of traffic.sessionsThrough(keys)) {
            io.to(`d:${deviceId}`).emit('reroute:suggested', { reportId: r.id, type: r.type, title: r.title });
        }
    }
    // Live traffic heat cells, broadcast per region every 3 s (only regions with listeners receive data).
    setInterval(() => {
        traffic.refresh();
        if (io.engine.clientsCount === 0)
            return; // idle server: no heatmap work (keeps CPU near zero on small plans)
        const cells = traffic.heatmap();
        const flow = traffic.flowSegments();
        const byRegion = new Map();
        const bucket = (k) => {
            let b = byRegion.get(k);
            if (!b)
                byRegion.set(k, (b = { cells: [], flow: [] }));
            return b;
        };
        for (const c of cells)
            bucket(regionKey(c.lat, c.lng)).cells.push(c);
        for (const f of flow)
            bucket(regionKey(f.p[0][0], f.p[0][1])).flow.push(f);
        // volatile: if a client is behind, drop stale frames instead of queueing them (keeps the UI snappy).
        const at = Date.now();
        // Watched regions without live data get an empty frame too, so old colours disappear on the map.
        for (const room of io.sockets.adapter.rooms.keys())
            if (room.startsWith('r:') && !byRegion.has(room))
                bucket(room);
        for (const [room, b] of byRegion)
            io.to(room).volatile.emit('traffic', { region: room, cells: b.cells, flow: b.flow, at });
        io.to('mods').volatile.emit('traffic:all', { cells, flow, online: traffic.onlineCount, navigating: traffic.sessions.size, at });
    }, 3000).unref();
    setInterval(async () => {
        if ((await io.in('mods').fetchSockets()).length === 0)
            return;
        const stats = await store.stats().catch(() => ({}));
        io.to('mods').emit('stats', { ...stats, online: traffic.onlineCount, navigating: traffic.sessions.size, sockets: io.engine.clientsCount });
    }, 5000).unref();
    return io;
}
//# sourceMappingURL=realtime.js.map