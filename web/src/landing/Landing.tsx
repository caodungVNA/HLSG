import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/*
 * HLSG product landing page (/gioi-thieu): dark and cinematic – full-screen background videos that fade in and out,
 * "liquid glass" panels (near-invisible fill + gradient stroke via CSS masks), headings that blur in word by word.
 * Plain CSS + IntersectionObserver (no animation library). Vietnamese / English, same choice as /nhom (hlsg.lang).
 */

type Lang = 'vi' | 'en';
const HERO_VIDEO = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260619_191346_9d19d66e-86a4-47f7-8dc6-712c1788c3b2.mp4';
// city towers at golden hour (MotionSites free background, 24 MB): loaded only near the section, never on phones
const CAPS_VIDEO = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261022_042705_33276241-8c58-4a03-b4e8-765d6c616afd.mp4';
const APP = 'https://incident404.com/';
const REPO = 'https://gitlab.com/cttdung2620/TrackerRT';

const T = {
  navFeatures: { vi: 'Tính năng', en: 'Features' },
  navMap: { vi: 'Bản đồ', en: 'Map' },
  navGroup: { vi: 'Nhóm 8', en: 'Group 8' },
  navCode: { vi: 'Mã nguồn', en: 'Source' },
  openMap: { vi: 'Mở bản đồ', en: 'Open the map' },
  badge: { vi: 'HLSG – Hết Lạc Sài Gòn · bản đồ cho mùa thi công metro', en: 'HLSG – HCMC Line Smart Guide · a map for the metro years' },
  headline: { vi: 'Tránh rào chắn metro, đi đâu cũng không lạc', en: 'Dodge the metro works — never lose your way' },
  sub: {
    vi: 'HLSG dự đoán đoạn nào sắp kẹt, chỗ nào đang rào chắn vì thi công metro, rồi gợi ý đường né và chia luồng để không ai bị dồn vào cùng một tuyến. Miễn phí, không cần đăng nhập.',
    en: 'HLSG predicts which stretches are about to jam and where metro works have closed the road, then suggests detours and spreads traffic so nobody gets funnelled onto the same route. Free, no sign-in.',
  },
  watch: { vi: 'Xem video prototype', en: 'Watch the prototype' },
  meetTeam: { vi: 'Gặp Nhóm 8', en: 'Meet Group 8' },
  shotAlt: {
    vi: 'Bản đồ HLSG ở nền tối: mỗi đoạn đường tô xanh, vàng hoặc đỏ so với chính nó vào khung giờ này, tuyến metro số 1 và nút Báo cáo',
    en: 'The HLSG map in dark mode: each road coloured green, amber or red against its own usual traffic at this hour, metro line 1 and the Report button',
  },
  shotCaption: { vi: 'Bản đồ HLSG thật: đường càng cam là càng đông hơn thường lệ vào giờ này.', en: 'The real HLSG map: the more orange a road, the busier it is than usual for this hour.' },
  endTitle: { vi: 'Mở bản đồ, không cần đăng nhập', en: 'Open the map — no sign-in' },
  privacy: { vi: 'Quyền riêng tư', en: 'Privacy' },
  stat1: { vi: 'Địa điểm tìm được ngay, kể cả viết tắt và không dấu', en: 'Places found instantly, even abbreviated or without accents' },
  stat2: { vi: 'Phương án tuyến cho mỗi chuyến, tự tránh rào chắn', en: 'Route options per trip, avoiding closures' },
  trust: { vi: 'Một bản đồ, chạy trên mọi nền tảng', en: 'One map, on every platform' },
  capsTitle: { vi: 'Bản đồ cho mùa\nthi công metro', en: 'A map built for\nthe metro years' },
  c1: { vi: 'Dự đoán kẹt xe', en: 'Congestion forecast' },
  c1Tags: { vi: ['Giờ cao điểm', 'TomTom', 'GPS ẩn danh', 'Xanh – vàng – đỏ'], en: ['Rush hours', 'TomTom', 'Anonymous GPS', 'Green – amber – red'] },
  c1Body: {
    vi: 'Mỗi đoạn đường được so với chính nó vào khung giờ này: mô hình học từ lịch sử, dữ liệu TomTom và tốc độ GPS ẩn danh – biết trước đoạn nào sắp đông.',
    en: 'Every road is compared with itself at this hour: a model learned from history, TomTom data and anonymous GPS speeds – know which stretch is about to fill up.',
  },
  c2: { vi: 'Né rào chắn metro', en: 'Route around the works' },
  c2Tags: { vi: ['A*', '5 phương án', 'Chia luồng', 'Dẫn đường giọng nói'], en: ['A*', '5 options', 'Traffic splitting', 'Voice guidance'] },
  c2Body: {
    vi: 'Tìm đường tự tránh đoạn đang rào chắn, đưa tối đa 5 phương án và chia bớt người sang tuyến khác để không ai bị dồn vào một đường.',
    en: 'Routing skips stretches that are fenced off, offers up to 5 options and moves part of the traffic to other routes so no single road gets swamped.',
  },
  c3: { vi: 'Cảnh báo đã kiểm chứng', en: 'Verified alerts' },
  c3Tags: { vi: ['Ảnh + AI duyệt', 'Cộng đồng xác nhận', 'Kiểm duyệt viên', 'Camera phạt nguội'], en: ['Photo + AI review', 'Community checks', 'Moderators', 'Speed cameras'] },
  c3Body: {
    vi: 'Báo cáo kèm ảnh được AI kiểm tra hai lượt và đối chiếu tốc độ thực tế; trường hợp chưa chắc do người kiểm duyệt quyết định. Báo cáo giả không được đăng.',
    en: 'Photo reports are checked twice by AI and against real speeds; unclear cases go to a human moderator. Fake reports never get published.',
  },
  foot: { vi: 'Đồ án Kỹ năng mềm · Nhóm 8 · ĐH Khoa học Tự nhiên – ĐHQG-HCM', en: 'Soft Skills project · Group 8 · University of Science – VNU-HCM' },
} as const;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/* ---------- icons ---------- */
const ArrowUpRight = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7" />
    <path d="M7 7h10v10" />
  </svg>
);
const Play = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
    <polygon points="6 4 20 12 6 20 6 4" />
  </svg>
);
const PinIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const ForkIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="5" r="2" />
    <circle cx="6" cy="5" r="2" />
    <path d="M6 7v10M6 13c0-4 12-2 12-6" />
  </svg>
);
const TrafficIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M20 10h-3V8.86c1.72-.45 3-2 3-3.86h-3V4c0-.55-.45-1-1-1H8c-.55 0-1 .45-1 1v1H4c0 1.86 1.28 3.41 3 3.86V10H4c0 1.86 1.28 3.41 3 3.86V15H4c0 1.86 1.28 3.41 3 3.86V20c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-1.14c1.72-.45 3-2 3-3.86h-3v-1.14c1.72-.45 3-2 3-3.86zm-8 9c-1.11 0-2-.9-2-2s.89-2 2-2c1.1 0 2 .9 2 2s-.89 2-2 2zm0-5c-1.11 0-2-.9-2-2s.89-2 2-2c1.1 0 2 .9 2 2s-.89 2-2 2zm0-5c-1.11 0-2-.9-2-2 0-1.11.89-2 2-2 1.1 0 2 .89 2 2 0 1.1-.89 2-2 2z" />
  </svg>
);
const RouteIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M19 15.18V7c0-2.21-1.79-4-4-4s-4 1.79-4 4v10c0 1.1-.9 2-2 2s-2-.9-2-2V8.82C8.16 8.4 9 7.3 9 6c0-1.66-1.34-3-3-3S3 4.34 3 6c0 1.3.84 2.4 2 2.82V17c0 2.21 1.79 4 4 4s4-1.79 4-4V7c0-1.1.9-2 2-2s2 .9 2 2v8.18c-1.16.41-2 1.51-2 2.82 0 1.66 1.34 3 3 3s3-1.34 3-3c0-1.3-.84-2.4-2-2.82z" />
  </svg>
);
const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
  </svg>
);
const Mark = () => (
  <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
    <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="#f0533c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="44" cy="17" r="3.8" fill="none" stroke="#f0533c" strokeWidth="3" />
    <circle cx="20" cy="47" r="4.6" fill="#f0533c" />
  </svg>
);

