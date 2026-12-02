import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import ClickSpark from '../components/reactbits/ClickSpark';
import { HlsgMark } from '../components/HlsgMark';
import { API_BASE } from '../team/content';
import type { GroupContent } from '../team/data';
import { PLAY_URL } from '../lib/links';
import { SNAPSHOT } from '../lib/snapshot';
import { startMagnets, startScrollFallback, startSmoothScroll } from './fx';
import { BbhnPage, TiendoPage } from './Minutes';
import { Zoom } from './Zoom';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page.
 * Daybreak (lookbook #14, "Tách đôi"): a dawn page, peach turning to sky (dusk in the dark theme), Fraunces over Be
 * Vietnam Pro, one coral call. The headline and the calls on the left, the real app on two leaning phones on the right;
 * the numbers in one ruled row; the four screens with what each does; then the metro lines on little tracks by status,
 * the group, prototype video, activity photos and sessions, contract, and a closing card with the two calls.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
// the map lives on the same server as this page, whatever its domain; a saved copy opened from a file links to the public site
const APP = /^https?:$/.test(location.protocol) ? `${location.origin}/` : 'https://trackerrt.n1.tinhgon.xyz/';

const T = {
  navProduct: { vi: 'Sản phẩm', en: 'Product' },
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  getAndroid: { vi: 'Tải trên Android', en: 'Get it on Android' },
  android: { vi: 'Android', en: 'Android' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  themeDark: { vi: 'Nền tối', en: 'Dark theme' },
  langOther: { vi: 'English', en: 'Tiếng Việt' },
  statsTitle: {
    vi: ['Một bản đồ', 'cho mùa metro.'],
    en: ['One map', 'for the metro years.'],
  },
  statsSub: {
    vi: 'Dự đoán và cập nhật liên tục từ lịch sử giao thông, TomTom, GPS ẩn danh và cảnh báo của cộng đồng đã được kiểm chứng. Chỉ đường không đọc hình camera, nên HLSG nói rõ đây là dự đoán.',
    en: 'Predicted and updated continuously from traffic history, TomTom, anonymous GPS and verified community alerts. Routing does not read camera pictures, so HLSG says plainly that this is a forecast.',
  },
  showTitle: {
    vi: ['Ứng dụng thật,', 'ngay trên tay lái.'],
    en: ['The real app,', 'right on the handlebar.'],
  },
  showNote: {
    vi: 'Ảnh chụp màn hình HLSG trên điện thoại.',
    en: 'Screenshots of HLSG on a phone.',
  },
  platforms: { vi: 'Android · Wear OS · Ứng dụng web (cho thiết bị khác)', en: 'Android · Wear OS · Web-based app (for other devices)' },
  heroEyebrow: { vi: 'Hết Lạc Sài Gòn · bản đồ giao thông TP. HCM', en: 'HCMC Line Smart Guide · a traffic map of Ho Chi Minh City' },
  heroLede: {
    vi: 'Dự đoán đoạn sắp kẹt, né rào chắn metro, chỉ hiện cảnh báo đã được kiểm chứng.',
    en: 'Forecasts the jams ahead, steers around metro barriers, shows only verified alerts.',
  },
  liveTitle: {
    vi: ['Metro', 'đang lên', 'từng ngày'],
    en: ['The metro,', 'growing', 'day by day'],
  },
  liveNote: {
    vi: 'Tiến độ các tuyến metro TP. HCM tổng hợp từ báo chí, kèm nguồn – cùng dữ liệu với bảng tiến độ trên bản đồ.',
    en: 'Progress of the HCMC metro lines gathered from the press, with sources – the same data as the progress panel on the map.',
  },
  metroTitle: { vi: 'Tiến độ metro', en: 'Metro progress' },
  metroSrc: { vi: 'theo nguồn báo chí', en: 'from press sources' },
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
type Key = Exclude<keyof typeof T, 'liveTitle' | 'statsTitle' | 'showTitle'>;

/* the numbers (from the product docs), as rows of a departure board */
const STATS: { v: { vi: string; en: string }; vi: string; en: string }[] = [
  { v: { vi: '180K+', en: '180K+' }, vi: 'địa điểm tìm được, gõ không dấu cũng ra', en: 'searchable places, accents optional' },
  { v: { vi: '274K', en: '274K' }, vi: 'đoạn đường trong đồ thị chỉ đường', en: 'road segments in the routing graph' },
  { v: { vi: '168', en: '168' }, vi: 'tuyến xe buýt', en: 'bus routes' },
  { v: { vi: '4.500', en: '4,500' }, vi: 'trạm dừng', en: 'stops and stations' },
  { v: { vi: '5', en: '5' }, vi: 'phương án mỗi lần tìm đường', en: 'route options per search' },
];
/* the phone showcase: one real screen per step */
const SHOTS: { img: string; vi: [string, string]; en: [string, string] }[] = [
  {
    img: './app/route.webp',
    vi: [
      'Né kẹt, né rào chắn',
      'Tối đa 5 phương án: nhanh nhất, ít kẹt nhất, đường lớn dễ đi, ngắn nhất, tuyến khác. Đoạn đang rào vì thi công được tự vòng qua.',
    ],
    en: [
      'Around jams and barriers',
      'Up to 5 options: fastest, least congested, easy main roads, shortest, another way. Stretches fenced off for works are avoided.',
    ],
  },
  {
    img: './app/map.webp',
    vi: [
      'Biết trước giờ kẹt',
      'Xanh – vàng – đỏ so mỗi con đường với chính nó vào giờ này trong tuần. Khi một tuyến sắp đông, một phần người đi được gợi ý đường khác.',
    ],
    en: [
      'Know the jam ahead',
      'Green – amber – red compares every road with itself at this hour of the week. When a route is about to fill up, part of the riders get another way.',
    ],
  },
  {
    img: './app/report.webp',
    vi: [
      'Cảnh báo đã kiểm chứng',
      'Ảnh chụp tại chỗ, AI kiểm tra hai lượt độc lập, cộng đồng xác nhận; ca chưa chắc do kiểm duyệt viên quyết. Báo sai không được đăng.',
    ],
    en: [
      'Verified alerts',
      'A photo on the spot, two independent AI checks, community confirmation; unclear cases go to a moderator. False reports are not published.',
    ],
  },
  {
    img: './app/metro.webp',
    vi: [
      'Tiến độ metro',
      'Các tuyến metro TP. HCM: đang chạy, đang thi công, chuẩn bị, quy hoạch – tổng hợp từ báo chí, kèm nguồn để bấm xem.',
    ],
    en: [
      'Metro progress',
      'Every HCMC metro line: running, under construction, preparing, planned – gathered from the press, with the sources one tap away.',
    ],
  },
];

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
/** The Android robot's head (the app on Google Play). */
const AndroidIcon = () => (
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
    <path d="M4.5 17.5v-3a7.5 7.5 0 0 1 15 0v3Z" />
    <path d="M7 7.5 5.5 5M17 7.5 18.5 5" />
    <path d="M9 13.5h.01M15 13.5h.01" strokeWidth="2.6" />
  </svg>
);
const Mark = ({ size = 30 }: { size?: number }) => <HlsgMark size={size} src="./favicon.svg" />;

/** Decodes a picture as soon as it has loaded, so it never costs the frame in which it first shows. */
const predecode = (e: { currentTarget: HTMLImageElement }) => void e.currentTarget.decode().catch(() => {});

/** Coral sparks on a tap or click of the calls (React Bits ClickSpark, the same feedback as the map's report button). */
function Sparks({ className, children }: { className: string; children: ReactNode }) {
  return (
    <ClickSpark
      className={className}
      sparkColor={['#ff6a52', '#ffd2c8']}
      sparkCount={9}
      sparkRadius={26}
      sparkSize={9}
      duration={460}
      style={{ width: 'auto', height: 'auto' }}
    >
      {children}
    </ClickSpark>
  );
}

/** A ref that adds `.is-away` to its element while it is off screen: its looping animations pause (see scene.css). */
function useAway<E extends HTMLElement>() {
  const io = useRef<IntersectionObserver | null>(null);
  return useCallback((el: E | null) => {
    io.current?.disconnect();
    io.current = null;
    if (!el) return;
    io.current = new IntersectionObserver((e) => el.classList.toggle('is-away', !e[0].isIntersecting));
    io.current.observe(el);
  }, []);
}

/** A line that slides up out of its own box once its section is in view (`.is-in`): one transform, no per-letter work. */
function Line({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <span className="rise">
      <span style={{ '--t': `${delay}ms` } as CSSProperties}>{text}</span>
    </span>
  );
}

/**
 * A phone as it really looks: a thin graphite bezel with side keys, and on the screen the status bar – time, the
 * punch-hole camera, signal and battery – above the app's screenshot, so the camera never covers any of the app.
 */
function Phone({ className, src, priority }: { className: string; src: string; priority?: boolean }) {
  return (
    <figure className={`db-phone ${className}`}>
      <div className="db-phone__screen">
        <div className="db-phone__bar">
          <span>9:41</span>
          <i className="db-phone__cam" />
          <span className="db-phone__icons">
            <svg viewBox="0 0 18 12" width="15" height="10">
              <path d="M1 11h2V8H1zM5 11h2V6H5zM9 11h2V4H9zM13 11h2V1h-2z" fill="currentColor" />
            </svg>
            <svg viewBox="0 0 24 12" width="21" height="10">
              <rect x="0.5" y="0.5" width="20" height="11" rx="3" fill="none" stroke="currentColor" />
              <rect x="2.5" y="2.5" width="14" height="7" rx="1.5" fill="currentColor" />
              <rect x="21.5" y="4" width="2" height="4" rx="1" fill="currentColor" />
            </svg>
          </span>
        </div>
        <img src={src} alt="" width={390} height={844} decoding="async" fetchPriority={priority ? 'high' : undefined} onLoad={predecode} />
      </div>
    </figure>
  );
}

/**
 * Daybreak (lookbook #14, "Tách đôi"): the thesis on the left – the headline, what the map does, the two calls – and the
 * real app on the right, on two leaning phones.
 */
function Hero({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const title = T.statsTitle[lang];
  // the lines rise and the phones settle on the first frame after the page is drawn
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(r);
  }, []);
  return (
    <section className={`db-hero ${shown ? 'is-in' : ''}`} id="san-pham">
      <div className="db-hero__copy">
        <p className="db-eyebrow">{t('heroEyebrow')}</p>
        <h1 className="db-hero__title">
          <Line text={title[0]} />{' '}
          <em>
            <Line text={title[1]} delay={120} />
          </em>
        </h1>
        <p className="db-hero__lede">{t('heroLede')}</p>
        <Sparks className="db-ctas">
          <a className="pill pill--lg pill--coral" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
            <AndroidIcon /> {t('getAndroid')}
          </a>
          <a className="pill pill--lg pill--ghost" href={APP}>
            {t('openMap')} <ArrowUpRight />
          </a>
        </Sparks>
        <p className="db-hero__plat">{t('platforms')}</p>
      </div>
      <div className="db-hero__art" aria-hidden="true">
        <Phone className="db-phone--a" src="./app/map.webp" priority />
        <Phone className="db-phone--b" src="./app/route.webp" />
      </div>
    </section>
  );
}

/** The numbers in one ruled row (on phones, two columns); numbers written in /mod replace them, in both languages. */
function Numbers({ lang, over }: { lang: Lang; over?: GroupContent['page'] }) {
  const rows = over?.stats?.length ? over.stats : STATS.map((s) => ({ v: s.v[lang], label: s[lang] }));
  return (
    <section className="db-nums" id="so-lieu" aria-label={lang === 'en' ? 'HLSG in numbers' : 'HLSG qua những con số'}>
      <dl data-reveal>
        {rows.map((s, i) => (
          <div key={s.label + i}>
            <dt>{s.v}</dt>
            <dd>{s.label}</dd>
          </div>
        ))}
      </dl>
      <p className="db-nums__note" data-reveal>
        {over?.statsSub || T.statsSub[lang]}
      </p>
    </section>
  );
}

/** The real app: four screens, each with what it does. */
function Shots({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const title = T.showTitle[lang];
  return (
    <section className="db-shots" id="ung-dung">
      <header className="db-shots__head" data-reveal>
        <h2>
          {title[0]} <em>{title[1]}</em>
        </h2>
        <p>
          {t('showNote')} <b>{t('platforms')}</b>
        </p>
      </header>
      <ul className="db-shots__grid">
        {SHOTS.map((s) => (
          <li key={s.img} data-reveal>
            <figure className="db-shot">
              <img src={s.img} alt={s[lang][0]} loading="lazy" width={390} height={844} decoding="async" onLoad={predecode} />
            </figure>
            <h3>{s[lang][0]}</h3>
            <p>{s[lang][1]}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface MetroProject {
  id: string;
  name: { vi: string; en: string };
  status: 'operating' | 'construction' | 'preparing' | 'planned';
  colour: string;
}
const STATUS = {
  operating: { vi: 'Đang chạy', en: 'Running' },
  construction: { vi: 'Đang thi công', en: 'Under construction' },
  preparing: { vi: 'Chuẩn bị', en: 'Preparing' },
  planned: { vi: 'Quy hoạch', en: 'Planned' },
} as const;

/**
 * Live data: the metro lines and their status, from press sources (the same as the map's panel). Each line runs on a
 * little track drawn as on the map: a train shuttling on a solid line (running), a work light crawling along dashes
 * (being built), a station waiting at the end of a dotted line (preparing, planned).
 */
function Live({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const [metro, setMetro] = useState<MetroProject[] | null>(() => (SNAPSHOT ? (SNAPSHOT.metro as MetroProject[]) : null));
  const ref = useAway<HTMLElement>();
  useEffect(() => {
    if (SNAPSHOT) return;
    fetch(`${API_BASE}/api/metro/projects`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { projects?: MetroProject[] } | null) => setMetro(j?.projects ?? []))
      .catch(() => setMetro([]));
  }, []);
  const title = T.liveTitle[lang];
  return (
    <section ref={ref} className="ed ed--first">
      <header className="ed__head" data-reveal>
        <h2 className="ed__title">
          <span>{title[0]}</span>
          <span>{title[1]}</span>
          <span className="ed__grey">{title[2]}</span>
        </h2>
        <p className="ed__note">{t('liveNote')}</p>
      </header>
      <div className="ed__cols ed__cols--one">
        <div data-reveal>
          <h3 className="ed__h">
            {t('metroTitle')} <small>{t('metroSrc')}</small>
          </h3>
          <ul className="list list--metro">
            {(metro ?? []).slice(0, 5).map((m, i) => (
              <li key={m.id} style={{ '--i': i } as CSSProperties}>
                <span className={`trk trk--${m.status}`} style={{ '--c': m.colour } as CSSProperties} aria-hidden="true">
                  <i />
                  <b />
                </span>
                <span>{m.name[lang]}</span>
                <b className={`st st--${m.status}`}>{STATUS[m.status][lang]}</b>
              </li>
            ))}
          </ul>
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
  const page = member ? `m:${member.slug}` : route === 'hop-dong' ? 'contract' : route === 'bbhn' ? 'bbhn' : route === 'tiendo' ? 'tiendo' : 'home';
  useReveal(`${page}|${lang}`, g.c);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = member
      ? `${member.name} – ${g.c.group.name}`
      : page === 'contract'
        ? `${g.t('contract')} – ${g.c.group.name}`
        : page === 'bbhn' || page === 'tiendo'
          ? `${page === 'bbhn' ? (lang === 'en' ? 'Meeting minutes' : 'Biên bản họp') : lang === 'en' ? 'Progress' : 'Tiến độ'} – ${g.c.group.name}`
        : lang === 'en'
          ? 'HLSG – Cut through the clutter. Simplify.'
          : 'HLSG – Bỏ qua sự phức tạp. Đơn giản hoá.';
  }, [lang, page, member, g.c.group.name]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1b1526' : '#ffe9dc');
  }, [theme]);
  // back on the home page from a member page (#nhom, #video…): the section exists only after this render
  useEffect(() => {
    if (page !== 'home' || !route || route.includes('/')) return;
    requestAnimationFrame(() => document.getElementById(route)?.scrollIntoView({ block: 'start' }));
  }, [page, route]);

  // smooth wheel scrolling (desktop), started once; the home page's magnets and scroll fallbacks with it
  useEffect(() => void startSmoothScroll(), []);
  useEffect(() => {
    if (page !== 'home') return;
    const stopMagnets = startMagnets();
    let stopScroll = () => {};
    let alive = true;
    void startScrollFallback().then((s) => (alive ? (stopScroll = s) : s()));
    return () => {
      alive = false;
      stopMagnets();
      stopScroll();
    };
  }, [page]);

  // local screenshots: /info/?y=1.5 scrolls 1.5 screens down after load (only in a 'vite build --mode shots' build)
  useEffect(() => {
    if (import.meta.env.MODE !== 'shots') return;
    const y = Number(new URLSearchParams(window.location.search).get('y'));
    if (y) window.setTimeout(() => window.scrollTo(0, y * window.innerHeight), 1500);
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
  const endLines = (g.c.page?.endTitle || t('endTitle')).split('\n');

  return (
    <>
      <header className="top">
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
          <a
            className="icon icon--android"
            href={PLAY_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('getAndroid')}
            title={t('getAndroid')}
          >
            <AndroidIcon />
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
        ) : page === 'bbhn' || page === 'tiendo' ? (
          <div className="grp grp--page">{page === 'bbhn' ? <BbhnPage {...g} /> : <TiendoPage {...g} />}</div>
        ) : page === 'contract' ? (
          <div className="grp grp--page">
            <ContractPage {...g} />
          </div>
        ) : (
          <>
            <Hero lang={lang} t={t} />
            <Numbers lang={lang} over={g.c.page} />
            <Shots lang={lang} t={t} />
            <div className="light">
              <Live lang={lang} t={t} />
              <GroupSection {...g} />
              <section className="end" data-reveal>
                {/* Saigon at night, out of focus behind the words */}
                <img className="end__bg" src="./scenes/ben-thanh-land.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" />
                <h2 className="end__title" aria-label={endLines.join(' ')}>
                  {endLines.map((l, i) => (
                    <Line key={l} text={l} delay={150 + i * 130} />
                  ))}
                </h2>
                <Sparks className="end__ctas">
                  <a className="pill pill--lg pill--coral" href={APP}>
                    {t('openMap')} <ArrowUpRight />
                  </a>
                  <a className="pill pill--lg pill--ghost" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
                    <AndroidIcon /> {t('getAndroid')}
                  </a>
                </Sparks>
              </section>
            </div>
          </>
        )}
      </main>

      <Zoom lang={lang} />
      <footer className="foot">
        <span>{t('foot')}</span>
        <span className="foot__links">
          <a href="#nhom">{t('navGroup')}</a>
          <a href={PLAY_URL} target="_blank" rel="noopener noreferrer">
            {t('android')}
          </a>
          <a href={`${APP}privacy`}>{t('privacy')}</a>
        </span>
      </footer>
    </>
  );
}
