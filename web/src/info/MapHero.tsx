import { Fragment, memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import data from './scenes.json';
import city from './city.json';
import { Decode } from './Decode';
import { firstScene } from './signals';

/*
 * The /info opening, "Saigon in chapters" (after the MotionSites "Stratum" hero): one screen inside a hairline frame with
 * cut corners. Four views of Saigon at night as a 3D map, pre-rendered by web/scripts/render-info-scenes.mjs (one set for
 * landscape, one for portrait screens), are the chapters: Bến Thành, the HLSG route, metro line 2, the city. A rail on
 * the left picks one; they also advance on their own every 8 s while the opening is on screen. A chapter change wipes
 * the new view in from the rail's side behind a coral edge of light, while the headline's words drop out of their slots
 * and the new ones rise in, one after another, and the labels decode. On each view, in its own pixels: the real HLSG
 * route with lights running along it, two trains on metro line 1 and its pulsing stations, work lights along line 2
 * and its works, place labels; the view drifts slowly and, on a desktop, leans towards the pointer. Leaving it, the
 * view sinks slower than the page and the words lift away (CSS scroll-driven where the browser has it). Only
 * transform, opacity and the wipe's rectangular clip animate, and no map tile ever loads.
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
const PLAY_MS = 8000;
const WIPE_MS = 1000;

const T = {
  rail: {
    vi: ['Bến Thành', 'Tuyến HLSG', 'Metro số 2', 'Thành phố'],
    en: ['Ben Thanh', 'HLSG route', 'Metro line 2', 'The city'],
  },
  head: {
    vi: [
      ['Biết đường', 'trước khi đi.'],
      ['Ba phương án,', 'một đường thoáng.'],
      ['Rào chắn ở đâu,', 'bản đồ biết.'],
      ['Cả thành phố,', 'một bản đồ.'],
    ],
    en: [
      ['Know the road', 'before you go.'],
      ['Three options,', 'one clear road.'],
      ['Where the barriers are,', 'the map knows.'],
      ['One city,', 'one map.'],
    ],
  },
  sub: {
    vi: [
      'Bản đồ giao thông TP. HCM cho mùa thi công metro: rào chắn ở đâu, đoạn nào sắp kẹt, đi đường nào cho nhanh.',
      `Tuyến thật do HLSG tính: ${(ROUTE.d / 1000).toFixed(1).replace('.', ',')} km qua Tôn Đức Thắng, khoảng ${Math.round(ROUTE.t / 60)} phút; hai tuyến khác sẵn sàng khi đường này đông.`,
      'Đoạn đang rào vì thi công metro số 2 trên Cách Mạng Tháng 8 được đánh dấu trên bản đồ, tìm đường tự vòng qua.',
      'Metro số 1 Bến Thành – Suối Tiên, 168 tuyến xe buýt, hơn 180 nghìn địa điểm, dự đoán cho từng con đường.',
    ],
    en: [
      'A Ho Chi Minh City traffic map for the metro years: where the barriers are, what is about to jam, which way is quicker.',
      `A real HLSG route: ${(ROUTE.d / 1000).toFixed(1)} km via Tôn Đức Thắng, about ${Math.round(ROUTE.t / 60)} minutes; two more ready when this one fills up.`,
      'Stretches fenced off for metro line 2 along Cách Mạng Tháng 8 are on the map, and routing goes around them.',
      'Metro line 1 Bến Thành – Suối Tiên, 168 bus routes, more than 180,000 places, a forecast for every road.',
    ],
  },
  live: { vi: 'Dự đoán · không phải camera', en: 'A forecast · not a camera' },
  more: { vi: 'Cuộn để xem thêm', en: 'Scroll for more' },
  group: { vi: 'Nhóm 8', en: 'Group 8' },
  chapters: { vi: 'Chương', en: 'Chapters' },
  labels: {
    vi: { bt: 'Chợ Bến Thành', lm: 'Landmark 81', works: 'Rào chắn metro số 2', st: 'Suối Tiên' },
    en: { bt: 'Bến Thành Market', lm: 'Landmark 81', works: 'Metro line 2 barriers', st: 'Suối Tiên' },
  } as Record<Lang, Record<string, string>>,
};

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const kindOf = (): Kind => (window.innerWidth / window.innerHeight < 0.85 ? 'port' : 'land');

/**
 * One view of Saigon with everything drawn on it. Memoised: a chapter change only switches the classes of the views
 * around it (MapHero), never re-renders the hundred-odd lights, stations and labels inside.
 */
const SceneView = memo(function SceneView({
  s,
  i,
  kind,
  scale,
  show,
  lab,
  onFirst,
}: {
  s: Scene;
  i: number;
  kind: Kind;
  scale: number;
  show: boolean;
  lab: Record<string, string>;
  onFirst: () => void;
}) {
  const v = s[kind];
  const [W, H] = D.sizes[kind];
  return (
    // a slow drift of the camera while the view is on screen (CSS transform only)
    <div className="scn__drift">
      <div className="scn__box" style={{ width: W, height: H, '--s': scale } as CSSProperties}>
        {show && (
          <img
            src={v.img}
            alt=""
            width={W}
            height={H}
            decoding="async"
            fetchPriority={i === 0 ? 'high' : 'low'}
            // decoded ahead, so a view never stalls the frame it first appears in
            onLoad={(e) => {
              const done = e.currentTarget.decode().catch(() => {});
              if (i === 0) {
                void done.then(() => firstScene.mark());
                onFirst();
              }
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
          v.works.map(([x, y], w) => <span key={w} className="scn__works" style={{ left: x, top: y, '--w': w } as CSSProperties} />)}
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
        {/* place labels, except where the chapter's words sit (centre, lower half) */}
        {v.labels
          .filter(([, [x, y]]) => !(x > W * 0.26 && x < W * 0.74 && y > H * 0.36))
          .map(([k, [x, y]]) => (
            <span key={k} className={`scn__label scn__label--${k}`} style={{ left: x, top: y }}>
              {lab[k]}
            </span>
          ))}
      </div>
    </div>
  );
});

export function MapHero({
  lang,
  actions,
  ready = true,
  zoom = false,
}: {
  lang: Lang;
  actions: (sub: ReactNode) => ReactNode;
  /** false while the opening still covers the page: the entrance waits for it */
  ready?: boolean;
  /** the camera comes in through the clock face (after the opening) */
  zoom?: boolean;
}) {
  const stage = useRef<HTMLElement>(null);
  const views = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>(kindOf);
  const [scale, setScale] = useState(1);
  const [ch, setCh] = useState(0); // the chapter on screen
  const [prev, setPrev] = useState<number | null>(null); // the chapter being wiped away
  const [wipe, setWipe] = useState(0);
  const [copy, setCopy] = useState(0); // the chapter whose words are shown (changes mid-swap)
  const [swapping, setSwapping] = useState(false);
  const [later, setLater] = useState(false); // the other three pictures load after the first
  const [reduced] = useState(still);
  const heldUntil = useRef(0); // a chapter picked by hand holds for a while before the auto-play resumes
  const swapTimer = useRef(0);
  const prevTimer = useRef(0);
  const chRef = useRef(0);
  const firstCopy = useRef(true); // the first headline rises with the entrance; later ones right away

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

  const go = (i: number) => {
    if (i === chRef.current) return;
    const from = chRef.current;
    chRef.current = i;
    setCh(i);
    window.clearTimeout(swapTimer.current);
    window.clearTimeout(prevTimer.current);
    if (reduced) {
      firstCopy.current = false;
      return setCopy(i);
    }
    // the old view stays under the new one until the wipe has crossed the screen
    setPrev(from);
    setWipe((w) => w + 1);
    prevTimer.current = window.setTimeout(() => setPrev(null), WIPE_MS + 120);
    setSwapping(true);
    swapTimer.current = window.setTimeout(() => {
      firstCopy.current = false;
      setCopy(i);
      setSwapping(false);
    }, 420);
  };

  // auto-play: the next chapter every 8 s while the opening is on screen and the tab is visible
  useEffect(() => {
    if (reduced || !stage.current || !ready) return;
    let visible = true;
    const el = stage.current;
    // off screen, every animation of the opening pauses (class .is-away), and the auto-play waits
    const io = new IntersectionObserver(
      (e) => {
        visible = e[0].isIntersecting;
        el.classList.toggle('is-away', !e[0].isIntersecting);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    const t = window.setInterval(() => {
      if (!visible || document.hidden || Date.now() < heldUntil.current) return;
      go((chRef.current + 1) % D.scenes.length);
    }, PLAY_MS);
    return () => {
      io.disconnect();
      window.clearInterval(t);
    };
    // go only uses refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, ready]);

  // desktop: the map leans a little away from the pointer (one transform on the views, eased; asleep when still)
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
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.05) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * -24;
      ty = (e.clientY / window.innerHeight - 0.5) * -16;
      if (!raf) raf = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
    };
  }, [reduced]);

  const onFirst = useRef(() => setLater(true)).current;
  const pick = (i: number) => {
    heldUntil.current = Date.now() + 20000;
    if (i !== ch) go(i);
  };
  const lab = T.labels[lang];
  const head = T.head[lang][copy];
  return (
    <section ref={stage} className={`ch ${!reduced && ready ? 'ch--anim' : ''}`} id="san-pham" data-dark>
      <div className="ch__stage">
        <div className={`ch__zoom ${zoom ? 'is-zoom' : ''}`}>
          <div ref={views} className="mhero__views" aria-hidden="true">
            {D.scenes.map((s, i) => (
              <div
                key={s.id + kind}
                className={`scn ${i === ch ? 'is-on' : ''} ${i === prev ? 'is-prev' : ''} ${i === ch && prev !== null ? 'is-wipe' : ''}`}
              >
                <SceneView s={s} i={i} kind={kind} scale={scale} show={i === 0 || later} lab={lab} onFirst={onFirst} />
              </div>
            ))}
          </div>
        </div>
        <div className="ch__shade" aria-hidden="true" />
      </div>

      {/* the edge of light that leads a chapter change across the screen */}
      {prev !== null && (
        <div className="ch__edge" key={wipe} aria-hidden="true">
          <i />
        </div>
      )}

      {/* the frame: hairlines with cut corners, drawn in on arrival */}
      <div className="chf" aria-hidden="true">
        <i className="chf__t" />
        <i className="chf__r" />
        <i className="chf__b" />
        <i className="chf__l" />
        <i className="chf__c chf__c--tl" />
        <i className="chf__c chf__c--tr" />
        <i className="chf__c chf__c--br" />
        <i className="chf__c chf__c--bl" />
      </div>

      {/* the chapters */}
      <nav className="rail" aria-label={T.chapters[lang]}>
        <ol>
          {T.rail[lang].map((name, i) => (
            <li key={i}>
              <button
                type="button"
                className={i === ch ? 'is-on' : ''}
                aria-current={i === ch ? 'true' : undefined}
                onClick={() => pick(i)}
              >
                <span className="rail__n">{String(i + 1).padStart(2, '0')}</span>
                <Decode text={name.toUpperCase()} />
                {!reduced && ready && <span className="rail__bar" key={`${ch}-${i}`} />}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className={`ch__copy ${swapping ? 'is-swapping' : ''}`}>
        {/* each word rises out of its own slot, one after another */}
        <h1 className={`ch__h ${firstCopy.current ? 'ch__h--first' : ''}`} aria-label={T.head[lang][0].join(' ')}>
          {head.map((row, r) => (
            <span className={`ch__row ${r === 1 ? 'ch__row--hl' : ''}`} key={`${copy}-${lang}-${r}`}>
              {row.split(' ').map((w, k, all) => (
                <Fragment key={k}>
                  <span className="ch__w">
                    <span style={{ '--k': k + r * 2 } as CSSProperties}>{w}</span>
                  </span>
                  {k < all.length - 1 && ' '}
                </Fragment>
              ))}
            </span>
          ))}
        </h1>
        <p className="ch__sub">{T.sub[lang][copy]}</p>
        {actions(null)}
      </div>

      {/* the dock: status, scroll on, the group */}
      <div className="dock">
        <span className="dock__cell dock__live">
          <i aria-hidden="true" />
          <Decode text={T.live[lang].toUpperCase()} />
        </span>
        <a className="dock__cell dock__more" href="#so-lieu">
          <Decode text={T.more[lang].toUpperCase()} />
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
            <path d="M2 2.5 6 6l4-3.5M2 6.5 6 10l4-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </a>
        <a className="dock__cell dock__group" href="#nhom">
          <Decode text={T.group[lang].toUpperCase()} />
        </a>
      </div>
    </section>
  );
}