/**
 * Background video that fades in when its first frame is ready and fades out just before it loops, so the loop never
 * jumps. `lazy` waits until the section is near the screen before downloading. Skipped when the visitor asked for less
 * motion or less data (the black background stays).
 */
function FadingVideo({ src, className, style, lazy = false, desktopOnly = false }: { src: string | string[]; className?: string; style?: CSSProperties; lazy?: boolean; desktopOnly?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const list = Array.isArray(src) ? src : [src];
  const [idx, setIdx] = useState(0);
  const [load, setLoad] = useState(!lazy);
  const skip = reduced() || saveData() || (desktopOnly && window.matchMedia('(max-width: 767px)').matches);

  useEffect(() => {
    if (!lazy || skip) return;
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && (setLoad(true), io.disconnect()), { rootMargin: '400px 0px' });
    io.observe(v);
    return () => io.disconnect();
  }, [lazy, skip]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !load || skip) return;
    let raf = 0;
    let fadingOut = false;
    const fade = (to: number, ms: number) => {
      cancelAnimationFrame(raf);
      const from = Number(v.style.opacity || 0);
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / ms);
        v.style.opacity = String(from + (to - from) * k);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const onLoaded = () => {
      fadingOut = false;
      fade(1, 500);
    };
    const onTime = () => {
      if (!fadingOut && v.duration && v.duration - v.currentTime <= 0.55) {
        fadingOut = true;
        fade(0, 550);
      }
    };
    const onEnded = () => {
      if (list.length > 1) setIdx((i) => (i + 1) % list.length);
      else {
        v.currentTime = 0;
        void v.play().catch(() => {});
        onLoaded();
      }
    };
    v.addEventListener('loadeddata', onLoaded);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', onEnded);
    if (v.readyState >= 2) onLoaded();
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener('loadeddata', onLoaded);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', onEnded);
    };
  }, [load, idx, skip, list.length]);

  if (skip) return null;
  return <video ref={ref} className={className} style={{ ...style, opacity: 0 }} src={load ? list[idx] : undefined} autoPlay muted playsInline preload={lazy ? 'none' : 'auto'} aria-hidden="true" />;
}

