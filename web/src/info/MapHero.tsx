import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import data from './scenes.json';
import city from './city.json';

/*
 * The /info opening: Saigon at night as a 3D map, in four views pre-rendered by web/scripts/render-info-scenes.mjs
 * (MapLibre on OpenFreeMap tiles, buildings extruded, metro lines baked in), one set for landscape and one for portrait
 * screens. The section is a tall track with a sticky stage; the scroll cross-fades the views and pushes the camera in by
 * scaling them – only transform and opacity change, so it runs at 60 fps on any phone and no map tile ever loads while
 * scrolling. On top, in the pixels of each picture: the real HLSG route (fading in when its view arrives), a train running
 * both ways along metro line 1 and its stations pulse, lights run along the route, work lights crawl along line 2 and
 * its works pulse, a light sweeps over the map now and then, and on a desktop the map leans towards the pointer; each
 * view drifts slowly while it is on screen. Four short texts take turns over it.
 */

type Lang = 'vi' | 'en';
type Kind = 'land' | 'port';
interface View {
  img: string;
  routes: string[];
  l1: string;
  l2: string;
  stations: [number, number][];
  works: [number, number][];
  labels: [string, [number, number]][];
}
interface Scene {
  id: string;
  land: View;
  port: View;
}
const D = data as unknown as { sizes: Record<Kind, [number, number]>; scenes: Scene[] };
const ROUTE = (city as unknown as { routes: { d: number; t: number }[] }).routes[0];
// metro line colours of the progress panel and the maps (server/src/metro-projects.ts)
const L1 = '#c026d3';
const L2 = '#8b5cf6'; // line 2's violet (#6d28d9), lightened to read on the night map

/* each view owns a window of the scroll; neighbours overlap a little and cross-fade */
const WINDOWS = [
  [-1, 0.25],
  [0.23, 0.53],
  [0.51, 0.79],
  [0.77, 2],
];
/* each text owns a narrower window inside its view */
const TEXTS = [
  [-1, 0.2],
  [0.27, 0.49],
  [0.55, 0.75],
  [0.81, 2],
];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fade = (w: number[], p: number, edge: number) => clamp(Math.min((p - w[0]) / edge, (w[1] - p) / edge));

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
      `Tuyến thật do HLSG tính: ${(ROUTE.d / 1000).toFixed(1).replace('.', ',')} km qua Tôn Đức Thắng, khoảng ${Math.round(ROUTE.t / 60)} phút; hai tuyến khác sẵn sàng khi đường này đông.`,
      'Đoạn đang rào vì thi công được đánh dấu trên bản đồ, tìm đường tự vòng qua.',
      'Metro số 1 Bến Thành – Suối Tiên, 168 tuyến xe buýt, hơn 180 nghìn địa điểm.',
    ],
    en: [
      'A Ho Chi Minh City traffic map for the metro years: where the barriers are, what is about to jam, which way is quicker.',
      `A real HLSG route: ${(ROUTE.d / 1000).toFixed(1)} km via Tôn Đức Thắng, about ${Math.round(ROUTE.t / 60)} minutes; two more ready when this one fills up.`,
      'Stretches fenced off for construction are on the map, and routing goes around them.',
      'Metro line 1 Bến Thành – Suối Tiên, 168 bus routes, more than 180,000 places.',
    ],
  },
  how: { vi: 'Xem cách hoạt động', en: 'See how it works' },
  scroll: { vi: 'Cuộn để bay qua thành phố', en: 'Scroll to fly over the city' },
  labels: {
    vi: { bt: 'Chợ Bến Thành', lm: 'Landmark 81', works: 'Rào chắn metro số 2', st: 'Suối Tiên' },
    en: { bt: 'Bến Thành Market', lm: 'Landmark 81', works: 'Metro line 2 barriers', st: 'Suối Tiên' },
  } as Record<Lang, Record<string, string>>,
  legend: {
    vi: { alt: 'Tuyến khác', works: 'Rào chắn metro số 2' },
    en: { alt: 'Alternatives', works: 'Metro line 2 barriers' },
  },
};

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const kindOf = (): Kind => (window.innerWidth / window.innerHeight < 0.85 ? 'port' : 'land');

