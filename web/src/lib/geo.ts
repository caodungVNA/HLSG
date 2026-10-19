import { useEffect, useRef, useState } from 'react';
import { getSocket } from './socket';

export interface GeoFix {
  lat: number;
  lng: number;
  accuracy: number;
  speed: number | null; // m/s
  heading: number | null;
  ts: number;
}

export type GeoPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';
/** Why there is no position: permission refused, no signal, or a browser that cannot give one at all. */
export type GeoProblem = 'denied' | 'unavailable' | 'timeout' | 'insecure' | 'unsupported';

const toFix = (p: GeolocationPosition): GeoFix => ({
  lat: p.coords.latitude,
  lng: p.coords.longitude,
  accuracy: p.coords.accuracy,
  speed: p.coords.speed,
  heading: p.coords.heading,
  ts: p.timestamp,
});

const problemOf = (e: GeolocationPositionError): GeoProblem =>
  e.code === e.PERMISSION_DENIED ? 'denied' : e.code === e.TIMEOUT ? 'timeout' : 'unavailable';

export function geoSupport(): GeoProblem | null {
  if (!window.isSecureContext) return 'insecure';
  if (!('geolocation' in navigator)) return 'unsupported';
  return null;
}

/** In-app browsers (Zalo, Facebook, Instagram, TikTok…) often block location for web pages. */
export const inAppBrowser = () => /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|MicroMessenger/i.test(navigator.userAgent);

/** Location permission state, kept up to date when the user changes it in the browser. */
export function useGeoPermission(): GeoPermission {
  const [state, setState] = useState<GeoPermission>(() => (geoSupport() ? 'unsupported' : 'prompt'));
  useEffect(() => {
    if (geoSupport() || !navigator.permissions?.query) return;
    let status: PermissionStatus | null = null;
    const on = () => status && setState(status.state as GeoPermission);
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((s) => {
        status = s;
        on();
        s.addEventListener('change', on);
      })
      .catch(() => {});
    return () => status?.removeEventListener('change', on);
  }, []);
  return state;
}

/**
 * Watches GPS while `enabled`, streams throttled position pings to the realtime server
 * (anonymous; used for live traffic density and speeds) and returns the latest fix.
 * The watch restarts whenever `restartKey` changes (e.g. after the user grants permission), and falls back to
 * network location when precise GPS has no signal (indoors, desktops).
 */
export function useGeolocation(enabled: boolean, shareLive = true, restartKey = 0) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [problem, setProblem] = useState<GeoProblem | null>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const unsupported = geoSupport();
    if (unsupported) {
      setProblem(unsupported);
      return;
    }
    let id: number | null = null;
    let precise = true;
    const start = () => {
      id = navigator.geolocation.watchPosition(
        (p) => {
          const f = toFix(p);
          setFix(f);
          setProblem(null);
          const now = Date.now();
          if (shareLive && now - lastSent.current > 2000 && f.accuracy < 100) {
            lastSent.current = now;
            getSocket().volatile.emit('loc', { lat: f.lat, lng: f.lng, speed: f.speed ?? 0, heading: f.heading ?? 0 });
          }
        },
        (e) => {
          setProblem(problemOf(e));
          // No GPS fix in time: keep going with Wi-Fi / cell location instead of giving up.
          if (precise && e.code !== e.PERMISSION_DENIED) {
            precise = false;
            if (id !== null) navigator.geolocation.clearWatch(id);
            start();
          }
        },
        { enableHighAccuracy: precise, maximumAge: precise ? 1000 : 10_000, timeout: precise ? 15_000 : 30_000 },
      );
    };
    start();
    return () => {
      if (id !== null) navigator.geolocation.clearWatch(id);
    };
  }, [enabled, shareLive, restartKey]);

  return { fix, problem, error: problem };
}

/** One position, asked for from a tap (so the browser shows its permission prompt); precise first, then coarse. */
export function getOnce(): Promise<GeoFix> {
  const ask = (precise: boolean) =>
    new Promise<GeoFix>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition((p) => resolve(toFix(p)), reject, {
        enableHighAccuracy: precise,
        timeout: precise ? 10_000 : 20_000,
        maximumAge: precise ? 10_000 : 60_000,
      }),
    );
  const unsupported = geoSupport();
  if (unsupported) return Promise.reject(Object.assign(new Error(unsupported), { problem: unsupported }));
  return ask(true).catch((e: GeolocationPositionError) =>
    e.code === e.PERMISSION_DENIED
      ? Promise.reject(Object.assign(new Error('denied'), { problem: 'denied' as GeoProblem }))
      : ask(false).catch((e2: GeolocationPositionError) => Promise.reject(Object.assign(new Error('geo'), { problem: problemOf(e2) }))),
  );
}