/** Adds `is-in` once the element scrolls into view (blur-in text and cards). */
function useInView<T extends HTMLElement>(threshold = 0.1) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced() || !('IntersectionObserver' in window)) return setInView(true);
    const io = new IntersectionObserver((e) => e[0].isIntersecting && (setInView(true), io.disconnect()), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/** Word-by-word blur-in: each word starts blurred, transparent and 50px low, 100 ms after the one before. */
function BlurText({ text, className, as: Tag = 'h1' }: { text: string; className?: string; as?: 'h1' | 'h2' }) {
  const [ref, inView] = useInView<HTMLHeadingElement>(0.1);
  const lines = text.split('\n');
  let n = 0;
  return (
    <Tag ref={ref} className={`blur-text ${inView ? 'is-in' : ''} ${className ?? ''}`} aria-label={text.replace('\n', ' ')}>
      {lines.map((line, li) => (
        <span className="blur-text__line" key={li} aria-hidden="true">
          {line.split(' ').map((w) => (
            <span className="blur-text__word" key={n} style={{ animationDelay: `${n++ * 100}ms` }}>
              {w}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

function In({ delay, children, className, as: Tag = 'div' }: { delay: number; children: ReactNode; className?: string; as?: 'div' | 'p' }) {
  return (
    <Tag className={`rise ${className ?? ''}`} style={{ animationDelay: `${delay}s` }}>
      {children}
    </Tag>
  );
}

function Card({ icon, title, tags, body, i }: { icon: ReactNode; title: string; tags: readonly string[]; body: string; i: number }) {
  const [ref, inView] = useInView<HTMLElement>(0.2);
  return (
    <article ref={ref} className={`cap liquid-glass ${inView ? 'is-in' : ''}`} style={{ transitionDelay: `${i * 120}ms` }}>
      <div className="cap__top">
        <span className="cap__icon liquid-glass">{icon}</span>
        <ul className="cap__tags">
          {tags.map((t) => (
            <li key={t} className="liquid-glass">
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="cap__fill" />
      <h3 className="font-heading">{title}</h3>
      <p>{body}</p>
    </article>
  );
}

export default function Landing() {
  const [lang, setLang] = useState<Lang>(() => {
    // ?lang=vi / ?lang=en makes a shareable link in one language
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'vi' || q === 'en') return q;
    try {
      const v = localStorage.getItem('hlsg.lang');
      if (v === 'vi' || v === 'en') return v;
    } catch {
      /* private mode */
    }
    return navigator.language.startsWith('en') ? 'en' : 'vi';
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? 'HLSG – Dodge the metro works — never lose your way' : 'HLSG – Tránh rào chắn metro, đi đâu cũng không lạc';
  }, [lang]);
  const t = <K extends keyof typeof T>(k: K) => T[k][lang] as (typeof T)[K]['vi'];
  // the prototype video lives on /nhom (edited in /mod); until it exists the link says what is really there
  const [hasVideo, setHasVideo] = useState(false);
  useEffect(() => {
    fetch('/api/group')
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { content?: { video?: { url?: string | null } } | null } | null) => setHasVideo(!!j?.content?.video?.url))
      .catch(() => {});
  }, []);
  const toggle = () =>
    setLang((v) => {
      const next = v === 'vi' ? 'en' : 'vi';
      try {
        localStorage.setItem('hlsg.lang', next);
      } catch {
        /* ignore */
      }
      return next;
    });

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="hero">
        <FadingVideo src={HERO_VIDEO} className="hero__video" style={{ width: '120%', height: '120%' }} desktopOnly />
        <div className="hero__shade" />

        <nav className="nav">
          <a className="nav__logo liquid-glass" href={APP} aria-label="HLSG">
            <Mark />
          </a>
          <div className="nav__pill liquid-glass">
            <a href="#tinh-nang">{t('navFeatures')}</a>
            <a href={APP}>{t('navMap')}</a>
            <a href="/nhom/">{t('navGroup')}</a>
            <a href={REPO} target="_blank" rel="noreferrer" className="nav__ext">
              {t('navCode')} <ArrowUpRight />
            </a>
            <a className="nav__cta" href={APP}>
              {t('openMap')} <ArrowUpRight />
            </a>
          </div>
          <a className="nav__cta-m" href={APP}>
            {t('openMap')} <ArrowUpRight />
          </a>
          <button type="button" className="nav__lang liquid-glass" onClick={toggle} aria-label={lang === 'vi' ? 'English' : 'Tiếng Việt'}>
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>
        </nav>

        <div className="hero__main">
          <In delay={0.15} className="badge liquid-glass">
            <i aria-hidden="true" /> {t('badge')}
          </In>
          <BlurText key={lang} text={t('headline')} className="hero__title font-heading" />
          <In delay={0.45} as="p" className="hero__sub">
            {t('sub')}
          </In>
          <In delay={0.6} className="hero__ctas">
            <a className="btn-glass liquid-glass-strong" href={APP}>
              {t('openMap')} <ArrowUpRight />
            </a>
            <a className="btn-plain" href="/nhom/">
              {hasVideo ? <Play /> : null} {hasVideo ? t('watch') : t('meetTeam')}
            </a>
          </In>
          <In delay={0.75} className="stats">
            <div className="stat liquid-glass">
              <PinIcon />
              <b className="font-heading">180k+</b>
              <span>{t('stat1')}</span>
            </div>
            <div className="stat liquid-glass">
              <ForkIcon />
              <b className="font-heading">5</b>
              <span>{t('stat2')}</span>
            </div>
          </In>
        </div>

        <In delay={0.85} className="trust">
          <span className="liquid-glass">{t('trust')}</span>
          <ul>
            {['Web', 'Android', 'iPhone', 'Wear OS'].map((p) => (
              <li key={p} className="font-heading">
                {p}
              </li>
            ))}
          </ul>
        </In>
      </section>

      {/* ---------------- Capabilities ---------------- */}
      <section className="caps" id="tinh-nang">
        <FadingVideo src={CAPS_VIDEO} className="caps__video" lazy desktopOnly />
        <div className="caps__shade" />
        <div className="caps__inner">
          <header>
            <BlurText key={lang} as="h2" text={t('capsTitle')} className="caps__title font-heading" />
          </header>
          <figure className="shot">
            <img src="./map-hlsg.webp" width={1440} height={900} alt={t('shotAlt')} loading="lazy" decoding="async" />
            <figcaption>{t('shotCaption')}</figcaption>
          </figure>
          <div className="caps__grid">
            <Card i={0} icon={<TrafficIcon />} title={t('c1')} tags={t('c1Tags')} body={t('c1Body')} />
            <Card i={1} icon={<RouteIcon />} title={t('c2')} tags={t('c2Tags')} body={t('c2Body')} />
            <Card i={2} icon={<ShieldIcon />} title={t('c3')} tags={t('c3Tags')} body={t('c3Body')} />
          </div>
          <div className="end">
            <h2 className="end__title font-heading">{t('endTitle')}</h2>
            <a className="end__btn" href={APP}>
              {t('openMap')} <ArrowUpRight />
            </a>
          </div>
          <footer className="foot">
            <span>{t('foot')}</span>
            <span>
              <a href="/nhom/">{t('navGroup')}</a> · <a href={APP}>{t('navMap')}</a> · <a href="/privacy">{t('privacy')}</a>
            </span>
          </footer>
        </div>
      </section>
    </>
  );
}
