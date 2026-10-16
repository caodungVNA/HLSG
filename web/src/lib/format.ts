import type { Lang } from './i18n';

export function fmtDistance(m: number, lang: Lang): string {
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  const km = m / 1000;
  return `${km < 10 ? km.toFixed(1).replace('.', lang === 'vi' ? ',' : '.') : Math.round(km)} km`;
}

export function fmtDuration(sec: number, lang: Lang): string {
  const min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return `${min} ${lang === 'vi' ? 'phút' : 'min'}`;
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return lang === 'vi' ? `${h} giờ ${mm ? mm + ' phút' : ''}`.trim() : `${h} h ${mm ? mm + ' min' : ''}`.trim();
}

export function fmtClock(ts: number, lang: Lang): string {
  return new Date(ts).toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function fmtAgo(ts: number, lang: Lang): string {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return lang === 'vi' ? 'vừa xong' : 'just now';
  const rtf = new Intl.RelativeTimeFormat(lang === 'vi' ? 'vi' : 'en', { numeric: 'auto', style: 'short' });
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371008.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance from point to polyline (meters) and the index of the closest segment + along-distance. */
export function projectOnLine(p: { lat: number; lng: number }, line: [number, number][]) {
  const k = Math.cos((p.lat * Math.PI) / 180);
  let best = { dist: Infinity, index: 0, along: 0 };
  let acc = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const ax = (line[i][1] - p.lng) * k;
    const ay = line[i][0] - p.lat;
    const bx = (line[i + 1][1] - p.lng) * k;
    const by = line[i + 1][0] - p.lat;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d = Math.sqrt(cx * cx + cy * cy) * 111_195;
    const segLen = haversine({ lat: line[i][0], lng: line[i][1] }, { lat: line[i + 1][0], lng: line[i + 1][1] });
    if (d < best.dist) best = { dist: d, index: i, along: acc + segLen * t };
    acc += segLen;
  }
  return best;
}
