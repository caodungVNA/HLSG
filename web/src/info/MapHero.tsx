import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import city from './city.json';

/*
 * The /info opening: Saigon at night as a live 3D map (MapLibre on OpenFreeMap tiles, buildings extruded from their
 * real heights). The section is a tall track with a sticky stage; the scroll flies the camera from Bến Thành along a
 * real HLSG route (computed by the HLSG router, 3 alternatives) to Landmark 81, over the metro line 2 works and out to
 * the whole city with metro line 1 to Suối Tiên. A train runs along line 1 all the time. Four short texts take turns
 * over the map. Without WebGL, with reduced motion or Save-Data: the still frame and the first text only.
 */

type Lang = 'vi' | 'en';
type LngLat = [number, number];
interface CityData {
  routes: { d: number; t: number; g: LngLat[] }[];
  metro: { ref: string; c: string; g: LngLat[] }[];
  stops: { n: string; p: LngLat; l: string[] }[];
}
const C = city as unknown as CityData;
const STILL = './map-still.webp';
// line 1 in its signed colour (OSM), so it never reads as the coral HLSG route
const L1 = '#1f8fe0';
const L2 = '#f59e0b';

/* camera keyframes along the scroll (0 → 1) */
const KEYS: { at: number; c: LngLat; z: number; p: number; b: number }[] = [
  { at: 0, c: [106.6985, 10.7722], z: 15.7, p: 62, b: -28 },
  { at: 0.3, c: [106.7075, 10.7835], z: 14.6, p: 58, b: 18 },
  { at: 0.48, c: [106.7205, 10.7925], z: 15.4, p: 66, b: 64 },
  { at: 0.68, c: [106.652, 10.7935], z: 14.3, p: 56, b: -35 },
  { at: 1, c: [106.7, 10.8], z: 12.2, p: 44, b: 5 },
];
/* metro line 2 works along Cách Mạng Tháng 8 (press: barriers at Phạm Văn Bạch, Bà Quẹo, Lê Thị Riêng), on the drawn line */
const WORKS: LngLat[] = [
  [106.63217, 10.81549],
  [106.64143, 10.79928],
  [106.66668, 10.78577],
];

