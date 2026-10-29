import { useEffect, useRef, useState, type ReactNode } from 'react';
import { API_BASE } from '../team/content';
import { ContractPage, GroupSection, MemberPage, useGroup, useReveal, useRoute } from './Group';

/*
 * /info – the HLSG product page and the Nhóm 8 group website in one page, "Bento" style.
 * A product mosaic of pastel cards, each one a working slice of HLSG (phones where the route bends around a metro
 * barrier, verified alerts sliding in, a watch that buzzes before the turn, search typing itself, the platforms), then
 * live metro progress, the three checks and the leaderboard, then the group. Member pages and the contract are hash
 * routes (#/thanh-vien/<slug>, #/hop-dong). One entrance on load, small loops that pause off screen, cards that tilt
 * toward a mouse pointer; no animation library.
 */

type Lang = 'vi' | 'en';
type Theme = 'light' | 'dark';
const APP = 'https://incident404.com/';

const T = {
  navProduct: { vi: 'Sản phẩm', en: 'Product' },
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  navRanks: { vi: 'Xếp hạng', en: 'Leaderboard' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  themeDark: { vi: 'Nền tối', en: 'Dark theme' },
  langOther: { vi: 'English', en: 'Tiếng Việt' },
  h1a: { vi: 'Bỏ qua sự phức tạp.', en: 'Cut through the clutter.' },
  h1b: { vi: 'Đơn giản hoá.', en: 'Simplify.' },
  sub: {
    vi: 'HLSG biết chỗ nào đang rào, đoạn nào sắp kẹt, rồi đưa bạn đi đường khác.',
    en: 'HLSG knows what is fenced off and what is about to jam, then takes you another way.',
  },
  pillDetour: { vi: 'Đã né rào chắn', en: 'Barrier avoided' },
  pillChecked: { vi: 'AI đã kiểm chứng', en: 'Checked by AI' },
  alertsLabel: { vi: 'Cảnh báo đã kiểm chứng', en: 'Verified alerts' },
  now: { vi: 'vừa xong', en: 'just now' },
  devicesTitle: { vi: 'Một bản đồ,\nmọi thiết bị.', en: 'One map,\nevery device.' },
  devicesSub: { vi: 'Sáng / tối, Việt / Anh.', en: 'Light or dark, Vietnamese or English.' },
  watchTag: { vi: 'Wear OS', en: 'Wear OS' },
  watchTitle: { vi: 'Rung trước\nchỗ rẽ', en: 'A buzz before\nevery turn' },
  watchSub: { vi: 'Dẫn đường trên đồng hồ, không cần nhìn điện thoại.', en: 'Turn-by-turn on your wrist, phone stays in your pocket.' },
  watchTurn: { vi: 'Rẽ phải', en: 'Turn right' },
  watchStreet: { vi: 'vào Lê Lợi', en: 'onto Lê Lợi' },
  searchTitle: { vi: 'Tìm kiểu\nngười Việt', en: 'Search the\nVietnamese way' },
  searchHint: { vi: 'không dấu, viết tắt, số nhà, phường mới', en: 'no accents, abbreviations, house numbers, new wards' },
  metroTitle: { vi: 'Tiến độ metro', en: 'Metro progress' },
  metroSub: { vi: 'Theo nguồn báo chí, cập nhật trong bản đồ.', en: 'From press sources, updated in the map.' },
  checksTitle: { vi: 'Ba lớp kiểm chứng', en: 'Three checks' },
  ranksTitle: { vi: 'Bảng xếp hạng', en: 'Leaderboard' },
  ranksSub: { vi: 'Đăng nhập Google, gửi báo cáo, lên bảng.', en: 'Sign in with Google, send reports, climb the board.' },
  ranksEmpty: { vi: 'Bảng đang chờ người đầu tiên.', en: 'Waiting for the first contributor.' },
  points: { vi: 'điểm', en: 'pts' },
  seeAll: { vi: 'Xem bảng', en: 'See the board' },
  groupTitle: { vi: 'Những người làm ra HLSG', en: 'The people behind HLSG' },
  endTitle: { vi: 'Bỏ qua sự phức tạp.\nĐơn giản hoá.', en: 'Cut through the clutter.\nSimplify.' },
  privacy: { vi: 'Quyền riêng tư', en: 'Privacy' },
  foot: { vi: 'Đồ án Kỹ năng mềm · Nhóm 8 · ĐH Khoa học Tự nhiên – ĐHQG-HCM', en: 'Soft Skills project · Group 8 · University of Science – VNU-HCM' },
} as const;
type TFn = (k: keyof typeof T) => string;

const ALERTS = {
  vi: [
    ['Rào chắn metro', 'Thu hẹp 1 làn, nên đi đường song song', 'var(--c-works)'],
    ['Kẹt xe', 'Đông hơn thường lệ vào giờ này', 'var(--c-jam)'],
    ['Ngập nước', 'Ngập nửa bánh xe, 3 người đã xác nhận', 'var(--c-flood)'],
  ],
  en: [
    ['Metro works', 'One lane closed, take the parallel road', 'var(--c-works)'],
    ['Traffic jam', 'Busier than usual for this hour', 'var(--c-jam)'],
    ['Flooding', 'Half a wheel deep, confirmed by 3 people', 'var(--c-flood)'],
  ],
} as const;
const QUERIES = ['hcmue', '227 nguyen van cu', 'cho ben thanh', 'bv cho ray q5', 'landmark 81'];
const CHECKS = {
  vi: [
    ['Ảnh tại chỗ', 'xoá vị trí và thông tin máy'],
    ['AI kiểm tra hai lượt', 'và đối chiếu tốc độ thực tế'],
    ['Cộng đồng + kiểm duyệt viên', 'báo cáo giả không được đăng'],
  ],
  en: [
    ['Photo on the spot', 'location and device data stripped'],
    ['Two AI checks', 'plus real traffic speeds'],
    ['Community + moderators', 'fake reports are never published'],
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
const Check = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20" />
  </svg>
);
const TurnRight = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 20v-7a4 4 0 0 1 4-4h8M15 5l4 4-4 4" />
  </svg>
);
const Mark = ({ size = 26 }: { size?: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="var(--coral)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="44" cy="17" r="3.8" fill="none" stroke="var(--coral)" strokeWidth="3" />
    <circle cx="20" cy="47" r="4.6" fill="var(--coral)" />
  </svg>
);
const DEVICE_ICONS: Record<string, ReactNode> = {
  Web: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="3" />
      <path d="M3 9h18M6.5 6.8h.01M9 6.8h.01" strokeLinecap="round" />
    </svg>
  ),
  Android: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" strokeLinecap="round" />
    </svg>
  ),
  iPhone: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="3.5" />
      <path d="M10.5 5h3" strokeLinecap="round" />
    </svg>
  ),
  'Wear OS': (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="6" />
      <path d="M9 6.5l.8-4h4.4l.8 4M9 17.5l.8 4h4.4l.8-4M12 9.5V12l1.6 1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/** A tiny map on a phone screen: the old route runs into the barrier, the new one bends around it (drawn in a loop). */
function PhoneMap({ variant }: { variant: 'back' | 'front' }) {
  return (
    <svg className="phone__map" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="200" height="300" className="pm-land" />
      <path d="M150 -10 C 130 80, 190 150, 160 310" className="pm-water" />
      <g className="pm-grid">
        {[20, 62, 104, 146, 188].map((x) => (
          <path key={`x${x}`} d={`M${x} -10 L${x - 40} 310`} />
        ))}
        {[30, 90, 150, 210, 270].map((y) => (
          <path key={`y${y}`} d={`M-10 ${y} L210 ${y + 24}`} />
        ))}
      </g>
      <path d="M-10 250 C 60 220, 90 170, 120 130 S 170 60, 220 30" className="pm-road" />
      <path d="M40 -10 C 50 100, 30 200, 50 310" className="pm-road pm-road--thin" />
      {variant === 'back' ? (
        <>
          <path d="M30 240 C 70 215, 95 170, 120 130" className="pm-route pm-route--old" />
          <g transform="translate(120 130) rotate(-40)">
            <rect x="-14" y="-6" width="28" height="12" rx="3" className="pm-barrier" />
          </g>
        </>
      ) : (
        <>
          <path d="M30 240 C 70 215, 95 170, 120 130 S 160 70, 175 50" className="pm-route pm-route--blocked" />
          <path d="M30 240 C 60 222, 70 200, 74 180 C 78 140, 100 110, 132 100 S 165 70, 175 50" pathLength={1} className="pm-route pm-route--new" />
          <g transform="translate(108 148) rotate(-40)">
            <rect x="-12" y="-5" width="24" height="10" rx="3" className="pm-barrier" />
          </g>
          <circle cx="108" cy="148" r="16" className="pm-pulse" />
          <circle cx="30" cy="240" r="6" className="pm-start" />
          <circle cx="175" cy="50" r="7" className="pm-end" />
        </>
      )}
    </svg>
  );
}

/** Pauses an interval-driven loop while its element is off screen or the tab is hidden. */
function useLoop(ref: React.RefObject<HTMLElement | null>, everyMs: number, step: () => void) {
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (reduced()) return;
    let visible = true;
    const io = new IntersectionObserver((e) => (visible = e[0].isIntersecting));
    if (ref.current) io.observe(ref.current);
    const id = window.setInterval(() => visible && !document.hidden && stepRef.current(), everyMs);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [ref, everyMs]);
}

