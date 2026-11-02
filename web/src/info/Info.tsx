import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { HlsgMark } from '../components/HlsgMark';
import { API_BASE } from '../team/content';
import { PLAY_URL } from '../lib/links';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';
import { MapHero } from './MapHero';
import './scene.css';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page.
 * Saigon at night as a live 3D map that the scroll flies over (MapHero), the numbers in big counters beside the 3D city
 * cut in the shape of the Bến Thành logo (after the MotionSites "Arceage Stats" section), the real app on a phone that
 * stays in place while its screens change with the scroll, then the editorial light section (live metro progress and
 * progress, the group, prototype video, activity photos and sessions, contract) and the closing card.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
const APP = 'https://incident404.com/';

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
    vi: 'Dự đoán và cập nhật liên tục từ lịch sử giao thông, TomTom, GPS ẩn danh và cảnh báo của cộng đồng đã được kiểm chứng. Không có camera, nên HLSG nói rõ đó là dự đoán.',
    en: 'Predicted and updated continuously from traffic history, TomTom, anonymous GPS and verified community alerts. No cameras, so HLSG says plainly that it is a forecast.',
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

/* the counters (numbers from the product docs) */
const STATS: { v: number; suffix: string; vi: string; en: string }[] = [
  { v: 180, suffix: 'K+', vi: 'địa điểm tìm được, gõ không dấu cũng ra', en: 'searchable places, accents optional' },
  { v: 274, suffix: 'K', vi: 'đoạn đường trong đồ thị chỉ đường', en: 'road segments in the routing graph' },
  { v: 168, suffix: '', vi: 'tuyến xe buýt', en: 'bus routes' },
  { v: 4500, suffix: '', vi: 'trạm dừng', en: 'stops and stations' },
  { v: 5, suffix: '', vi: 'phương án mỗi lần tìm đường', en: 'route options per search' },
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

/** Counts up from 0 when its section comes into view (MotionSites "Arceage Stats": 1.5 s, ease-out). The digits are written
 * straight into the span (it has no React children), so a re-render never puts the 0 back. */
function Counter({ v, suffix, lang, go }: { v: number; suffix: string; lang: Lang; go: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = (n: number) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US') + suffix;
    if (!go || reduced()) {
      el.textContent = fmt(go || reduced() ? v : 0);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = clamp((now - t0) / 1500);
      el.textContent = fmt(Math.round(v * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = fmt(v);
    };
  }, [v, suffix, lang, go]);
  return <span ref={ref} />;
}

/** A line that slides up out of its own box once its section is in view (`.is-in`): one transform, no per-letter work. */
function Line({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <span className="rise">
      <span style={{ '--t': `${delay}ms` } as CSSProperties}>{text}</span>
    </span>
  );
}

/** The numbers, beside Saigon (the 3D map still, drifting slowly) cut in the shape of the HLSG (Bến Thành) mark. */
function Stats({ lang }: { lang: Lang }) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // off screen, the floating mark and its glow pause (class .is-away)
    const away = new IntersectionObserver((e) => el.classList.toggle('is-away', !e[0].isIntersecting));
    away.observe(el);
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return;
        setInView(true);
        io.disconnect();
      },
      { rootMargin: '-100px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      away.disconnect();
    };
  }, []);
  const title = T.statsTitle[lang];
  return (
    <section ref={ref} className={`stats ${inView ? 'is-in' : ''}`} id="so-lieu" data-dark>
      <div className="stats__copy">
        <h2 className="stats__title">
          <Line text={title[0]} />
          <span className="hl">
            <Line text={title[1]} delay={120} />
          </span>
        </h2>
        <p className="stats__sub">{T.statsSub[lang]}</p>
        <dl className="stats__grid">
          {STATS.map((s, i) => (
            <div key={s.vi} style={{ '--i': i } as CSSProperties}>
              <dt>
                <Counter v={s.v} suffix={s.suffix} lang={lang} go={inView} />
              </dt>
              <dd>{s[lang]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="stats__art" aria-hidden="true">
        {/* baked by scripts/make-info-mark.mjs: the map in the mark's silhouette with its coral glow, one plain image */}
        <img
          src="./scenes/mark-720.webp"
          srcSet="./scenes/mark-720.webp 720w, ./scenes/mark.webp 1360w"
          sizes="(max-width: 900px) min(100vw, 520px), 50vw"
          alt=""
          width={1360}
          height={1200}
          decoding="async"
          onLoad={predecode}
        />
      </div>
    </section>
  );
}

/** The phone's status bar: time, the punch-hole camera, signal and battery – above the screenshot, so it hides nothing. */
const PhoneBar = () => (
  <div className="phone__bar" aria-hidden="true">
    <span>9:41</span>
    <i className="phone__cam" />
    <span className="phone__icons">
      <svg viewBox="0 0 18 12" width="16" height="11">
        <path d="M1 11h2V8H1zM5 11h2V6H5zM9 11h2V4H9zM13 11h2V1h-2z" fill="currentColor" />
      </svg>
      <svg viewBox="0 0 24 12" width="22" height="11">
        <rect x="0.5" y="0.5" width="20" height="11" rx="3" fill="none" stroke="currentColor" />
        <rect x="2.5" y="2.5" width="14" height="7" rx="1.5" fill="currentColor" />
        <rect x="21.5" y="4" width="2" height="4" rx="1" fill="currentColor" />
      </svg>
    </span>
  </div>
);

/**
 * The real app on a phone that stays in place while the steps scroll past beside it; the screen changes to the step in
 * the middle of the window. Phones: each step shows its own screen.
 */
function Showcase({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const [on, setOn] = useState(0);
  const steps = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    steps.current.forEach((s) => s && io.observe(s));
    return () => io.disconnect();
  }, []);
  const title = T.showTitle[lang];
  return (
    <section className="show" id="ung-dung">
      <header className="show__head" data-reveal>
        <h2 className="show__title">
          <span>{title[0]}</span>
          <span className="show__grey">{title[1]}</span>
        </h2>
        <p className="show__note">
          {t('showNote')} <b>{t('platforms')}</b>
        </p>
      </header>
      <div className="show__body">
        <ol className="show__steps">
          {SHOTS.map((s, i) => (
            <li
              key={s.img}
              ref={(el) => {
                steps.current[i] = el;
              }}
              data-i={i}
              className={`step ${i === on ? 'is-on' : ''}`}
            >
              <span className="step__n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s[lang][0]}</h3>
              <p>{s[lang][1]}</p>
              <figure className="phone phone--inline">
                <PhoneBar />
                <div className="phone__shots">
                  <img src={s.img} alt={s[lang][0]} loading="lazy" width={390} height={844} decoding="async" onLoad={predecode} />
                </div>
              </figure>
            </li>
          ))}
        </ol>
        <div className="show__device" aria-hidden="true">
          <figure className="phone">
            <PhoneBar />
            <div className="phone__shots">
              {SHOTS.map((s, i) => (
                <img
                  key={s.img}
                  src={s.img}
                  alt=""
                  width={390}
                  height={844}
                  decoding="async"
                  onLoad={predecode}
                  className={i === on ? 'is-on' : ''}
                />
              ))}
            </div>
          </figure>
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
const STATUS = {
  operating: { vi: 'Đang chạy', en: 'Running' },
  construction: { vi: 'Đang thi công', en: 'Under construction' },
  preparing: { vi: 'Chuẩn bị', en: 'Preparing' },
  planned: { vi: 'Quy hoạch', en: 'Planned' },
} as const;

/** Live data: the metro lines and their construction status, from press sources (the same as the map's panel). */
function Live({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const [metro, setMetro] = useState<MetroProject[] | null>(null);
  useEffect(() => {
    fetch(`${API_BASE}/api/metro/projects`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { projects?: MetroProject[] } | null) => setMetro(j?.projects ?? []))
      .catch(() => setMetro([]));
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
      <div className="ed__cols ed__cols--one">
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
  // the top bar is cream while a dark section ([data-dark]: the 3D map, the numbers) is under it
  const [onScene, setOnScene] = useState(page === 'home');
  useEffect(() => {
    if (page !== 'home') return setOnScene(false);
    let raf = 0;
    const check = () => {
      raf = 0;
      setOnScene(
        [...document.querySelectorAll('[data-dark]')].some((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= 36 && r.bottom >= 36;
        }),
      );
    };
    const on = () => void (raf ||= requestAnimationFrame(check));
    check();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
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
        ) : page === 'contract' ? (
          <div className="grp grp--page">
            <ContractPage {...g} />
          </div>
        ) : (
          <>
            <MapHero
              lang={lang}
              actions={() => (
                <div className="ch__ctas">
                  <a className="cta cta--coral" href={APP}>
                    {t('openMap')} <ArrowUpRight />
                  </a>
                  <a className="cta cta--glass" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
                    <AndroidIcon /> {t('getAndroid')}
                  </a>
                </div>
              )}
            />
            <Stats lang={lang} />
            <Showcase lang={lang} t={t} />
            <div className="light">
              <Live lang={lang} t={t} />
              <GroupSection {...g} />
              <section className="end" data-reveal>
                <Mark size={48} />
                <h2 className="end__title">{lines(t('endTitle'))}</h2>
                <div className="end__ctas">
                  <a className="pill pill--lg pill--coral" href={APP}>
                    {t('openMap')} <ArrowUpRight />
                  </a>
                  <a className="pill pill--lg pill--ghost" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
                    <AndroidIcon /> {t('getAndroid')}
                  </a>
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="foot">
        <span>{t('foot')}</span>
        <span className="foot__links">
          <a href="#nhom">{t('navGroup')}</a>
          <a href={PLAY_URL} target="_blank" rel="noopener noreferrer">
            {t('android')}
          </a>
          <a href="/privacy">{t('privacy')}</a>
        </span>
      </footer>
    </>
  );
}
