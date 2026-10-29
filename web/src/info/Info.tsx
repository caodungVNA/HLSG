import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { API_BASE } from '../team/content';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page.
 * The first part is cinematic: a top-down aerial of a train sits sticky behind the content and the scroll scrubs it
 * (MotionSites "freight scroll hero"): the camera climbs over the train while the headline rises up the track and five
 * HLSG features pass on both sides, then the clouds take over and the page turns into an editorial light section (live
 * metro progress and leaderboard, the group, the prototype video, activity photos and sessions, the contract).
 * The video is never played, only seeked; one rAF loop that sleeps when the scene is off screen.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
const APP = 'https://incident404.com/';
const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';
const CLIP_1080 = `${CDN}e02bb27f-80d8-445f-a03e-1b609dac4261.mp4`;
const CLIP_720 = `${CDN}e8eb434f-d097-4b1b-b9e6-c8b46fa43040.mp4`;
const POSTER = `${CDN}5e018553-cb8a-420a-819f-fcdfa08e5df0.jpg`;

const T = {
  navProduct: { vi: 'Sản phẩm', en: 'Product' },
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  navRanks: { vi: 'Xếp hạng', en: 'Leaderboard' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  themeDark: { vi: 'Nền tối', en: 'Dark theme' },
  langOther: { vi: 'English', en: 'Tiếng Việt' },
  headline: { vi: ['Biết đường', 'trước khi đi,', 'né cả rào', 'chắn metro.'], en: ['Know the road', 'before you go,', 'around every', 'metro barrier.'] },
  scroll: { vi: 'Cuộn xuống', en: 'Scroll down' },
  liveTitle: { vi: ['Bản đồ', 'cho mùa', 'thi công metro'], en: ['A map', 'for the', 'metro years'] },
  liveNote: {
    vi: 'Dự đoán và cập nhật liên tục từ lịch sử giao thông, TomTom, GPS ẩn danh và cảnh báo của cộng đồng đã được kiểm chứng.',
    en: 'Predicted and updated continuously from traffic history, TomTom, anonymous GPS and verified community alerts.',
  },
  metroTitle: { vi: 'Tiến độ metro', en: 'Metro progress' },
  metroSrc: { vi: 'theo nguồn báo chí', en: 'from press sources' },
  ranksTitle: { vi: 'Bảng xếp hạng', en: 'Leaderboard' },
  ranksSrc: { vi: 'đăng nhập Google để lên bảng', en: 'sign in with Google to join' },
  ranksEmpty: { vi: 'Bảng đang chờ người đầu tiên.', en: 'Waiting for the first contributor.' },
  points: { vi: 'điểm', en: 'pts' },
  seeAll: { vi: 'Xem bảng', en: 'See the board' },
  endTitle: { vi: 'Bỏ qua sự phức tạp.\nĐơn giản hoá.', en: 'Cut through the clutter.\nSimplify.' },
  privacy: { vi: 'Quyền riêng tư', en: 'Privacy' },
  foot: { vi: 'Đồ án Kỹ năng mềm · Nhóm 8 · ĐH Khoa học Tự nhiên – ĐHQG-HCM', en: 'Soft Skills project · Group 8 · University of Science – VNU-HCM' },
} as const;
type Key = Exclude<keyof typeof T, 'headline' | 'liveTitle'>;

/* the five features passing on both sides of the train (rows 1–2 mirrored, the fifth centred) */
const FEATURES: { icon: ReactNode; vi: [string, string]; en: [string, string] }[] = [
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
    vi: ['Biết trước giờ kẹt', 'Mỗi con đường được so với chính nó vào giờ này: lịch sử, TomTom và GPS ẩn danh. Dự đoán, không phải camera.'],
    en: ['Know the jam ahead', 'Every road is compared with itself at this hour: history, TomTom and anonymous GPS. A forecast, not a camera.'],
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
        <path d="M6 27V18c0-4 3-6 6-6h12M20 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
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
        <path d="M12 9l1-5h6l1 5M12 23l1 5h6l1-5M16 12.5V16l2.5 1.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7M8 7h9v9" />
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
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="var(--coral)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="44" cy="17" r="3.8" fill="none" stroke="var(--coral)" strokeWidth="3" />
    <circle cx="20" cy="47" r="4.6" fill="var(--coral)" />
  </svg>
);

/**
 * The sticky aerial scene. Scroll progress through the track maps onto the clip in two parts: while the text blocks are
 * on screen the camera only climbs over the train (0 → 46% of the clip); after the last block the clouds take over.
 * The clip has a keyframe every 4 frames, so seeking is instant; the shown time eases toward the target.
 */
function Flight({ lang }: { lang: Lang }) {
  const trackRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const [still] = useState(() => reduced() || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true);
  const [src] = useState(() => (window.innerWidth <= 900 ? CLIP_720 : CLIP_1080));

  useEffect(() => {
    const track = trackRef.current;
    const video = videoRef.current;
    const last = lastRef.current;
    if (!track || !video || !last) return;
    let end = 1;
    let knee = 0.6;
    let top = 0;
    // the track is as long as the content plus three quarters of a screen for the clouds, plus the sticky screen
    const measure = () => {
      const vh = window.innerHeight;
      track.style.height = '';
      const lastBottom = last.offsetTop + last.offsetHeight;
      end = lastBottom + 0.75 * vh;
      knee = lastBottom / end;
      track.style.height = `${end + vh}px`;
      top = track.getBoundingClientRect().top + window.scrollY;
    };
    measure();
    if (still) {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    let cur = 0;
    let target = 0;
    let raf = 0;
    let visible = true;
    const progress = () => {
      const p = clamp((window.scrollY - top) / end);
      return p < knee ? (p / knee) * 0.46 : 0.46 + ((p - knee) / (1 - knee)) * 0.54;
    };
    const frame = () => {
      raf = 0;
      const d = video.duration;
      if (d) {
        target = progress() * (d - 1 / 48);
        cur += (target - cur) * 0.22;
        if (!video.seeking && Math.abs(video.currentTime - cur) > 1 / 60) video.currentTime = cur;
        if (Math.abs(target - cur) > 0.002 && visible) raf = requestAnimationFrame(frame);
      }
    };
    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    const onResize = () => (measure(), wake());
    const io = new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      wake();
    });
    io.observe(track);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', onResize);
    video.addEventListener('loadedmetadata', wake);
    video.addEventListener('seeked', wake);
    // iOS paints no frame of a video that never played: nudge it once on the first touch
    const unlock = () => void video.play().then(() => video.pause(), () => {});
    window.addEventListener('touchstart', unlock, { once: true, passive: true });
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('touchstart', unlock);
      video.removeEventListener('loadedmetadata', wake);
      video.removeEventListener('seeked', wake);
    };
  }, [still]);

  const lines = T.headline[lang];
  return (
    <section ref={trackRef} className="track" id="san-pham" aria-label="HLSG">
      <div className="scene">
        {still ? (
          <img className="scene__media" src={POSTER} alt="" />
        ) : (
          <video ref={videoRef} className="scene__media" src={src} poster={POSTER} muted playsInline preload="auto" disablePictureInPicture aria-hidden="true" />
        )}
        <div className="scene__tint" aria-hidden="true" />
      </div>
      <div className="flow">
        <div className="intro">
          <h1 className="headline" aria-label={lines.join(' ')}>
            {lines.map((l, i) => (
              <span key={l} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
                {l}
              </span>
            ))}
          </h1>
          <a className="pill pill--lg pill--glow" href={APP}>
            {T.openMap[lang]} <ArrowUpRight />
          </a>
        </div>
        {FEATURES.map((f, i) => (
          <div key={f.vi[0]} ref={i === FEATURES.length - 1 ? lastRef : undefined} className={`feat feat--${i + 1}`} data-reveal>
            <span className="feat__icon">{f.icon}</span>
            <h2 className="feat__title">{f[lang][0]}</h2>
            <p className="feat__body">{f[lang][1]}</p>
          </div>
        ))}
      </div>
      <span className="cue" aria-hidden="true">
        {T.scroll[lang]}
      </span>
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
                <span className="list__av">{c.picture ? <img src={c.picture} alt="" referrerPolicy="no-referrer" loading="lazy" /> : c.name.slice(0, 1)}</span>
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
  // the top bar is cream over the aerial scene and ink over the light sections
  const [onScene, setOnScene] = useState(page === 'home');
  useEffect(() => {
    if (page !== 'home') return setOnScene(false);
    const scene = document.querySelector('.track');
    if (!scene) return;
    const io = new IntersectionObserver((e) => setOnScene(e[0].isIntersecting && e[0].intersectionRect.bottom > 72), { threshold: [0, 0.02, 0.1, 0.5, 1] });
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
            <Flight lang={lang} />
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