/** Toasts that take turns: a new verified alert slides in every few seconds while the card is on screen. */
function AlertToasts({ lang, t }: { lang: Lang; t: TFn }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, 3600, () => setI((n) => n + 1));
  const list = ALERTS[lang];
  const [title, text, color] = list[i % list.length];
  return (
    <div className="toast-wrap" ref={ref}>
      <div className="toast-ledge" />
      <div className="toast" key={i}>
        <span className="toast__dot" style={{ background: color }} />
        <div className="toast__body">
          <b>
            {title}
            <span className="toast__ok" title={t('pillChecked')}>
              <Check />
            </span>
          </b>
          <span>{text}</span>
        </div>
        <time>{t('now')}</time>
      </div>
    </div>
  );
}

/** A round watch face counting down to the turn; it buzzes (shake + rings) when the turn comes, then starts again. */
function WatchFace({ t }: { t: TFn }) {
  const [m, setM] = useState(200);
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, 120, () => setM((v) => (v <= 0 ? 200 : v - 10)));
  return (
    <div className={`watch ${m <= 30 ? 'is-buzz' : ''}`} ref={ref} aria-hidden="true">
      <span className="watch__ring" />
      <span className="watch__ring watch__ring--2" />
      <div className="watch__face">
        <span className="watch__arrow">
          <TurnRight />
        </span>
        <b className="watch__m">{m} m</b>
        <span className="watch__turn">{t('watchTurn')}</span>
        <span className="watch__street">{t('watchStreet')}</span>
      </div>
    </div>
  );
}

