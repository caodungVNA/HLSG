import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HlsgMark } from '../components/HlsgMark';
import { API_BASE } from '../team/content';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page.
 * Night city: a drone flight over a riverside city at dusk (MotionSites background, played muted in a loop; a still
 * frame on phones without a fast connection, for Save-Data and reduced motion) with a drawn map on top – traffic
 * flowing along the routes, a metro line whose train runs between stations, a pulsing barrier and the coral detour.
 * Then "the HLSG line": five features as five stations of a metro line; the train moves along with the scroll and the
 * station it reaches lights up. Then an editorial light section (live metro progress and leaderboard, the group,
 * prototype video, activity photos and sessions, contract) and the closing card. No animation library.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
const APP = 'https://incident404.com/';
const CITY =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260624_210218_173f8eba-17ff-4e27-972b-d128af25bf49.mp4';
const CITY_STILL = './city.webp';

const T = {
  navProduct: { vi: 'Sản phẩm', en: 'Product' },
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  navRanks: { vi: 'Xếp hạng', en: 'Leaderboard' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  themeDark: { vi: 'Nền tối', en: 'Dark theme' },
  langOther: { vi: 'English', en: 'Tiếng Việt' },
  headline: {
    vi: ['Biết đường', 'trước khi đi.'],
    en: ['Know the road', 'before you go.'],
  },
  heroSub: {
    vi: 'Bản đồ giao thông TP. HCM cho mùa thi công metro: rào chắn ở đâu, đoạn nào sắp kẹt, đi đường nào cho nhanh.',
    en: 'A Ho Chi Minh City traffic map for the metro years: where the barriers are, what is about to jam, which way is quicker.',
  },
  howItWorks: { vi: 'Xem cách hoạt động', en: 'See how it works' },
  lineTitle: { vi: 'Tuyến HLSG', en: 'The HLSG line' },
  lineSub: {
    vi: 'Năm ga, một chuyến đi không lạc.',
    en: 'Five stations, one trip without getting lost.',
  },
  station: { vi: 'Ga', en: 'Stop' },
  ticker: {
    vi: [
      'Né rào chắn metro',
      'Dự đoán kẹt xe',
      'Cảnh báo đã kiểm chứng',
      'Chia luồng',
      '180.000+ địa điểm',
      'Tối đa 5 tuyến',
      'Web · Android · iPhone · Wear OS',
    ],
    en: [
      'Around metro barriers',
      'Jam forecast',
      'Verified alerts',
      'Traffic splitting',
      '180,000+ places',
      'Up to 5 routes',
      'Web · Android · iPhone · Wear OS',
    ],
  },
  liveTitle: {
    vi: ['Bản đồ', 'cho mùa', 'thi công metro'],
    en: ['A map', 'for the', 'metro years'],
  },
  liveNote: {
    vi: 'Dự đoán và cập nhật liên tục từ lịch sử giao thông, TomTom, GPS ẩn danh và cảnh báo của cộng đồng đã được kiểm chứng.',
    en: 'Predicted and updated continuously from traffic history, TomTom, anonymous GPS and verified community alerts.',
  },
  metroTitle: { vi: 'Tiến độ metro', en: 'Metro progress' },
  metroSrc: { vi: 'theo nguồn báo chí', en: 'from press sources' },
  ranksTitle: { vi: 'Bảng xếp hạng', en: 'Leaderboard' },
  ranksSrc: {
    vi: 'đăng nhập Google để lên bảng',
    en: 'sign in with Google to join',
  },
  ranksEmpty: {
    vi: 'Bảng đang chờ người đầu tiên.',
    en: 'Waiting for the first contributor.',
  },
  points: { vi: 'điểm', en: 'pts' },
  seeAll: { vi: 'Xem bảng', en: 'See the board' },
  endTitle: {
    vi: 'Bỏ qua sự phức tạp.\nĐơn giản hoá.',
    en: 'Cut through the clutter.\nSimplify.',
  },
  privacy: { vi: 'Quyền riêng tư', en: 'Privacy' },
  foot: {
    vi: 'Đồ án Kỹ năng mềm · Nhóm 8 · ĐH Khoa học Tự nhiên – ĐHQG-HCM',
    en: 'Soft Skills project · Group 8 · University of Science – VNU-HCM',
  },
} as const;
type Key = Exclude<keyof typeof T, 'headline' | 'liveTitle' | 'ticker'>;

/* the five features passing on both sides of the train (rows 1–2 mirrored, the fifth centred) */
const FEATURES: {
  icon: ReactNode;
  vi: [string, string];
  en: [string, string];
}[] = [
  {
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="11" width="24" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M9 11l-4 9M16 11l-4 9M23 11l-4 9M28 13l-2 5" stroke="currentColor" strokeWidth="2.2" />
        <path d="M8 20v6M24 20v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
    vi: ['Né rào chắn metro', 'Đoạn đang rào vì thi công được đánh dấu trên bản đồ; tìm đường tự vòng qua, tối đa 5 phương án.'],
    en: ['Around the metro works', 'Stretches fenced off for construction are on the map; routing goes around them, up to 5 options.'],
  },
  {
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="2.5 3" />
        <path d="M16 9v7l5 3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
    vi: [
      'Biết trước giờ kẹt',
      'Mỗi con đường được so với chính nó vào giờ này: lịch sử, TomTom và GPS ẩn danh. Dự đoán, không phải camera.',
    ],
    en: [
      'Know the jam ahead',
      'Every road is compared with itself at this hour: history, TomTom and anonymous GPS. A forecast, not a camera.',
    ],
  },
  {
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="12" fill="currentColor" />
        <path d="M10.5 16.5l3.8 3.8L22 12.6" fill="none" stroke="#0a0b0c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    vi: ['Cảnh báo đã kiểm chứng', 'Ảnh chụp tại chỗ, AI kiểm tra hai lượt, cộng đồng xác nhận; ca chưa chắc do kiểm duyệt viên quyết.'],
    en: ['Verified alerts', 'A photo on the spot, two AI checks, community confirmation; unclear cases go to a moderator.'],
  },
  {
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path
          d="M6 27V18c0-4 3-6 6-6h12M20 7l5 5-5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M6 18c0-3 2-5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
    vi: ['Chia luồng, không dồn ứ', 'Khi một tuyến sắp đông, một phần người đi được gợi ý đường khác để cả hai cùng thông.'],
    en: ['Spread the traffic', 'When a route is about to fill up, part of the riders are sent another way so both keep moving.'],
  },
  {
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path
          d="M12 9l1-5h6l1 5M12 23l1 5h6l1-5M16 12.5V16l2.5 1.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    vi: ['Trên mọi thiết bị', 'Web, Android, iPhone và đồng hồ Wear OS rung trước chỗ rẽ. Song ngữ Việt / Anh, sáng / tối.'],
    en: ['On every device', 'Web, Android, iPhone and a Wear OS watch that buzzes before each turn. Vietnamese / English, light / dark.'],
  },
];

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
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- icons ---------- */
const ArrowUpRight = () => (
  <svg
    viewBox="0 0 24 24"
    width="15"
    height="15"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7 17L17 7M8 7h9v9" />
  </svg>
);
const SunIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="17"
    height="17"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>
);
const MoonIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="17"
    height="17"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