const T = {
  beats: {
    vi: [
      { k: 'HLSG · Hết Lạc Sài Gòn', h: ['Biết đường', 'trước khi đi.'] },
      { k: 'Chợ Bến Thành → Landmark 81', h: ['Ba phương án,', 'một đường thoáng.'] },
      { k: 'Metro số 2 đang thi công', h: ['Rào chắn ở đâu,', 'bản đồ biết.'] },
      { k: 'TP. Hồ Chí Minh', h: ['Cả thành phố,', 'một bản đồ.'] },
    ],
    en: [
      { k: 'HLSG · HCMC Line Smart Guide', h: ['Know the road', 'before you go.'] },
      { k: 'Bến Thành Market → Landmark 81', h: ['Three options,', 'one clear road.'] },
      { k: 'Metro line 2 under construction', h: ['Where the barriers are,', 'the map knows.'] },
      { k: 'Ho Chi Minh City', h: ['One city,', 'one map.'] },
    ],
  },
  sub: {
    vi: [
      'Bản đồ giao thông TP. HCM cho mùa thi công metro: rào chắn ở đâu, đoạn nào sắp kẹt, đi đường nào cho nhanh.',
      `Tuyến thật do HLSG tính: ${(C.routes[0].d / 1000).toFixed(1).replace('.', ',')} km qua Tôn Đức Thắng, khoảng ${Math.round(C.routes[0].t / 60)} phút; hai tuyến khác sẵn sàng khi đường này đông.`,
      'Đoạn đang rào vì thi công được đánh dấu trên bản đồ, tìm đường tự vòng qua.',
      'Metro số 1 Bến Thành – Suối Tiên, 168 tuyến xe buýt, hơn 180 nghìn địa điểm.',
    ],
    en: [
      'A Ho Chi Minh City traffic map for the metro years: where the barriers are, what is about to jam, which way is quicker.',
      `A real HLSG route: ${(C.routes[0].d / 1000).toFixed(1)} km via Tôn Đức Thắng, about ${Math.round(C.routes[0].t / 60)} minutes; two more ready when this one fills up.`,
      'Stretches fenced off for construction are on the map, and routing goes around them.',
      'Metro line 1 Bến Thành – Suối Tiên, 168 bus routes, more than 180,000 places.',
    ],
  },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  how: { vi: 'Xem cách hoạt động', en: 'See how it works' },
  scroll: { vi: 'Cuộn để bay qua thành phố', en: 'Scroll to fly over the city' },
  labels: {
    vi: { bt: 'Chợ Bến Thành', lm: 'Landmark 81', river: 'Sông Sài Gòn', st: 'Suối Tiên', works: 'Rào chắn metro số 2' },
    en: { bt: 'Bến Thành Market', lm: 'Landmark 81', river: 'Saigon River', st: 'Suối Tiên', works: 'Metro line 2 barriers' },
  },
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** camera at scroll progress p, between the two keyframes around it */
function cameraAt(p: number) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].at) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = smooth(clamp((p - a.at) / (b.at - a.at)));
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    center: [mix(a.c[0], b.c[0]), mix(a.c[1], b.c[1])] as LngLat,
    zoom: mix(a.z, b.z),
    pitch: mix(a.p, b.p),
    bearing: mix(a.b, b.b),
  };
}
/** cumulative lengths of a polyline, for walking along it */
function measure(g: LngLat[]) {
  const acc = [0];
  for (let i = 1; i < g.length; i++) acc.push(acc[i - 1] + Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]));
  return acc;
}
function pointAt(g: LngLat[], acc: number[], f: number): LngLat {
  const d = f * acc[acc.length - 1];
  let i = 1;
  while (i < acc.length - 1 && acc[i] < d) i++;
  const t = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
  return [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * t, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * t];
}
function sliceTo(g: LngLat[], acc: number[], f: number): LngLat[] {
  if (f <= 0) return [g[0], g[0]];
  const d = f * acc[acc.length - 1];
  const out = g.filter((_, i) => acc[i] <= d);
  out.push(pointAt(g, acc, f));
  return out;
}
const line = (g: LngLat[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: g } });
const fc = (features: object[]) => ({ type: 'FeatureCollection' as const, features }) as GeoJSON.FeatureCollection;

/** the night style: OpenFreeMap vector tiles, water, parks, roads by class and buildings extruded from their heights */
const STYLE = {
  version: 8 as const,
  sources: { omt: { type: 'vector' as const, url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'bg', type: 'background' as const, paint: { 'background-color': '#080a0d' } },
    { id: 'water', type: 'fill' as const, source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0c1c2a' } },
    { id: 'park', type: 'fill' as const, source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#0b1511' } },
    {
      id: 'minor',
      type: 'line' as const,
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary', 'street']]],
      paint: { 'line-color': '#171d25', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.3, 16, 3] },
    },
    {
      id: 'major',
      type: 'line' as const,
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'trunk', 'motorway']]],
      paint: { 'line-color': '#27303c', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 16, 7] },
    },
    {
      id: 'bld',
      type: 'fill-extrusion' as const,
      source: 'omt',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 8],
          0,
          '#131820',
          40,
          '#1b2230',
          150,
          '#2c3a4e',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.94,
      },
    },
    // flat footprints, for devices too slow for the extruded ones
    {
      id: 'bld-flat',
      type: 'fill' as const,
      source: 'omt',
      'source-layer': 'building',
      minzoom: 13,
      layout: { visibility: 'none' as const },
      paint: { 'fill-color': '#1a212b' },
    },
  ],
};

function canRun() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (c?.saveData) return false;
  try {
    const cv = document.createElement('canvas');
    return !!(cv.getContext('webgl2') || cv.getContext('webgl'));
  } catch {
    return false;
  }
}

