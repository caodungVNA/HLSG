import dns from 'node:dns/promises';
import net from 'node:net';
import { config } from './config.js';
import { snapshotUrlOf } from './cameras.js';
import { sniffImage } from './moderation/photos.js';
/**
 * Live still frames of traffic cameras: the server fetches the camera's snapshot URL at most once per 30 s and
 * hands the same frame to every viewer (and to the camera AI), so a camera page that many people watch costs the
 * camera owner one request per 30 s. The URL never leaves the server.
 */
export const FRAME_TTL_MS = 30_000;
const MAX_BYTES = 3 * 1024 * 1024;
const cache = new Map();
const inflight = new Map();
/** Loopback, private, link-local, CGNAT, multicast … — never fetched (SSRF). */
export function isPrivateAddress(ip) {
    if (net.isIPv4(ip)) {
        const [a, b] = ip.split('.').map(Number);
        return (a === 0 || a === 10 || a === 127 || a >= 224 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 198 && (b === 18 || b === 19)));
    }
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:'))
        return isPrivateAddress(v.slice(7));
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('ff');
}
/** Only public http(s) hosts are allowed as snapshot sources. */
export async function assertPublicUrl(raw) {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:')
        throw new Error('snapshot URL must be http(s)');
    if (u.username || u.password)
        throw new Error('snapshot URL must not carry credentials');
    const host = u.hostname.replace(/^\[|\]$/g, '');
    const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((a) => a.address);
    if (!ips.length || ips.some(isPrivateAddress))
        throw new Error('snapshot host is not public');
    return u;
}
async function download(url) {
    let target = url;
    // follow at most 2 redirects, checking every hop
    for (let hop = 0; hop < 3; hop++) {
        const u = await assertPublicUrl(target);
        const res = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': config.userAgent, Accept: 'image/*' }, signal: AbortSignal.timeout(8000) });
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
            target = new URL(res.headers.get('location'), u).toString();
            continue;
        }
        if (!res.ok || !res.body)
            throw new Error(`camera HTTP ${res.status}`);
        if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES)
            throw new Error('camera frame too large');
        const parts = [];
        let size = 0;
        for await (const chunk of res.body) {
            size += chunk.length;
            if (size > MAX_BYTES)
                throw new Error('camera frame too large');
            parts.push(Buffer.from(chunk));
        }
        const data = Buffer.concat(parts);
        const mime = sniffImage(data);
        if (!mime)
            throw new Error('camera did not send an image');
        return { mime, data, at: Date.now() };
    }
    throw new Error('too many redirects');
}
/** The camera's current frame (≤ 30 s old), or null when it has no snapshot source. Throws when the camera is down. */
export async function cameraFrame(id) {
    const url = snapshotUrlOf(id);
    if (!url)
        return null;
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < FRAME_TTL_MS)
        return hit;
    let p = inflight.get(id);
    if (!p) {
        p = download(url)
            .then((f) => {
            cache.set(id, f);
            // keep memory bounded: drop frames nobody asked for in 10 minutes
            for (const [k, v] of cache)
                if (Date.now() - v.at > 10 * 60_000)
                    cache.delete(k);
            return f;
        })
            .finally(() => inflight.delete(id));
        inflight.set(id, p);
    }
    try {
        return await p;
    }
    catch (err) {
        // camera briefly down: an older frame (< 5 min) is better than nothing
        if (hit && Date.now() - hit.at < 5 * 60_000)
            return hit;
        throw err;
    }
}
//# sourceMappingURL=camera-live.js.map