/** The search field types a few real queries, one letter at a time, then clears and moves on. */
function TypedSearch() {
  const [text, setText] = useState(QUERIES[0]);
  const ref = useRef<HTMLDivElement>(null);
  const st = useRef({ q: 0, n: QUERIES[0].length, dir: -1, hold: 18 });
  useLoop(ref, 85, () => {
    const s = st.current;
    if (s.hold > 0) return void s.hold--;
    s.n += s.dir;
    if (s.n <= 0) {
      s.q = (s.q + 1) % QUERIES.length;
      s.dir = 1;
      s.n = 0;
    } else if (s.n >= QUERIES[s.q].length) {
      s.dir = -1;
      s.hold = 22;
    }
    setText(QUERIES[s.q].slice(0, Math.max(0, s.n)));
  });
  return (
    <div className="search-bar" ref={ref}>
      <span className="search-bar__icon">
        <SearchIcon />
      </span>
      <span className="search-bar__text">
        {text}
        <i className="caret" aria-hidden="true" />
      </span>
    </div>
  );
}

/** Words that rise out of a blur one after another (aria-label keeps the sentence whole for screen readers). */
function Words({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <span className="words" aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} className="word" aria-hidden="true" style={{ animationDelay: `${start + i * 0.07}s` }}>
          {w}{' '}
        </span>
      ))}
    </span>
  );
}