/* which text is on: each owns a window of the scroll, with a short cross-fade at both ends */
const WINDOWS = [
  [-1, 0.2],
  [0.26, 0.5],
  [0.56, 0.76],
  [0.84, 2],
];
const fadeAt = (i: number, p: number) => clamp(Math.min((p - WINDOWS[i][0]) / 0.06, (WINDOWS[i][1] - p) / 0.06));

export function MapHero({ lang, actions }: { lang: Lang; actions: (sub: ReactNode) => ReactNode }) {
  const track = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const beatEls = useRef<(HTMLDivElement | null)[]>([]);
  const legend = useRef<HTMLUListElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const [live] = useState(canRun);
  const [ready, setReady] = useState(false);
  // the device could not keep up: the map is gone and the still frame shows
  const [off, setOff] = useState(false);
  const pRef = useRef(0);

  // the texts, the legend and the hint follow the scroll by writing their styles directly (no React render per frame)
  const paint = (p: number) => {
    beatEls.current.forEach((el, i) => {
      if (!el) return;
      const o = fadeAt(i, p);
      el.style.opacity = String(o);
      el.style.translate = `0 ${((1 - o) * 18).toFixed(1)}px`;
      el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      el.setAttribute('aria-hidden', String(o < 0.5));
    });
    if (legend.current) legend.current.style.opacity = String(clamp(p * 6));
    if (hint.current) hint.current.style.opacity = String(1 - clamp(p * 8));
  };

  // scroll progress through the track, eased toward the target; the loop sleeps once it arrives
  useEffect(() => {
    const el = track.current;
    if (!el || !live) return;
    let raf = 0;
    let target = 0;
    const read = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp(-r.top / span) : 0;
    };
    const frame = () => {
      raf = 0;
      const cur = pRef.current + (target - pRef.current) * 0.14;
      pRef.current = Math.abs(target - cur) < 0.0004 ? target : cur;
      paint(pRef.current);
      if (pRef.current !== target) raf = requestAnimationFrame(frame);
    };
    const on = () => {
      read();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
    // paint only touches refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  // the map: loaded after the first paint, asleep while the section is off screen. It is redrawn only when something
  // changed: every frame while the camera moves, otherwise only for the train and the works pulse at a low rate.
  useEffect(() => {
    if (!live || !box.current) return;
    let dead = false;
    let map: MLMap | null = null;
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    const phone = window.innerWidth < 760;
    const idleStep = phone ? 100 : 60; // ms between redraws while the camera stands still
    const l1 = C.metro[0].g;
    const l1acc = measure(l1);
    const routes = C.routes.map((r) => ({ g: r.g, acc: measure(r.g) }));
    let lastDraw = -1;
    let lastP = -1;
    let lastBeat = 0;
    // adaptive quality: frame time is watched while the camera moves; a device that cannot keep up first gets flat
    // buildings at pixel ratio 1, and if that is still too slow the map stops and the still frame stays
    let lastFrame = 0;
    let ema = 16; // smoothed frame time while moving, ms
    let slowSince = 0;
    let level = 0;
    let lastRoute = 0;
    const degrade = () => {
      if (!map) return;
      level++;
      slowSince = 0;
      ema = 16;
      if (level === 1) {
        map.setLayoutProperty('bld', 'visibility', 'none');
        map.setLayoutProperty('bld-flat', 'visibility', 'visible');
        map.setPixelRatio(1);
      } else {
        dead = true;
        setOff(true);
        cancelAnimationFrame(raf);
        map.remove();
        map = null;
      }
    };
    function tick(now: number) {
      raf = 0;
      if (!map || !visible) return;
      const pr = pRef.current;
      const moving = pr !== lastP;
      if (moving && lastFrame) {
        // under ~25 fps for 1.2 s of movement: one step down
        ema = ema * 0.9 + Math.min(now - lastFrame, 400) * 0.1;
        if (ema > 40) {
          slowSince ||= now;
          if (now - slowSince > 1200) return degrade();
        } else slowSince = 0;
      }
      lastFrame = moving ? now : 0;
      if (moving || now - lastBeat >= idleStep) {
        if (moving) {
          lastP = pr;
          map.jumpTo(cameraAt(pr));
          // the routes draw in between 8 % and 40 % of the scroll, the main one first
          const draw = Math.round(clamp((pr - 0.08) / 0.32) * 300) / 300;
          // at most ~12 route updates a second: each one is re-cut by the worker
          if (draw !== lastDraw && (now - lastRoute > 80 || draw === 0 || draw === 1)) {
            lastRoute = now;
            lastDraw = draw;
            (map.getSource('route') as GeoJSONSource | undefined)?.setData(fc([line(sliceTo(routes[0].g, routes[0].acc, draw))]));
            (map.getSource('alts') as GeoJSONSource | undefined)?.setData(
              fc(routes.slice(1).map((r) => line(sliceTo(r.g, r.acc, clamp(draw * 1.25 - 0.25))))),
            );
          }
        }
        lastBeat = now;
        // the train: one trip Bến Thành → Suối Tiên every 40 s; the works pulse
        (map.getSource('train') as GeoJSONSource | undefined)?.setData(
          fc([{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: pointAt(l1, l1acc, (now / 40000) % 1) } }]),
        );
        map.setPaintProperty('works', 'circle-radius', 9 + Math.sin(now / 320) * 3);
      }
      raf = requestAnimationFrame(tick);
    }
    // the map starts once the browser is idle after the first paint, so it never competes with the text and the still
    const idle = (cb: () => void) =>
      typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 300);
    const start = async () => {
      const [ml, worker] = await Promise.all([
        import('maplibre-gl'),
        // MapLibre 6 runs its tile work in a module worker, bundled by Vite and handed over explicitly (as on the map)
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
        import('maplibre-gl/dist/maplibre-gl.css'),
      ]);
      ml.setWorkerUrl(worker.default);
      if (dead || !box.current) return;
      const m = new ml.Map({
        container: box.current,
        style: STYLE as never,
        ...cameraAt(pRef.current),
        interactive: false,
        attributionControl: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.75),
        fadeDuration: 0,
        refreshExpiredTiles: false,
        maxTileCacheSize: 120,
      });
      map = m;
      m.on('error', (e) => console.warn('[map]', e.error?.message));
      m.on('load', () => {
        if (!map) return;
        const add = (id: string, data: GeoJSON.FeatureCollection) => map!.addSource(id, { type: 'geojson', data });
        add('metro', fc(C.metro.map((m) => ({ ...line(m.g), properties: { ref: m.ref } }))));
        add('stations', fc(C.stops.map((s) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: s.p } }))));
        add('alts', fc([]));
        add('route', fc([]));
        add('train', fc([]));
        add('works', fc(WORKS.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }))));
        const colour = ['match', ['get', 'ref'], 'L1', L1, L2];
        map.addLayer({
          id: 'metro-glow',
          type: 'line',
          source: 'metro',
          paint: { 'line-color': colour as never, 'line-width': 9, 'line-blur': 6, 'line-opacity': 0.4 },
        });
        map.addLayer({
          id: 'metro',
          type: 'line',
          source: 'metro',
          paint: { 'line-color': colour as never, 'line-width': 2.6 },
          layout: { 'line-cap': 'round', 'line-join': 'round' },
        });
        map.addLayer({
          id: 'stations',
          type: 'circle',
          source: 'stations',
          paint: { 'circle-radius': 3.4, 'circle-color': '#0b0d10', 'circle-stroke-color': '#f4f1ea', 'circle-stroke-width': 1.6 },
        });
        map.addLayer({
          id: 'alts',
          type: 'line',
          source: 'alts',
          paint: { 'line-color': '#9fb3c8', 'line-width': 3, 'line-opacity': 0.55 },
          layout: { 'line-cap': 'round', 'line-join': 'round' },
        });
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          paint: { 'line-color': '#f0533c', 'line-width': 16, 'line-blur': 10, 'line-opacity': 0.5 },
        });
        map.addLayer({
          id: 'route',
          type: 'line',
          source: 'route',
          paint: { 'line-color': '#ff6a52', 'line-width': 5 },
          layout: { 'line-cap': 'round', 'line-join': 'round' },
        });
        map.addLayer({
          id: 'works',
          type: 'circle',
          source: 'works',
          paint: { 'circle-radius': 9, 'circle-color': L2, 'circle-opacity': 0.25, 'circle-stroke-color': L2, 'circle-stroke-width': 2 },
        });
        map.addLayer({
          id: 'train-glow',
          type: 'circle',
          source: 'train',
          paint: { 'circle-radius': 14, 'circle-color': L1, 'circle-blur': 1, 'circle-opacity': 0.8 },
        });
        map.addLayer({ id: 'train', type: 'circle', source: 'train', paint: { 'circle-radius': 4.5, 'circle-color': '#fff' } });
        // shown once the first tiles are drawn (the train keeps it busy, so it is never idle)
        const shown = () => {
          if (dead || !map?.areTilesLoaded()) return;
          setReady(true);
          map.off('render', shown);
        };
        map.on('render', shown);
        io.observe(box.current!);
        raf = requestAnimationFrame(tick);
      });
    };
    idle(() =>
      start().catch(() => {
        /* no map: the still frame stays */
      }),
    );
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      map?.remove();
    };
  }, [live]);

  const beats = T.beats[lang];
  const lab = T.labels[lang];
  // the first frame: written once here, then kept by paint()
  const first = (i: number) => {
    const o = live ? fadeAt(i, pRef.current) : i === 0 ? 1 : 0;
    return { opacity: o, translate: `0 ${(1 - o) * 18}px`, visibility: o < 0.01 ? 'hidden' : 'visible' } as CSSProperties;
  };
  return (
    <section ref={track} className={`mhero ${live ? '' : 'mhero--still'}`} id="san-pham" data-dark>
      <div className="mhero__stage">
        <img className="mhero__still" src={STILL} alt="" aria-hidden="true" fetchPriority="high" />
        {live && <div ref={box} className={`mhero__map ${ready && !off ? 'is-ready' : ''}`} aria-hidden="true" />}
        <div className="mhero__shade" aria-hidden="true" />
        {live && (
          <ul ref={legend} className="mhero__legend" aria-hidden="true" style={{ opacity: clamp(pRef.current * 6) }}>
            <li>
              <i style={{ background: '#ff6a52' }} /> HLSG
            </li>
            <li>
              <i style={{ background: '#9fb3c8' }} /> {lang === 'vi' ? 'Tuyến khác' : 'Alternatives'}
            </li>
            <li>
              <i style={{ background: L1 }} /> Metro 1
            </li>
            <li>
              <i style={{ background: L2 }} /> {lab.works}
            </li>
          </ul>
        )}
        <div className="mhero__copy">
          {beats.map((b, i) => {
            const Tag = i === 0 ? 'h1' : 'h2';
            return (
              <div
                key={i}
                ref={(el) => {
                  beatEls.current[i] = el;
                }}
                className={`beat ${i === 0 ? 'beat--first' : ''}`}
                style={first(i)}
                aria-hidden={i !== 0}
              >
                <p className="beat__k">{b.k}</p>
                <Tag className="beat__h">
                  <span>{b.h[0]}</span>
                  <span className="hl">{b.h[1]}</span>
                </Tag>
                <p className="beat__sub">{T.sub[lang][i]}</p>
                {(i === 0 || i === 3) && actions(i === 0 ? T.how[lang] : null)}
              </div>
            );
          })}
        </div>
        {live && (
          <p ref={hint} className="mhero__hint" aria-hidden="true">
            {T.scroll[lang]}
            <span />
          </p>
        )}
      </div>
    </section>
  );
}
