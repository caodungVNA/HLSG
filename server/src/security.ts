import type { NextFunction, Request, Response } from 'express';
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
  // Sign in with Google (contributor accounts) brings its own button styles
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
];

// vector base map (style, tiles, fonts, icons) comes from OpenFreeMap; Sign in with Google: its script, popup frame and checks
const WEB_CSP = [
  ...COMMON_CSP,
  "script-src 'self' https://accounts.google.com/gsi/client",
  // the city's own camera page, inside a traffic camera's popup (city-cameras.ts)
  "frame-src https://accounts.google.com/gsi/ https://giaothong.hochiminhcity.gov.vn",
  "connect-src 'self' wss: ws: https://tiles.openfreemap.org https://accounts.google.com/gsi/",
].join('; ');
// /info (product page + group website): its own scripts only, plus the prototype video player (YouTube privacy mode, Google
// Drive, or a direct video file)
const TEAM_CSP = [
  ...COMMON_CSP,
  "script-src 'self'",
  'frame-src https://www.youtube-nocookie.com https://www.youtube.com https://drive.google.com',
  "media-src 'self' https:",
  "connect-src 'self'",
].join('; ');
const FLUTTER_CSP = [
  ...COMMON_CSP,
  'frame-src https://giaothong.hochiminhcity.gov.vn',
  "script-src 'self' 'wasm-unsafe-eval' https://www.gstatic.com",
  "connect-src 'self' wss: ws: https://www.gstatic.com https://fonts.gstatic.com https:",
].join('; ');

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(), payment=(), usb=(), interest-cohort=()');
  // allow-popups: the Sign in with Google window must be able to report back to this page
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (isSecure(req)) res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');

  if (req.path.startsWith('/uploads/')) {
    // User-uploaded images: never executable, never framed, downloaded as-is. They are public pictures, so other
    // sites may show them (the GitLab Pages copy of the group website shows its photos from here).
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  } else if (req.path.startsWith('/api/')) {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', res.getHeader('Cache-Control') ?? 'no-store');
  } else if (req.path === '/app' || req.path.startsWith('/app/')) {
    res.setHeader('Content-Security-Policy', FLUTTER_CSP);
  } else if (req.path === '/info' || req.path.startsWith('/info/')) {
    res.setHeader('Content-Security-Policy', TEAM_CSP);
  } else {
    res.setHeader('Content-Security-Policy', WEB_CSP);
  }
  next();
}
