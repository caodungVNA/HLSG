import { isSecure } from './auth/session.js';
/**
 * HTTP hardening (no third-party middleware): CSP, HSTS, clickjacking and MIME-sniffing protection,
 * a strict Permissions-Policy and isolation headers. The Flutter web build gets a CSP that additionally
 * allows its engine (CanvasKit from gstatic, WebAssembly).
 */
const COMMON_CSP = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    // Map tiles come from whichever provider is configured (OSM, Esri, Mapbox, Google, Goong, Map4D).
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
];
// vector base map (style, tiles, fonts, icons) comes from OpenFreeMap
const WEB_CSP = [...COMMON_CSP, "script-src 'self'", "connect-src 'self' wss: ws: https://tiles.openfreemap.org"].join('; ');
const FLUTTER_CSP = [
    ...COMMON_CSP,
    "script-src 'self' 'wasm-unsafe-eval' https://www.gstatic.com",
    "connect-src 'self' wss: ws: https://www.gstatic.com https://fonts.gstatic.com https:",
].join('; ');
export function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(), payment=(), usb=(), interest-cohort=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (isSecure(req))
        res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
    if (req.path.startsWith('/uploads/')) {
        // User-uploaded images: never executable, never framed, downloaded as-is.
        res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
    }
    else if (req.path.startsWith('/api/')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        res.setHeader('Cache-Control', res.getHeader('Cache-Control') ?? 'no-store');
    }
    else if (req.path === '/app' || req.path.startsWith('/app/')) {
        res.setHeader('Content-Security-Policy', FLUTTER_CSP);
    }
    else {
        res.setHeader('Content-Security-Policy', WEB_CSP);
    }
    next();
}
//# sourceMappingURL=security.js.map