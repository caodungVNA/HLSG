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

/**
 * Watches GPS while `enabled`, streams throttled position pings to the realtime server
 * (anonymous; used for live traffic density and speeds) and returns the latest fix.
 */
export function useGeolocation(enabled: boolean, shareLive = true) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!enabled || !('geolocation' in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const f: GeoFix = {
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
          speed: p.coords.speed,
          heading: p.coords.heading,
          ts: p.timestamp,
        };
        setFix(f);
        setError(null);
        const now = Date.now();
        if (shareLive && now - lastSent.current > 2000 && f.accuracy < 100) {
          lastSent.current = now;
          getSocket().volatile.emit('loc', { lat: f.lat, lng: f.lng, speed: f.speed ?? 0, heading: f.heading ?? 0 });
        }
      },
      (e) => setError(e.message),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, shareLive]);

  return { fix, error };
}

export function getOnce(): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
          speed: p.coords.speed,
          heading: p.coords.heading,
          ts: p.timestamp,
        }),
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    );
  });
}
