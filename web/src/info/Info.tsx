import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import ClickSpark from '../components/reactbits/ClickSpark';
import { HlsgMark } from '../components/HlsgMark';
import { API_BASE } from '../team/content';
import type { GroupContent } from '../team/data';
import { PLAY_URL } from '../lib/links';
import { SNAPSHOT } from '../lib/snapshot';
import { BenThanh, clockText, useSaigonTime } from './BenThanh';
import { Flaps } from './Board';
import { startMagnets, startScrollFallback, startSmoothScroll, startTilt } from './fx';
import { BbhnPage, TiendoPage } from './Minutes';
import { Zoom } from './Zoom';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';
import { Intro, introWanted } from './Intro';
import { MapHero } from './MapHero';
import { StreetBand } from './StreetBand';
import './scene.css';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page.
 * Opening ("Giờ Bến Thành", once per session): the Bến Thành clock tower builds itself and its face opens onto Saigon
 * at night. Then Saigon in chapters (MapHero), Saigon's street names drifting with the scroll, the numbers on a
 * split-flap departure board beside the Bến Thành mark ringed by the metro line 1 stations, the real app on a phone
 * that settles flat as it arrives while a station line follows the steps, then the editorial light section (metro lines
 * on little tracks by status, the group, prototype video, activity photos and sessions, contract) and the closing card
 * under the market's clock, which keeps Saigon time.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
