import { useEffect, useRef, useState, type ReactNode } from 'react';

/*
 * HLSG product landing page (/gioi-thieu) – "Paper Atlas".
 * Warm paper, near-black ink, one coral route. The first screen is a scroll-scrubbed story told on a drawn city map
 * (inline SVG, a few kB – no video download): the route draws itself, a metro barrier appears and the route bends
 * around it, roads take their forecast colours, then the riders split over two routes. Four short panels cross-fade
 * over it. One rAF loop that sleeps whenever nothing moves; reduced motion gets the finished map and the panels in order.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
const APP = 'https://incident404.com/';
const REPO = 'https://gitlab.com/cttdung2620/TrackerRT';

const T = {
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  navCode: { vi: 'Mã nguồn', en: 'Source' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  themeDark: { vi: 'Nền tối', en: 'Dark theme' },
  langOther: { vi: 'English', en: 'Tiếng Việt' },
  p1Title: { vi: 'Tránh rào chắn metro, đi đâu cũng không lạc.', en: 'Dodge the metro works — never lose your way.' },
  p1Sub: {
    vi: 'HLSG – Hết Lạc Sài Gòn là bản đồ cho những năm thi công metro: biết chỗ nào đang rào, đoạn nào sắp kẹt, rồi chọn đường né. Miễn phí, không cần đăng nhập.',
    en: 'HLSG – HCMC Line Smart Guide is a map for the metro construction years: see what is fenced off and what is about to jam, then take the way around. Free, no sign-in.',
  },
  watch: { vi: 'Xem video prototype', en: 'Watch the prototype' },
  meetTeam: { vi: 'Gặp Nhóm 8', en: 'Meet Group 8' },
  scrollHint: { vi: 'Cuộn để xem HLSG dẫn đường', en: 'Scroll to see HLSG route you' },
  p2Title: { vi: 'Thấy rào chắn trước khi tới nơi.', en: 'See the barrier before you reach it.' },
  p2Sub: {
    vi: 'Đoạn đang rào vì thi công metro được đánh dấu trên bản đồ. Tìm đường tự vòng qua, tối đa 5 phương án cho mỗi chuyến.',
    en: 'Stretches fenced off for the metro works are marked on the map. Routing goes around them, with up to 5 options per trip.',
  },
  p3Title: { vi: 'Biết trước đoạn nào sắp kẹt.', en: 'Know which stretch is about to jam.' },
  p3Sub: {
    vi: 'Mỗi con đường được so với chính nó vào giờ này, từ lịch sử, TomTom và GPS ẩn danh. Đây là dự đoán cập nhật liên tục, không phải camera.',
    en: 'Every road is compared with its usual self at this hour, from history, TomTom and anonymous GPS. It is a forecast, updated continuously, not a camera feed.',
  },
  p4Title: { vi: 'Không dồn mọi người vào một đường.', en: 'Not everyone on the same road.' },
  p4Sub: {
    vi: 'Khi một tuyến sắp đông, HLSG gợi ý tuyến khác cho một phần người đi, để cả hai cùng thông.',
    en: 'When a route is about to fill up, HLSG sends part of the riders another way, so both keep moving.',
  },
  home: { vi: 'Nhà', en: 'Home' },
  campus: { vi: 'Trường', en: 'Campus' },
  barrier: { vi: 'Rào chắn metro', en: 'Metro works' },
  route1: { vi: 'Tuyến 1', en: 'Route 1' },
  route2: { vi: 'Tuyến 2', en: 'Route 2' },
  verifyTitle: { vi: 'Cảnh báo đã kiểm chứng, không phải tin đồn.', en: 'Verified alerts, not rumours.' },
  shotAlt: {
    vi: 'Bản đồ HLSG ở nền tối: mỗi đoạn đường tô xanh, vàng hoặc đỏ so với chính nó vào giờ này, tuyến metro số 1 và nút Báo cáo',
    en: 'The HLSG map in dark mode: each road coloured green, amber or red against its usual traffic at this hour, metro line 1 and the Report button',
  },
  shotCaption: { vi: 'Bản đồ HLSG thật, nền tối.', en: 'The real HLSG map, dark theme.' },
  endTitle: { vi: 'Mở bản đồ. Không cần đăng nhập.', en: 'Open the map. No sign-in.' },
  privacy: { vi: 'Quyền riêng tư', en: 'Privacy' },
  foot: { vi: 'Đồ án Kỹ năng mềm · Nhóm 8 · ĐH Khoa học Tự nhiên – ĐHQG-HCM', en: 'Soft Skills project · Group 8 · University of Science – VNU-HCM' },
} as const;
type TFn = (k: keyof typeof T) => string;

const STEPS = {
  vi: [
    ['Gửi kèm ảnh', 'Người đi đường báo rào chắn, ngập, tai nạn hay kẹt xe bằng ảnh chụp tại chỗ. Ảnh được xoá vị trí và thông tin máy.'],
    ['AI kiểm tra hai lượt', 'Hai lượt độc lập xem ảnh có đúng loại cảnh báo không, rồi đối chiếu tốc độ giao thông thực tế quanh đó.'],
    ['Cộng đồng và kiểm duyệt viên', 'Người đi qua xác nhận hoặc bác bỏ; trường hợp chưa chắc do kiểm duyệt viên quyết. Báo cáo giả không được đăng.'],
  ],
  en: [
    ['Sent with a photo', 'Riders report closures, floods, crashes or jams with a photo taken on the spot. Location and device data are stripped.'],
    ['Checked twice by AI', 'Two independent passes check the photo matches the alert, then compare it with real traffic speeds nearby.'],
    ['Community and moderators', 'People passing by confirm or reject it; unclear cases go to a moderator. Fake reports are never published.'],
  ],
} as const;
const FACTS = {
  vi: [
    ['180.000+', 'địa điểm tìm được, kể cả viết tắt và không dấu'],
    ['5', 'phương án tuyến cho mỗi chuyến, tự tránh rào chắn'],
    ['4', 'nền tảng: web, Android, iPhone, Wear OS'],
  ],
  en: [
    ['180,000+', 'places you can find, even abbreviated or without accents'],
    ['5', 'route options per trip, avoiding closures'],
    ['4', 'platforms: web, Android, iPhone, Wear OS'],
  ],
} as const;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

/* ---------- icons ---------- */
const ArrowUpRight = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7M8 7h9v9" />
  </svg>
);
const ArrowDown = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);
const Play = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" />
  </svg>
);
const SunIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
const Mark = ({ size = 26 }: { size?: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="mark">
    <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="var(--coral)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="44" cy="17" r="3.8" fill="none" stroke="var(--coral)" strokeWidth="3" />
    <circle cx="20" cy="47" r="4.6" fill="var(--coral)" />
  </svg>
);

/* ---------- the drawn city (world units: the story happens inside 0..1200 × 0..800, land runs far past it) ---------- */

/** Deterministic jitter so the street grid looks laid out by people, not by a ruler – and the same on every load. */
const jitter = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const GRID_A = Array.from({ length: 70 }, (_, i) => -1500 + i * 52 + jitter(i) * 18);
const GRID_B = Array.from({ length: 56 }, (_, i) => -1200 + i * 64 + jitter(i + 99) * 22);

const RIVER = 'M1240 -900 C 1150 -300, 1060 -60, 1170 160 C 1290 400, 1060 520, 1120 760 C 1170 960, 1320 1200, 1250 1900';
const CANAL = 'M-900 880 C -400 860, 0 900, 300 850 C 560 806, 760 840, 1120 760';
const PARKS = ['M640 520 c 40 -26 104 -18 118 22 c 14 40 -30 70 -78 64 c -48 -6 -74 -60 -40 -86 z', 'M150 250 c 30 -30 96 -24 108 12 c 10 34 -34 58 -70 50 c -40 -8 -64 -36 -38 -62 z'];
// arterial roads, each with the forecast colour it takes in the third panel
const ROADS: { d: string; flow: 'free' | 'slow' | 'jam' }[] = [
  { d: 'M-900 1010 C -300 860, 100 720, 230 600 C 330 590, 420 500, 560 420 S 820 250, 960 210 C 1120 160, 1500 20, 2200 -260', flow: 'jam' },
  { d: 'M-900 640 C -300 620, 200 640, 440 505 C 470 420, 470 330, 600 300 S 860 230, 960 210', flow: 'slow' },
  { d: 'M-900 660 C -200 650, 0 610, 230 600 C 420 640, 640 600, 760 470 S 900 280, 960 210 C 1000 120, 1060 -200, 1100 -900', flow: 'free' },
  { d: 'M330 -900 C 340 0, 320 300, 330 560 C 340 800, 300 1200, 320 1900', flow: 'free' },
  { d: 'M-900 300 C -100 290, 300 300, 700 285 C 1000 272, 1500 250, 2200 210', flow: 'slow' },
  { d: 'M800 -900 C 790 0, 830 300, 760 470 C 720 600, 800 900, 780 1900', flow: 'free' },
];
const FLOW_COLOR = { free: 'var(--flow-free)', slow: 'var(--flow-slow)', jam: 'var(--flow-jam)' };
const DIRECT = 'M230 600 C 330 590, 420 500, 560 420 S 820 250, 960 210';
const DETOUR = 'M230 600 C 330 590, 400 540, 440 505 C 470 420, 470 330, 600 300 S 860 230, 960 210';
const ALT = 'M230 600 C 420 640, 640 600, 760 470 S 900 280, 960 210';
const METRO = 'M300 700 C 420 600, 500 470, 590 400 S 820 250, 1000 190 S 1250 90, 1500 -20';
// stations of metro line 1 at fractions along the drawn line (names only where there is room)
const STATIONS: { at: number; name?: string }[] = [{ at: 0.04, name: 'Bến Thành' }, { at: 0.17 }, { at: 0.3 }, { at: 0.45 }, { at: 0.6 }, { at: 0.75 }];
const A = { x: 230, y: 600 };
const B = { x: 960, y: 210 };
const X = { x: 560, y: 420 };

/* camera: which world rectangle to frame at each point of the story */
type Rect = { cx: number; cy: number; w: number; h: number };
const SHOTS: [number, Rect][] = [
  [0, { cx: 600, cy: 410, w: 860, h: 540 }],
  [0.22, { cx: 600, cy: 410, w: 860, h: 540 }],
  [0.36, { cx: 545, cy: 430, w: 380, h: 260 }],
  [0.5, { cx: 560, cy: 400, w: 470, h: 320 }],
  [0.62, { cx: 610, cy: 420, w: 1000, h: 640 }],
  [0.78, { cx: 610, cy: 420, w: 1000, h: 640 }],
  [0.9, { cx: 600, cy: 420, w: 860, h: 560 }],
  [1, { cx: 600, cy: 420, w: 860, h: 560 }],
];
/* each panel's slice of the story: fade in from..to, fade out from..to (the gaps are map-only moments) */
const CUES = [
  [0, 0, 0.15, 0.21],
  [0.27, 0.33, 0.46, 0.52],
  [0.56, 0.62, 0.72, 0.78],
  [0.83, 0.89, 1.1, 1.2],
];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const ramp = (p: number, a: number, b: number) => (b <= a ? (p >= b ? 1 : 0) : smooth(clamp((p - a) / (b - a), 0, 1)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function shotAt(p: number): Rect {
  for (let i = 1; i < SHOTS.length; i++) {
    const [p1, r1] = SHOTS[i];
    const [p0, r0] = SHOTS[i - 1];
    if (p <= p1) {
      const k = smooth(clamp((p - p0) / (p1 - p0 || 1), 0, 1));
      return { cx: lerp(r0.cx, r1.cx, k), cy: lerp(r0.cy, r1.cy, k), w: lerp(r0.w, r1.w, k), h: lerp(r0.h, r1.h, k) };
    }
  }
  return SHOTS[SHOTS.length - 1][1];
}

/** A marker drawn in screen pixels: it moves with the map but keeps its size at every zoom. */
function Marker({ x, y, className, children }: { x: number; y: number; className?: string; children: ReactNode }) {
  return (
    <g className={`mk ${className ?? ''}`} data-x={x} data-y={y} transform={`translate(${x} ${y})`}>
      {children}
    </g>
  );
}

function Story({ t, hasVideo }: { t: TFn; hasVideo: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const metroRef = useRef<SVGPathElement>(null);
  const panelsRef = useRef<(HTMLDivElement | null)[]>([]);
  const [stations, setStations] = useState<{ x: number; y: number; name?: string }[]>([]);
  const [still] = useState(reduced);

  // station dots sit exactly on the drawn metro line
  useEffect(() => {
    const m = metroRef.current;
    if (!m) return;
    const len = m.getTotalLength();
    setStations(
      STATIONS.map((s) => {
        const pt = m.getPointAtLength(len * s.at);
        return { x: pt.x, y: pt.y, name: s.name };
      }),
    );
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const svg = svgRef.current;
    const world = worldRef.current;
    if (!section || !svg || !world) return;
    const q = <E extends Element>(s: string) => svg.querySelector<E>(s)!;
    const direct = q<SVGPathElement>('.r-direct');
    const detour = q<SVGPathElement>('.r-detour');
    const alt = q<SVGPathElement>('.r-alt');
    const barrier = q<SVGGElement>('.barrier');
    const flows = q<SVGGElement>('.flows');
    const labels = [...svg.querySelectorAll<SVGGElement>('.r-label')];
    const dotsA = [...svg.querySelectorAll<SVGCircleElement>('.dot--a')];
    const dotsB = [...svg.querySelectorAll<SVGCircleElement>('.dot--b')];
    const lenDetour = detour.getTotalLength();
    const lenAlt = alt.getTotalLength();

    let W = 0;
    let H = 0;
    let wide = true;
    const size = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      wide = W >= 900;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    };
    size();

    // the scroll position sets a target; the drawn progress eases toward it so a flick of the wheel still glides
    let target = 0;
    let p = still ? 1 : 0;
    let intro = still ? 1 : 0; // the first route draws itself on load, before any scrolling
    let lastK = 0;
    const t0 = performance.now();
    const read = () => {
      const r = section.getBoundingClientRect();
      const span = r.height - H;
      target = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
    };

    const paint = (now: number) => {
      // camera: fit the shot into the free part of the screen (right of the text on desktop, under it on phones)
      const s = shotAt(still ? 0 : p);
      const box = wide ? { x: W * 0.42, y: 84, w: W * 0.56, h: H - 140 } : { x: 10, y: H * 0.5, w: W - 20, h: H * 0.48 - 12 };
      const k = Math.min(box.w / s.w, box.h / s.h);
      const tx = box.x + box.w / 2 - s.cx * k;
      const ty = box.y + box.h / 2 - s.cy * k;
      world.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${k.toFixed(4)})`);
      if (Math.abs(k - lastK) > 0.0005) {
        lastK = k;
        // routes and markers keep their on-screen size while the map zooms
        svg.style.setProperty('--z', (1 / k).toFixed(4));
        svg.querySelectorAll<SVGGElement>('.mk').forEach((m) => {
          if (m === barrier) return;
          m.setAttribute('transform', `translate(${m.dataset.x} ${m.dataset.y}) scale(${(1 / k).toFixed(4)})`);
        });
      }

      direct.style.strokeDashoffset = String(1 - intro);
      const blocked = ramp(p, 0.3, 0.38);
      direct.style.opacity = String(1 - blocked * 0.72);
      direct.classList.toggle('is-blocked', blocked > 0.5);
      const b = ramp(p, 0.26, 0.32);
      barrier.style.opacity = String(b);
      barrier.setAttribute('transform', `translate(${X.x} ${X.y}) scale(${((0.55 + 0.45 * b) / k).toFixed(4)})`);
      detour.style.strokeDashoffset = String(1 - ramp(p, 0.33, 0.48));
      flows.style.opacity = String(ramp(p, 0.55, 0.65));
      alt.style.strokeDashoffset = String(1 - ramp(p, 0.8, 0.92));
      const lab = ramp(p, 0.86, 0.92);
      labels.forEach((l) => (l.style.opacity = String(lab)));

      // riders flowing along both routes once the split is on screen
      const dots = ramp(p, 0.84, 0.92);
      const time = still ? 0 : (now - t0) / 1000;
      const place = (list: SVGCircleElement[], path: SVGPathElement, len: number, speed: number) =>
        list.forEach((d, i) => {
          const f = (time * speed + i / list.length) % 1;
          const pt = path.getPointAtLength(f * len);
          d.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) scale(${(1 / k).toFixed(4)})`);
          d.style.opacity = String(dots * Math.min(1, f * 8, (1 - f) * 8));
        });
      if (dots > 0) {
        place(dotsA, detour, lenDetour, 0.06);
        place(dotsB, alt, lenAlt, 0.05);
      } else [...dotsA, ...dotsB].forEach((d) => (d.style.opacity = '0'));

      if (!still)
        panelsRef.current.forEach((el, i) => {
          if (!el) return;
          const c = CUES[i];
          const enter = ramp(p, c[0], c[1]);
          const leave = ramp(p, c[2], c[3]);
          const o = enter * (1 - leave);
          el.style.opacity = o.toFixed(3);
          el.style.transform = `translate3d(0, ${((1 - enter) * 24 - leave * 24).toFixed(1)}px, 0)`;
          el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
          el.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
        });
    };

    if (still) {
      paint(0);
      const onResize = () => (size(), (lastK = 0), paint(0));
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    // one loop, asleep whenever nothing moves (off screen, settled, tab hidden)
    let raf = 0;
    let visible = true;
    const frame = (now: number) => {
      raf = 0;
      intro = Math.min(1, smooth(Math.min(1, (now - t0) / 1700)));
      const gap = target - p;
      p = Math.abs(gap) < 0.0004 ? target : p + gap * 0.12;
      paint(now);
      const moving = intro < 1 || p !== target || ramp(p, 0.84, 0.92) > 0;
      if (visible && moving && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const onScroll = () => (read(), wake());
    const onResize = () => (size(), (lastK = 0), read(), wake());
    const io = new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      wake();
    });
    io.observe(section);
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [still, stations.length]);

  const panels: { title: string; sub: string; extra?: ReactNode }[] = [
    {
      title: t('p1Title'),
      sub: t('p1Sub'),
      extra: (
        <>
          <div className="ctas">
            <a className="pill pill--lg" href={APP}>
              {t('openMap')} <ArrowUpRight />
            </a>
            <a className="link" href={hasVideo ? '/nhom/#video' : '/nhom/'}>
              {hasVideo && <Play />} {hasVideo ? t('watch') : t('meetTeam')}
            </a>
          </div>
          {!still && (
            <p className="hint">
              <ArrowDown /> {t('scrollHint')}
            </p>
          )}
        </>
      ),
    },
    { title: t('p2Title'), sub: t('p2Sub') },
    { title: t('p3Title'), sub: t('p3Sub') },
    { title: t('p4Title'), sub: t('p4Sub') },
  ];

  return (
    <section ref={sectionRef} className={`story ${still ? 'is-still' : ''}`}>
      <div className="story__stage">
        <svg ref={svgRef} className="scene" aria-hidden="true">
          <defs>
            <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="var(--paper)" />
              <rect width="3.5" height="7" fill="var(--ink)" />
            </pattern>
          </defs>
          <g ref={worldRef}>
            <rect x="-2400" y="-2000" width="6000" height="5000" className="land" />
            <path d={RIVER} className="water" />
            <path d={CANAL} className="water water--canal" />
            {PARKS.map((d) => (
              <path key={d} d={d} className="park" />
            ))}
            <g className="grid" transform="rotate(-28 600 400)">
              {GRID_A.map((x, i) => (
                <line key={`a${i}`} x1={x} y1={-1400} x2={x} y2={2200} />
              ))}
              {GRID_B.map((y, i) => (
                <line key={`b${i}`} x1={-1600} y1={y} x2={2800} y2={y} />
              ))}
            </g>
            {ROADS.map((r, i) => (
              <path key={`c${i}`} d={r.d} className="road-casing" />
            ))}
            {ROADS.map((r, i) => (
              <path key={`r${i}`} d={r.d} className="road" />
            ))}
            <g className="flows" style={{ opacity: 0 }}>
              {ROADS.map((r, i) => (
                <path key={`f${i}`} d={r.d} className="flow" style={{ stroke: FLOW_COLOR[r.flow] }} />
              ))}
            </g>
            <path ref={metroRef} d={METRO} className="metro" />
            {stations.map((s, i) => (
              <Marker key={i} x={s.x} y={s.y}>
                <circle r="4.5" className="station" />
                {s.name && (
                  <text className="label label--small" x="9" y="-8">
                    {s.name}
                  </text>
                )}
              </Marker>
            ))}
            <path d={ALT} pathLength={1} className="route r-alt" />
            <path d={DETOUR} pathLength={1} className="route r-detour" />
            <path d={DIRECT} pathLength={1} className="route r-direct" />
            {Array.from({ length: 7 }, (_, i) => (
              <circle key={`da${i}`} r="4" className="dot dot--a" style={{ opacity: 0 }} />
            ))}
            {Array.from({ length: 5 }, (_, i) => (
              <circle key={`db${i}`} r="4" className="dot dot--b" style={{ opacity: 0 }} />
            ))}
            <Marker x={455} y={360} className="r-label">
              <text className="label label--chip" textAnchor="end">
                {t('route1')}
              </text>
            </Marker>
            <Marker x={650} y={625} className="r-label">
              <text className="label label--chip">{t('route2')}</text>
            </Marker>
            <g className="barrier" style={{ opacity: 0 }}>
              <circle r="26" className="barrier__pulse" />
              <rect x="-19" y="-8" width="38" height="16" rx="4" fill="url(#hatch)" className="barrier__plate" transform="rotate(-36)" />
              <text className="label" x="26" y="-20">
                {t('barrier')}
              </text>
            </g>
            <Marker x={A.x} y={A.y}>
              <circle r="8" className="pin pin--start" />
              <text className="label" x="0" y="28" textAnchor="middle">
                {t('home')}
              </text>
            </Marker>
            <Marker x={B.x} y={B.y}>
              <circle r="9" className="pin pin--end" />
              <text className="label" x="-14" y="-16" textAnchor="end">
                {t('campus')}
              </text>
            </Marker>
          </g>
        </svg>
        <div className="veil" aria-hidden="true" />
        <div className="story__panels">
          {panels.map((pn, i) => {
            const H = i === 0 ? 'h1' : 'h2';
            return (
              <div key={i} className={`panel panel--${i}`} ref={(el) => void (panelsRef.current[i] = el)} style={still || i === 0 ? undefined : { opacity: 0, visibility: 'hidden' }}>
                <H className="panel__title">{pn.title}</H>
                <p className="panel__sub">{pn.sub}</p>
                {pn.extra}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Adds `is-in` the first time the element scrolls into view. */
function useInView<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced() || !('IntersectionObserver' in window)) return setInView(true);
    const io = new IntersectionObserver((e) => e[0].isIntersecting && (setInView(true), io.disconnect()), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

function Verify({ t, lang }: { t: TFn; lang: Lang }) {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={`verify ${inView ? 'is-in' : ''}`}>
      <h2 className="verify__title">{t('verifyTitle')}</h2>
      <div className="verify__body">
        <figure className="shot">
          <img src="./map-hlsg.webp" width={1440} height={900} alt={t('shotAlt')} loading="lazy" decoding="async" />
          <figcaption>{t('shotCaption')}</figcaption>
        </figure>
        <ol className="steps">
          {STEPS[lang].map(([h, p], i) => (
            <li key={h} style={{ transitionDelay: `${200 + i * 110}ms` }}>
              <span className="steps__n">{i + 1}</span>
              <div>
                <h3>{h}</h3>
                <p>{p}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <dl className="facts">
        {FACTS[lang].map(([n, l]) => (
          <div key={l}>
            <dt>{n}</dt>
            <dd>{l}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Landing() {
  const [lang, setLang] = useState<Lang>(() => {
    // ?lang=vi / ?lang=en makes a shareable link in one language
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'vi' || q === 'en') return q;
    const v = store.get('hlsg.lang');
    if (v === 'vi' || v === 'en') return v;
    return navigator.language.startsWith('en') ? 'en' : 'vi';
  });
  // theme.js set data-theme before the first paint (same key as /nhom)
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? 'HLSG – Dodge the metro works — never lose your way' : 'HLSG – Tránh rào chắn metro, đi đâu cũng không lạc';
  }, [lang]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f0e0d' : '#f2f0ec');
  }, [theme]);
  const t: TFn = (k) => T[k][lang];

  // the prototype video lives on /nhom (edited in /mod); until it exists the link says what is really there
  const [hasVideo, setHasVideo] = useState(false);
  useEffect(() => {
    fetch('/api/group')
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { content?: { video?: { url?: string | null } } | null } | null) => setHasVideo(!!j?.content?.video?.url))
      .catch(() => {});
  }, []);

  // hairline reading progress along the top edge
  const meterRef = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        meterRef.current?.style.setProperty('transform', `scaleX(${max > 0 ? clamp(window.scrollY / max, 0, 1) : 0})`);
      });
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const toggleLang = () =>
    setLang((v) => {
      const next = v === 'vi' ? 'en' : 'vi';
      store.set('hlsg.lang', next);
      return next;
    });
  const toggleTheme = () =>
    setTheme((v) => {
      const next = v === 'dark' ? 'light' : 'dark';
      store.set('hlsg.theme', next);
      return next;
    });

  return (
    <>
      <i className="meter" ref={meterRef} aria-hidden="true" />
      <header className="chrome">
        <a className="brand" href={APP} aria-label={`HLSG – ${t('openMap')}`}>
          <Mark /> <b>HLSG</b>
        </a>
        <nav className="nav" aria-label="HLSG">
          <a className="nav__link" href="/nhom/">
            {t('navGroup')}
          </a>
          <a className="nav__link" href={REPO} target="_blank" rel="noreferrer">
            {t('navCode')}
          </a>
          <button type="button" className="icon" onClick={toggleLang} aria-label={t('langOther')} title={t('langOther')} lang={lang === 'vi' ? 'en' : 'vi'}>
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>
          <button type="button" className="icon" onClick={toggleTheme} aria-label={t('themeDark')} title={t('themeDark')} aria-pressed={theme === 'dark'}>
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <a className="pill" href={APP}>
            {t('openMap')}
          </a>
        </nav>
      </header>

      <main>
        <Story t={t} hasVideo={hasVideo} />
        <Verify t={t} lang={lang} />
        <section className="end">
          <Mark size={52} />
          <h2 className="end__title">{t('endTitle')}</h2>
          <div className="ctas ctas--center">
            <a className="pill pill--lg" href={APP}>
              {t('openMap')} <ArrowUpRight />
            </a>
            <a className="link" href="/nhom/">
              {t('meetTeam')}
            </a>
          </div>
        </section>
      </main>

      <footer className="foot">
        <span>{t('foot')}</span>
        <span className="foot__links">
          <a href="/nhom/">{t('navGroup')}</a>
          <a href={APP}>HLSG</a>
          <a href="/privacy">{t('privacy')}</a>
          <a href={REPO} target="_blank" rel="noreferrer">
            GitLab
          </a>
        </span>
      </footer>
    </>
  );
}