const Mark = ({ size = 30 }: { size?: number }) => <HlsgMark size={size} src="./favicon.svg" />;

/** The drawn map over the city: flowing traffic, the metro line with its train, the barrier and the coral detour. */
function CityMap() {
  const metro = 'M-40 690 C 260 640, 460 560, 700 520 S 1150 420, 1640 300';
  const flows = [
    'M-40 420 C 300 460, 560 380, 820 400 S 1300 470, 1640 430',
    'M220 940 C 300 760, 420 640, 620 600 S 980 520, 1120 300 S 1260 80, 1300 -40',
    'M-40 800 C 300 760, 700 760, 980 700 S 1400 640, 1640 600',
  ];
  const detour = 'M300 745 C 420 700, 470 610, 560 560 C 650 500, 780 470, 900 470 S 1120 440, 1240 380';
  return (
    <svg className="citymap" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {flows.map((d) => (
        <g key={d}>
          <path d={d} className="cm-road" />
          <path d={d} className="cm-flow" />
        </g>
      ))}
      <path d={metro} className="cm-metro" />
      <path d={metro} className="cm-metro-in" />
      {[0.12, 0.3, 0.5, 0.7, 0.88].map((t, i) => (
        <circle
          key={i}
          r="9"
          className="cm-station"
          style={{
            offsetPath: `path('${metro}')`,
            offsetDistance: `${t * 100}%`,
          }}
        />
      ))}
      <g className="cm-train" style={{ offsetPath: `path('${metro}')` }}>
        <rect x="-26" y="-8" width="52" height="16" rx="8" />
        <rect x="-18" y="-3.5" width="10" height="7" rx="2" className="cm-win" />
        <rect x="-4" y="-3.5" width="10" height="7" rx="2" className="cm-win" />
        <rect x="10" y="-3.5" width="8" height="7" rx="2" className="cm-win" />
      </g>
      <path d={detour} className="cm-detour" />
      <g transform="translate(560 560)">
        <circle r="34" className="cm-pulse" />
        <rect x="-22" y="-9" width="44" height="18" rx="5" className="cm-barrier" transform="rotate(-28)" />
      </g>
      <circle cx="300" cy="745" r="11" className="cm-start" />
      <circle cx="1240" cy="380" r="12" className="cm-end" />
    </svg>
  );
}