// the map lives on the same server as this page, whatever its domain; a saved copy opened from a file links to the public site
const APP = /^https?:$/.test(location.protocol) ? `${location.origin}/` : 'https://incident404.com/';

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
  saigon: { vi: 'Giờ Sài Gòn', en: 'Saigon time' },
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
/* metro line 1, Bến Thành – Suối Tiên: the stations that ring the mark */
const LINE1 = [
  'Bến Thành',
  'Nhà hát Thành phố',
  'Ba Son',
  'Văn Thánh',
  'Tân Cảng',
  'Thảo Điền',
  'An Phú',
  'Rạch Chiếc',
  'Phước Long',
  'Bình Thái',
  'Thủ Đức',
  'Khu Công nghệ cao',
  'Đại học Quốc gia',
  'Suối Tiên',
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
 * The numbers on a split-flap departure board, beside the Bến Thành mark (Saigon cut in its silhouette) ringed by the
 * stations of metro line 1, slowly turning; on a desktop the mark leans towards the pointer.
 */
function Stats({ lang, over }: { lang: Lang; over?: GroupContent['page'] }) {
  const ref = useRef<HTMLElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // off screen, the floating mark, its glow and the ring pause (class .is-away)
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
    const stopTilt = tilt.current ? startTilt(tilt.current, el) : () => {};
    return () => {
      io.disconnect();
      away.disconnect();
      stopTilt();
    };
  }, []);
  const title = T.statsTitle[lang];
  // numbers written in /mod replace the built-in board, in both languages
  const rows = over?.stats?.length ? over.stats : STATS.map((s) => ({ v: s.v[lang], label: s[lang] }));
  const ring = LINE1.map((s) => s.toUpperCase()).join('  ·  ') + '  ·  ';
  return (
    <section ref={ref} className={`stats ${inView ? 'is-in' : ''}`} id="so-lieu" data-dark>
      <div className="stats__copy">
        <h2 className="stats__title">
          <Line text={title[0]} />
          <span className="hl">
            <Line text={title[1]} delay={120} />
          </span>
        </h2>
        <p className="stats__sub">{over?.statsSub || T.statsSub[lang]}</p>
        <dl className="board">
          {rows.map((s, i) => (
            <div className="board__row" key={s.label + i} style={{ '--i': i } as CSSProperties}>
              <dt aria-label={s.v}>
                <Flaps text={s.v} go={inView} delay={380 + i * 160} />
              </dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="stats__art" aria-hidden="true">
        <div ref={tilt} className="stats__tilt">
          <svg className="ring" viewBox="0 0 400 400">
            <defs>
              <path id="ring-path" d="M22 200a178 178 0 1 1 356 0a178 178 0 1 1 -356 0" />
            </defs>
            <circle className="ring__track" cx="200" cy="200" r="194" />
            <text className="ring__text">
              <textPath href="#ring-path" textLength="1110" lengthAdjust="spacing">
                {ring}
              </textPath>
            </text>
          </svg>
          {/* a train on the ring, the other way round */}
          <div className="ring__orbit">
            <i />
          </div>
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
 * The real app on a phone that settles flat as it arrives and stays in place while the steps scroll past beside it;
 * the step in the middle of the window is the station lit on a line, and the phone's screen slides to it. Phones:
 * each step shows its own screen.
 */
function Showcase({ lang, t }: { lang: Lang; t: (k: Key) => string }) {
  const [on, setOn] = useState(0);
  const [was, setWas] = useState<number | null>(null);
  const last = useRef(0);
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
  // the screen that leaves sinks back while the new one slides up over it
  useEffect(() => {
    if (on === last.current) return;
    setWas(last.current);
    last.current = on;
  }, [on]);
  const title = T.showTitle[lang];
  return (
    <section className="show" id="ung-dung" data-dark>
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
        <div className="show__track" style={{ '--p': on / (SHOTS.length - 1) } as CSSProperties}>
          {/* the steps as stations on a line: the line fills up to the one in view */}
          <span className="show__line" aria-hidden="true">
            <i />
          </span>
          <ol className="show__steps">
            {SHOTS.map((s, i) => (
              <li
                key={s.img}
                ref={(el) => {
                  steps.current[i] = el;
                }}
                data-i={i}
                className={`step ${i === on ? 'is-on' : ''} ${i < on ? 'is-past' : ''}`}
              >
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
        </div>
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
                  className={i === on ? 'is-on' : i === was ? 'was-on' : ''}
                />
              ))}
            </div>
            {/* light runs across the glass when the screen changes */}
            {was !== null && <i className="phone__sheen" key={on} />}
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
  const now = useSaigonTime();
  // the opening: playing (the market builds), opening (the face opens, the page's entrance starts), off
  const [intro, setIntro] = useState<'play' | 'open' | 'off'>(() => (page === 'home' && introWanted() ? 'play' : 'off'));
  const [zoom, setZoom] = useState(false);
  // with the opening, everything below the first screen is built only as the face opens: that work then runs while the
  // visible motion is on the compositor (the iris, the camera zoom), instead of stalling the market being built
  const [rest, setRest] = useState(intro === 'off');
  useReveal(`${page}|${lang}|${rest}`, g.c);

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1011' : '#e2dedd');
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
  }, [page, rest]);

  // local screenshots: /info/?y=1.5 scrolls 1.5 screens down after load (only in a 'vite build --mode shots' build)
  useEffect(() => {
    if (import.meta.env.MODE !== 'shots') return;
    const y = Number(new URLSearchParams(window.location.search).get('y'));
    if (y) window.setTimeout(() => window.scrollTo(0, y * window.innerHeight), 1500);
  }, []);
  // the top bar is cream while a dark section ([data-dark]: the 3D map, the street names, the numbers, the phone) is under it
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
  const endLines = (g.c.page?.endTitle || t('endTitle')).split('\n');
  const endRef = useAway<HTMLElement>();

  return (
    <>
      {intro !== 'off' && (
        <Intro
          lang={lang}
          onOpen={() => {
            setZoom(true);
            setIntro('open');
            // a moment later, once the iris runs on the compositor: building the page then never holds the opening
            window.setTimeout(() => setRest(true), 160);
          }}
          onDone={() => setIntro('off')}
        />
      )}
      <header className={`top ${onScene ? 'top--scene' : ''} ${intro === 'play' ? 'top--hold' : ''}`}>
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
            <MapHero
              lang={lang}
              ready={intro !== 'play'}
              zoom={zoom}
              actions={() => (
                <Sparks className="ch__ctas">
                  <a className="cta cta--coral" href={APP}>
                    {t('openMap')} <ArrowUpRight />
                  </a>
                  <a className="cta cta--glass" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
                    <AndroidIcon /> {t('getAndroid')}
                  </a>
                </Sparks>
              )}
            />
            {rest && (
              <>
                <StreetBand />
                <Stats lang={lang} over={g.c.page} />
                <Showcase lang={lang} t={t} />
                <div className="light">
                  <Live lang={lang} t={t} />
                  <GroupSection {...g} />
                  <section
                    ref={endRef}
                    className="end"
                    data-reveal
                    // an absolute address: a relative url() inside a custom property resolves against the stylesheet (assets/)
                    style={{ '--end-bg': `url("${new URL('./scenes/route-land.webp', document.baseURI).href}")` } as CSSProperties}
                  >
                    {/* the market's clock again, keeping Saigon time */}
                    <BenThanh time={now} street="#f4f1ea" className="end__clock" />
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
          </>
        )}
      </main>

      <Zoom lang={lang} />
      <footer className="foot">
        <span>{t('foot')}</span>
        <span className="foot__links">
          <span className="foot__clock">
            {t('saigon')} <time>{clockText(now)}</time>
          </span>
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