/**
 * Cards lean a little toward a mouse pointer (desktop only): one listener for the page, one rAF per move, only
 * transform changes. Touch screens and reduced motion get flat cards.
 */
function useTilt() {
  useEffect(() => {
    if (reduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let card: HTMLElement | null = null;
    let raf = 0;
    let ev: PointerEvent | null = null;
    const reset = (el: HTMLElement | null) => el && (el.style.transform = '');
    const frame = () => {
      raf = 0;
      if (!ev || !card) return;
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-y * 3).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateY(-2px)`;
    };
    const move = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tilt]');
      if (el !== card) {
        reset(card);
        card = el;
      }
      ev = e;
      if (card && !raf) raf = requestAnimationFrame(frame);
    };
    const leave = () => {
      reset(card);
      card = null;
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);
}

/** Adds `is-in` once the element scrolls into view. */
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

function More({ lang, t }: { lang: Lang; t: TFn }) {
  const [ref, inView] = useInView<HTMLElement>();
  const [metro, setMetro] = useState<MetroProject[] | null>(null);
  const [top, setTop] = useState<Contributor[] | null>(null);
  useEffect(() => {
    if (!inView) return;
    fetch(`${API_BASE}/api/metro/projects`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { projects?: MetroProject[] } | null) => setMetro(j?.projects ?? []))
      .catch(() => setMetro([]));
    fetch(`${API_BASE}/api/leaderboard?limit=3`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { top?: Contributor[] } | null) => setTop(j?.top ?? []))
      .catch(() => setTop([]));
  }, [inView]);
  return (
    <section ref={ref} className={`more ${inView ? 'is-in' : ''}`}>
      <article className="card card--metro" data-tilt>
        <h2>{t('metroTitle')}</h2>
        <p className="card__sub">{t('metroSub')}</p>
        <ul className="metro">
          {(metro ?? []).slice(0, 4).map((m) => (
            <li key={m.id}>
              <i style={{ background: m.colour }} />
              <span>{m.name[lang]}</span>
              <b className={`metro__st metro__st--${m.status}`}>{STATUS[m.status][lang]}</b>
            </li>
          ))}
        </ul>
        <a className="link" href={APP}>
          {t('openMap')} <ArrowUpRight />
        </a>
      </article>
      <article className="card card--checks" data-tilt>
        <h2>{t('checksTitle')}</h2>
        <ol className="checks">
          {CHECKS[lang].map(([h, p], i) => (
            <li key={h} style={{ animationDelay: `${0.25 + i * 0.35}s` }}>
              <span className="checks__ring">
                <Check />
              </span>
              <div>
                <b>{h}</b>
                <span>{p}</span>
              </div>
            </li>
          ))}
        </ol>
      </article>
      <article className="card card--ranks" data-tilt>
        <h2>{t('ranksTitle')}</h2>
        <p className="card__sub">{t('ranksSub')}</p>
        <ol className="ranks">
          {top && top.length === 0 && <li className="ranks__empty">{t('ranksEmpty')}</li>}
          {(top ?? []).map((c, i) => (
            <li key={c.id}>
              <span className="ranks__n">{i + 1}</span>
              <span className="ranks__av">{c.picture ? <img src={c.picture} alt="" referrerPolicy="no-referrer" loading="lazy" /> : c.name.slice(0, 1)}</span>
              <span className="ranks__name">{c.name}</span>
              <b>
                {c.points} <small>{t('points')}</small>
              </b>
            </li>
          ))}
        </ol>
        <a className="link" href="/xep-hang">
          {t('seeAll')} <ArrowUpRight />
        </a>
      </article>
    </section>
  );
}

function Mosaic({ lang, t }: { lang: Lang; t: TFn }) {
  const lines = (s: string) => s.split('\n').flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));
  return (
    <div className="mosaic-wrap" id="san-pham">
      <div className="stage">
        <section className="card notif" aria-label={t('alertsLabel')} data-tilt>
          <AlertToasts lang={lang} t={t} />
        </section>

        <section className="card devices" data-tilt>
          <h2>{lines(t('devicesTitle'))}</h2>
          <p className="card__sub">{t('devicesSub')}</p>
          <div className="chips">
            <div className="chip-row r1">
              <span className="chip">{DEVICE_ICONS.Web} Web</span>
            </div>
            <div className="chip-row r2">
              <span className="chip">{DEVICE_ICONS.Android} Android</span>
              <span className="chip">{DEVICE_ICONS.iPhone} iPhone</span>
            </div>
          </div>
          <span className="chip chip--wear">{DEVICE_ICONS['Wear OS']} Wear OS</span>
        </section>

        <section className="card hero">
          <div className="hero__copy">
            <h1>
              <Words text={t('h1a')} start={0.25} />
              <br />
              <span className="hl">
                <Words text={t('h1b')} start={0.55} />
              </span>
            </h1>
            <p className="card__sub">{t('sub')}</p>
            <div className="ctas">
              <a className="pill pill--lg" href={APP}>
                {t('openMap')} <ArrowUpRight />
              </a>
            </div>
          </div>
          <div className="illo" aria-hidden="true">
            <div className="phone phone--back">
              <PhoneMap variant="back" />
            </div>
            <div className="phone phone--front">
              <PhoneMap variant="front" />
            </div>
            <span className="badge badge--detour">
              <span className="badge__tick">
                <Check />
              </span>
              {t('pillDetour')}
            </span>
            <span className="badge badge--ai">
              <span className="badge__tick">
                <Check />
              </span>
              {t('pillChecked')}
            </span>
          </div>
        </section>

        <section className="card wear" data-tilt>
          <span className="tag">{t('watchTag')}</span>
          <h2>{lines(t('watchTitle'))}</h2>
          <p className="card__sub">{t('watchSub')}</p>
          <WatchFace t={t} />
        </section>

        <section className="card search" data-tilt>
          <div>
            <h2>{lines(t('searchTitle'))}</h2>
            <p className="card__sub">{t('searchHint')}</p>
          </div>
          <TypedSearch />
        </section>
      </div>
    </div>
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
  const t: TFn = (k) => T[k][lang];
  const g = useGroup(lang);
  const route = useRoute();
  const member = route.startsWith('thanh-vien/') ? g.c.members.find((m) => m.slug === route.slice('thanh-vien/'.length)) : undefined;
  const page = member ? `m:${member.slug}` : route === 'hop-dong' ? 'contract' : 'home';
  useReveal(`${page}|${lang}|${JSON.stringify(g.c).length}`);
  useTilt();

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e0e0d' : '#efeee9');
  }, [theme]);
  // back on the home page from a member page (#nhom, #video…): the section exists only after this render
  useEffect(() => {
    if (page !== 'home' || !route || route.includes('/')) return;
    requestAnimationFrame(() => document.getElementById(route)?.scrollIntoView({ block: 'start' }));
  }, [page, route]);

  // one entrance on load, then the authored static design (theme.js adds motion-pending before the first paint)
  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains('motion-pending')) return;
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      html.classList.replace('motion-pending', 'entrance-run');
      window.setTimeout(() => html.classList.remove('entrance-run'), 2200);
    };
    void Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 700))]).then(run);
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
  const lines = (s: string) => s.split('\n').flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));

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
            <Mosaic lang={lang} t={t} />
            <More lang={lang} t={t} />
            <h2 className="section-title" data-reveal>
              {t('groupTitle')}
            </h2>
            <GroupSection {...g} />
            <section className="end">
              <Mark size={48} />
              <h2 className="end__title">{lines(t('endTitle'))}</h2>
              <a className="pill pill--lg pill--coral" href={APP}>
                {t('openMap')} <ArrowUpRight />
              </a>
            </section>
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