export function MapHero({ lang, actions }: { lang: Lang; actions: (sub: ReactNode) => ReactNode }) {
  const track = useRef<HTMLElement>(null);
  const sceneEls = useRef<(HTMLDivElement | null)[]>([]);
  const beatEls = useRef<(HTMLDivElement | null)[]>([]);
  const legend = useRef<HTMLUListElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const [kind, setKind] = useState<Kind>(kindOf);
  const [scale, setScale] = useState(1);
  const [later, setLater] = useState(false); // the other three pictures load after the first
  const [reduced] = useState(still);
  const pRef = useRef(0);
  const onRef = useRef(0);
  const views = useRef<HTMLDivElement>(null);

  // desktop: the map leans a little towards the pointer (one transform on the views, eased; asleep when still)
  useEffect(() => {
    const el = views.current;
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    const step = () => {
      raf = 0;
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.05) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * -22;
      ty = (e.clientY / window.innerHeight - 0.5) * -14;
      if (!raf) raf = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
    };
  }, [reduced]);
  const [W, H] = D.sizes[kind];

  // the pictures cover the stage like object-fit: cover, at their own pixel size scaled by the GPU
  useEffect(() => {
    const fit = () => {
      const k = kindOf();
      setKind(k);
      const [w, h] = D.sizes[k];
      setScale(Math.max(window.innerWidth / w, window.innerHeight / h));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // the scroll: eased progress drives opacity and scale of the views and the texts; the loop sleeps once it arrives
  useEffect(() => {
    const el = track.current;
    if (!el || reduced) return;
    let raf = 0;
    let target = 0;
    const paint = (p: number) => {
      sceneEls.current.forEach((s, i) => {
        if (!s) return;
        // never below 0.001: a fully transparent layer is not drawn, so its picture would be rasterised the moment it shows
        const o = Math.max(0.001, fade(WINDOWS[i], p, 0.04));
        const local = clamp((p - WINDOWS[i][0]) / (WINDOWS[i][1] - WINDOWS[i][0]));
        s.style.opacity = String(o);
        s.style.transform = `scale(${(1.02 + local * 0.08).toFixed(4)})`;
      });
      beatEls.current.forEach((b, i) => {
        if (!b) return;
        const o = fade(TEXTS[i], p, 0.05);
        b.style.opacity = String(o);
        b.style.transform = `translate3d(0, ${((1 - o) * 18).toFixed(1)}px, 0)`;
        b.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        b.setAttribute('aria-hidden', String(o < 0.5));
      });
      if (legend.current) legend.current.style.opacity = String(clamp(p * 6));
      if (hint.current) hint.current.style.opacity = String(1 - clamp(p * 8));
      // the view in front draws its route and shows its labels: a class switched here, not a React render
      const front = WINDOWS.findIndex((w) => p < w[1] - 0.02);
      const next = front < 0 ? 3 : front;
      if (next !== onRef.current) {
        sceneEls.current[onRef.current]?.classList.remove('is-on');
        sceneEls.current[next]?.classList.add('is-on');
        onRef.current = next;
      }
    };
    const read = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp(-r.top / span) : 0;
    };
    const frame = () => {
      raf = 0;
      const cur = pRef.current + (target - pRef.current) * 0.16;
      pRef.current = Math.abs(target - cur) < 0.0003 ? target : cur;
      paint(pRef.current);
      if (pRef.current !== target) raf = requestAnimationFrame(frame);
    };
    const onScroll = () => {
      read();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    read();
    pRef.current = target;
    paint(target);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced, kind]);

  const beats = T.beats[lang];
  const lab = T.labels[lang];
  const scenes = reduced ? D.scenes.slice(0, 1) : D.scenes;
  return (
    <section ref={track} className={`mhero ${reduced ? 'mhero--still' : ''}`} id="san-pham" data-dark>
      <div className="mhero__stage">
        <div ref={views} className="mhero__views" aria-hidden="true">
          {scenes.map((s, i) => {
            const v = s[kind];
            return (
              <div
                key={s.id + kind}
                ref={(el) => {
                  sceneEls.current[i] = el;
                }}
                className={`scn ${i === onRef.current ? 'is-on' : ''}`}
                style={i === 0 ? undefined : { opacity: 0.001 }}
              >
                {/* a slow drift of the camera while the view is on screen (CSS transform only) */}
                <div className="scn__drift">
                  <div className="scn__box" style={{ width: W, height: H, '--s': scale } as CSSProperties}>
                    {(i === 0 || later) && (
                      <img
                        src={v.img}
                        alt=""
                        width={W}
                        height={H}
                        decoding="async"
                        fetchPriority={i === 0 ? 'high' : 'low'}
                        // decoded ahead, so a view never stalls the frame it first appears in
                        onLoad={(e) => {
                          e.currentTarget.decode().catch(() => {});
                          if (i === 0) setLater(true);
                        }}
                      />
                    )}
                    <svg className="scn__ink" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
                      {(s.id === 'route' || s.id === 'city') &&
                        v.routes
                          .map((d, r) => <path key={r} d={d} className={r === 0 ? 'scn__route' : 'scn__alt'} />)
                          // the glow: a wide soft stroke under the main route (a blur filter would repaint on every frame)
                          .concat(<path key="glow" d={v.routes[0]} className="scn__route scn__route--glow" />)
                          .reverse()}
                    </svg>
                    {s.id === 'works' &&
                      v.works.map(([x, y], w) => (
                        <span key={w} className="scn__works" style={{ left: x, top: y, '--w': w } as CSSProperties} />
                      ))}
                    {/* metro line 1: two trains running opposite ways, the stations pulsing one after another */}
                    {s.id !== 'works' && (
                      <>
                        <span className="scn__train" style={{ offsetPath: `path('${v.l1}')` }} />
                        <span className="scn__train scn__train--back" style={{ offsetPath: `path('${v.l1}')` }} />
                      </>
                    )}
                    {v.stations
                      .filter(([x, y]) => x > -20 && y > -20 && x < W + 20 && y < H + 20)
                      .map(([x, y], k) => (
                        <span key={`st${k}`} className="scn__station" style={{ left: x, top: y, '--k': k } as CSSProperties} />
                      ))}
                    {/* metro line 2 being built: work lights crawling along it */}
                    {s.id !== 'route' &&
                      [0, 1, 2, 3, 4, 5].map((k) => (
                        <span
                          key={`l2${k}`}
                          className={`scn__spark ${k >= 3 ? 'scn__more' : ''}`}
                          style={{ offsetPath: `path('${v.l2}')`, animationDelay: `${-k * 3}s` } as CSSProperties}
                        />
                      ))}
                    {/* traffic on the HLSG route: lights running along it (CSS motion paths, moved by the compositor) */}
                    {(s.id === 'route' || s.id === 'city') &&
                      v.routes.flatMap((d, r) =>
                        (r === 0 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2]).map((k) => (
                          <span
                            key={`${r}-${k}`}
                            className={`scn__car ${r === 0 ? '' : 'scn__car--alt'} ${k >= (r === 0 ? 4 : 1) ? 'scn__more' : ''}`}
                            style={
                              {
                                offsetPath: `path('${d}')`,
                                animationDelay: `${-k * (r === 0 ? 1.3 : 4) - r * 1.7}s`,
                                animationDuration: `${r === 0 ? 8.8 + (k % 3) * 0.9 : 12 + k * 1.5}s`,
                              } as CSSProperties
                            }
                          />
                        )),
                      )}
                    {v.labels.map(([k, [x, y]]) => (
                      <span key={k} className={`scn__label scn__label--${k}`} style={{ left: x, top: y }}>
                        {lab[k]}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {/* a light sweeping over the map now and then, like a forecast being read (transform only) */}
        {!reduced && <div className="mhero__sweep" aria-hidden="true" />}
        <div className="mhero__shade" aria-hidden="true" />
        {!reduced && (
          <ul ref={legend} className="mhero__legend" aria-hidden="true" style={{ opacity: 0 }}>
            <li>
              <i style={{ background: '#ff6a52' }} /> HLSG
            </li>
            <li>
              <i style={{ background: '#9fb3c8' }} /> {T.legend[lang].alt}
            </li>
            <li>
              <i style={{ background: L1 }} /> Metro 1
            </li>
            <li>
              <i style={{ background: L2 }} /> {T.legend[lang].works}
            </li>
          </ul>
        )}
        <div className="mhero__copy">
          {beats.map((b, i) => {
            const Tag = i === 0 ? 'h1' : 'h2';
            if (reduced && i > 0) return null;
            return (
              <div
                key={i}
                ref={(el) => {
                  beatEls.current[i] = el;
                }}
                className={`beat ${i === 0 ? 'beat--first' : ''}`}
                style={i === 0 ? undefined : { opacity: 0, visibility: 'hidden' }}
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
        {!reduced && (
          <p ref={hint} className="mhero__hint" aria-hidden="true">
            {T.scroll[lang]}
            <span />
          </p>
        )}
      </div>
    </section>
  );
}