function Hero({ lang }: { lang: Lang }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // the 11 MB flight only where it is cheap: wide screens or a fast connection, never for Save-Data / reduced motion
  const [play] = useState(() => {
    const c = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (reduced() || c?.saveData) return false;
    return window.innerWidth > 900 || c?.effectiveType === '4g';
  });
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    // pause while the hero is off screen (saves battery on the long page)
    const io = new IntersectionObserver((e) => void (e[0].isIntersecting ? v.play().catch(() => {}) : v.pause()));
    io.observe(v);
    return () => io.disconnect();
  }, [play]);
  const lines = T.headline[lang];
  const ticker = T.ticker[lang];
  return (
    <section className="hero" id="san-pham">
      <div className="hero__media" aria-hidden="true">
        <img src={CITY_STILL} alt="" className="hero__still" />
        {play && (
          <video ref={videoRef} className="hero__video" src={CITY} poster={CITY_STILL} muted loop playsInline autoPlay preload="auto" />
        )}
      </div>
      <div className="hero__shade" aria-hidden="true" />
      <CityMap />
      <div className="hero__copy">
        <h1 className="hero__title" aria-label={lines.join(' ')}>
          {lines.map((l, i) => (
            <span key={l} aria-hidden="true" style={{ '--i': i } as CSSProperties} className={i === lines.length - 1 ? 'hl' : undefined}>
              {l}
            </span>
          ))}
        </h1>
        <p className="hero__sub">{T.heroSub[lang]}</p>
        <div className="hero__ctas">
          <a className="pill pill--lg pill--coral" href={APP}>
            {T.openMap[lang]} <ArrowUpRight />
          </a>
          <a className="pill pill--lg pill--ghost" href="#tuyen">
            {T.howItWorks[lang]}
          </a>
        </div>
      </div>
      <div className="ticker" aria-hidden="true">
        <div className="ticker__run">
          {[...ticker, ...ticker].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Five features as five stations of one metro line. The section is a tall track with a sticky stage; the scroll moves
 * the train along the line and lights the station it has reached (horizontal on wide screens, vertical on phones).
 */
function Line({ lang }: { lang: Lang }) {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(reduced() ? 1 : 0);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let raf = 0;
    let target = 0;
    let cur = 0;
    const read = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp(-r.top / span) : 0;
    };
    const frame = () => {
      raf = 0;
      cur += (target - cur) * 0.16;
      if (Math.abs(target - cur) < 0.0005) cur = target;
      setP(cur);
      if (cur !== target) raf = requestAnimationFrame(frame);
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
  }, []);
  const n = FEATURES.length;
  // the train stops a little at each station: progress → position with a plateau around every stop
  const raw = p * (n - 1);
  const k = Math.floor(raw);
  const f = raw - k;
  const eased = k + (f < 0.3 ? 0 : f > 0.7 ? 1 : (f - 0.3) / 0.4);
  const pos = clamp(eased / (n - 1));
  const active = Math.min(n - 1, Math.round(eased));
  return (
    <section ref={ref} className="line" id="tuyen" style={{ '--pos': pos } as CSSProperties}>
      <div className="line__stage">
        <header className="line__head">
          <h2 className="line__title">{T.lineTitle[lang]}</h2>
          <p className="line__sub">{T.lineSub[lang]}</p>
        </header>
        <div className="line__track">
          <div className="line__rail" />
          <div className="line__done" />
          {FEATURES.map((ft, i) => (
            <div
              key={ft.vi[0]}
              className={`stop ${i <= active ? 'is-past' : ''} ${i === active ? 'is-on' : ''}`}
              style={{ '--at': i / (n - 1) } as CSSProperties}
            >
              <span className="stop__dot" />
              <span className="stop__name">
                {T.station[lang]} {i + 1}
              </span>
            </div>
          ))}
          <div className="train" aria-hidden="true">
            <span className="train__body" />
          </div>
        </div>
        <div className="line__cards">
          {FEATURES.map((ft, i) => (
            <article key={ft.vi[0]} className={`fcard ${i === active ? 'is-on' : ''}`} aria-hidden={i !== active}>
              <span className="fcard__icon">{ft.icon}</span>
              <span className="fcard__n">
                {T.station[lang]} {i + 1} / {n}
              </span>
              <h3>{ft[lang][0]}</h3>
              <p>{ft[lang][1]}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

interface MetroProject {
  id: string;
  name: { vi: string; en: string };
  status: 'operating' | 'construction' | 'preparing' | 'planned';
  colour: string;
}
interface Contributor {
  id: string;
  name: string;
  picture: string | null;
  points: number;
}
const STATUS = {
  operating: { vi: 'Đang chạy', en: 'Running' },
  construction: { vi: 'Đang thi công', en: 'Under construction' },
  preparing: { vi: 'Chuẩn bị', en: 'Preparing' },
  planned: { vi: 'Quy hoạch', en: 'Planned' },
} as const;

/** Live data out of the clouds: metro lines from press sources and the top of the leaderboard. */
function Live({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const [metro, setMetro] = useState<MetroProject[] | null>(null);
  const [top, setTop] = useState<Contributor[] | null>(null);
  useEffect(() => {
    fetch(`${API_BASE}/api/metro/projects`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { projects?: MetroProject[] } | null) => setMetro(j?.projects ?? []))
      .catch(() => setMetro([]));
    fetch(`${API_BASE}/api/leaderboard?limit=3`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { top?: Contributor[] } | null) => setTop(j?.top ?? []))
      .catch(() => setTop([]));
  }, []);
  const title = T.liveTitle[lang];
  return (
    <section className="ed ed--first">
      <header className="ed__head" data-reveal>
        <h2 className="ed__title">
          <span>{title[0]}</span>
          <span>{title[1]}</span>
          <span className="ed__grey">{title[2]}</span>
        </h2>
        <p className="ed__note">{t('liveNote')}</p>
      </header>
      <div className="ed__cols">
        <div data-reveal>
          <h3 className="ed__h">
            {t('metroTitle')} <small>{t('metroSrc')}</small>
          </h3>
          <ul className="list">
            {(metro ?? []).slice(0, 5).map((m) => (
              <li key={m.id}>
                <i style={{ background: m.colour }} />
                <span>{m.name[lang]}</span>
                <b className={`st st--${m.status}`}>{STATUS[m.status][lang]}</b>
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal style={{ '--d': '120ms' } as CSSProperties}>
          <h3 className="ed__h">
            {t('ranksTitle')} <small>{t('ranksSrc')}</small>
          </h3>
          <ol className="list list--ranks">
            {top && top.length === 0 && <li className="list__empty">{t('ranksEmpty')}</li>}
            {(top ?? []).map((c, i) => (
              <li key={c.id}>
                <span className="list__n">{i + 1}</span>
                <span className="list__av">
                  {c.picture ? <img src={c.picture} alt="" referrerPolicy="no-referrer" loading="lazy" /> : c.name.slice(0, 1)}
                </span>
                <span>{c.name}</span>
                <b>
                  {c.points} <small>{t('points')}</small>
                </b>
              </li>
            ))}
          </ol>
          <a className="link" href="/xep-hang">
            {t('seeAll')} <ArrowUpRight />
          </a>
        </div>
      </div>
    </section>
  );
}

export default function Info() {
  const [lang, setLang] = useState<Lang>(() => {
    // ?lang=vi / ?lang=en makes a shareable link in one language
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'vi' || q === 'en') return q;
    const v = store.get('hlsg.lang');
    if (v === 'vi' || v === 'en') return v;
    return navigator.language.startsWith('en') ? 'en' : 'vi';
  });
  // theme.js set data-theme before the first paint
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
  const t = (k: Key) => T[k][lang];
  const g = useGroup(lang);
  const route = useRoute();
  const member = route.startsWith('thanh-vien/') ? g.c.members.find((m) => m.slug === route.slice('thanh-vien/'.length)) : undefined;
  const page = member ? `m:${member.slug}` : route === 'hop-dong' ? 'contract' : 'home';
  useReveal(`${page}|${lang}|${JSON.stringify(g.c).length}`);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = member
      ? `${member.name} – ${g.c.group.name}`
      : page === 'contract'
        ? `${g.t('contract')} – ${g.c.group.name}`
        : lang === 'en'
          ? 'HLSG – Cut through the clutter. Simplify.'
          : 'HLSG – Bỏ qua sự phức tạp. Đơn giản hoá.';
  }, [lang, page, member, g.c.group.name]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1011' : '#e2dedd');
  }, [theme]);
  // back on the home page from a member page (#nhom, #video…): the section exists only after this render
  useEffect(() => {
    if (page !== 'home' || !route || route.includes('/')) return;
    requestAnimationFrame(() => document.getElementById(route)?.scrollIntoView({ block: 'start' }));
  }, [page, route]);

  // local screenshots: /info/?y=1.5 scrolls 1.5 screens down after load (only in a 'vite build --mode shots' build)
  useEffect(() => {
    if (import.meta.env.MODE !== 'shots') return;
    const y = Number(new URLSearchParams(window.location.search).get('y'));
    if (y) window.setTimeout(() => window.scrollTo(0, y * window.innerHeight), 1500);
  }, []);
  // the top bar is cream over the night city and the metro line, ink over the light sections
  const [onScene, setOnScene] = useState(page === 'home');
  useEffect(() => {
    if (page !== 'home') return setOnScene(false);
    const scene = document.querySelector('.hero');
    if (!scene) return;
    const io = new IntersectionObserver((e) => setOnScene(e[0].isIntersecting && e[0].intersectionRect.bottom > 72), {
      threshold: [0, 0.02, 0.1, 0.5, 1],
    });
    io.observe(scene);
    return () => io.disconnect();
  }, [page]);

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
  const lines = (s: string) => s.split('\n').flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));

  return (
    <>
      <header className={`top ${onScene ? 'top--scene' : ''}`}>
        <a className="brand" href={page === 'home' ? APP : '#san-pham'} aria-label={page === 'home' ? `HLSG – ${t('openMap')}` : 'HLSG'}>
          <Mark /> <b>HLSG</b>
        </a>
        <nav className="nav" aria-label="HLSG">
          <a className="nav__link" href="#san-pham">
            {t('navProduct')}
          </a>
          <a className="nav__link" href="#nhom">
            {t('navGroup')}
          </a>
          <a className="nav__link" href="/xep-hang">
            {t('navRanks')}
          </a>
          <button
            type="button"
            className="icon"
            onClick={toggleLang}
            aria-label={t('langOther')}
            title={t('langOther')}
            lang={lang === 'vi' ? 'en' : 'vi'}
          >
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>
          <button
            type="button"
            className="icon"
            onClick={toggleTheme}
            aria-label={t('themeDark')}
            title={t('themeDark')}
            aria-pressed={theme === 'dark'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <a className="pill" href={APP}>
            {t('openMap')}
          </a>
        </nav>
      </header>

      <main>
        {member ? (
          <div className="grp grp--page">
            <MemberPage {...g} m={member} />
          </div>
        ) : page === 'contract' ? (
          <div className="grp grp--page">
            <ContractPage {...g} />
          </div>
        ) : (
          <>
            <Hero lang={lang} />
            <Line lang={lang} />
            <div className="light">
              <Live lang={lang} t={t} />
              <GroupSection {...g} />
              <section className="end" data-reveal>
                <Mark size={48} />
                <h2 className="end__title">{lines(t('endTitle'))}</h2>
                <a className="pill pill--lg pill--coral" href={APP}>
                  {t('openMap')} <ArrowUpRight />
                </a>
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="foot">
        <span>{t('foot')}</span>
        <span className="foot__links">
          <a href="#nhom">{t('navGroup')}</a>
          <a href="/xep-hang">{t('navRanks')}</a>
          <a href="/privacy">{t('privacy')}</a>
        </span>
      </footer>
    </>
  );
}
