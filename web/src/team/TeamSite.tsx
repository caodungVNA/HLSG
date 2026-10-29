import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { media, useSavedContent } from './content';
import { defaultContent, initials, PRODUCT, UI, videoEmbed, type GroupContent, type Lang, type Member } from './data';

/*
 * Group website (/nhom): hand-drawn and minimal, in Vietnamese or English, light or dark. Warm paper, one coral ink, a
 * handwriting font for titles, sketchy borders and doodles that draw themselves once on screen. Content comes from /mod
 * ("Website nhóm"); empty parts show a short note. No WebGL, no animation library: CSS + one IntersectionObserver.
 */

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

/** Smooth wheel scrolling on desktop (touch keeps the native feel); off when the visitor asked for less motion. */
let lenis: Lenis | null = null;
function useSmoothPage() {
  useEffect(() => {
    if (reduced()) return;
    lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1 });
    let id = 0;
    const raf = (t: number) => {
      lenis?.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(id);
      lenis?.destroy();
      lenis = null;
    };
  }, []);
}
const go = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -72 });
  else el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
  // keyboard and screen-reader users continue from the section they jumped to
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
};

/** #/thanh-vien/<slug>, #/hop-dong, or the home page. */
function useRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => {
      setRoute(get());
      window.scrollTo(0, 0);
      lenis?.scrollTo(0, { immediate: true });
      requestAnimationFrame(() => {
        const h = document.querySelector<HTMLElement>('main h1');
        if (h) {
          h.setAttribute('tabindex', '-1');
          h.focus({ preventScroll: true });
        }
      });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Fades blocks in (and draws their doodles) the first time they scroll into view. */
function useReveal(dep: unknown) {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')];
    if (!('IntersectionObserver' in window) || reduced()) {
      els.forEach((e) => e.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

/* ---------- doodles (one stroke each, drawn with pathLength=1 so CSS can animate them) ---------- */
const Squiggle = () => (
  <svg className="t-squiggle" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 9 C 18 2, 28 14, 44 8 S 70 2, 86 8 S 108 12, 118 6" />
  </svg>
);
const Scribble = () => (
  <svg className="t-scribble t-draw" viewBox="0 0 100 100" aria-hidden="true">
    <path pathLength={1} d="M52 5 C 78 4, 96 23, 95 50 C 94 77, 73 96, 48 95 C 22 94, 4 74, 5 48 C 6 23, 27 6, 58 8" />
  </svg>
);
const Arrow = ({ className = '' }: { className?: string }) => (
  <svg className={`t-arrow t-draw ${className}`} viewBox="0 0 120 70" aria-hidden="true">
    <path pathLength={1} d="M6 12 C 30 60, 70 66, 104 40" />
    <path pathLength={1} d="M90 30 L 106 39 L 94 54" />
  </svg>
);
const ExtIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17 L17 7 M8 7 h9 v9" />
  </svg>
);
const SunIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
const Pencil = () => (
  <svg className="t-pencil" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M8 40 L 11 30 L 33 8 L 40 15 L 18 37 Z M 29 12 L 36 19 M 8 40 L 18 37" />
  </svg>
);
export function MarkHlsg({ size = 64 }: { size?: number }) {
  return (
    <svg className="t-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path className="t-mark__road" pathLength={1} d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" />
      <circle cx="44" cy="17" r="3.8" className="t-mark__start" />
      <circle cx="20" cy="47" r="4.6" className="t-mark__end" />
    </svg>
  );
}
export function Mark8({ size = 64 }: { size?: number }) {
  return (
    <svg className="t-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path className="t-mark__road" pathLength={1} d="M32 15 C 22 15 22 29 32 31 C 42 33 42 49 32 49 C 22 49 22 33 32 31 C 42 29 42 15 32 15 Z" />
    </svg>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="t-empty" data-reveal>
      <Pencil />
      <p>{children}</p>
    </div>
  );
}
function Title({ children, id, note }: { children: string; id?: string; note?: string }) {
  return (
    <header className="t-title" id={id} data-reveal>
      <h2>
        <span>
          {children}
          <Squiggle />
        </span>
      </h2>
      {note && <p className="t-title__note">{note}</p>}
    </header>
  );
}
function Avatar({ m, size }: { m: Member; size: number }) {
  return (
    <span className="t-avatar" style={{ width: size, height: size, '--accent': m.accent, '--s': `${size}px` } as CSSProperties}>
      {m.photo ? <img src={media(m.photo)} alt="" loading="lazy" decoding="async" /> : <b>{initials(m.name)}</b>}
      <Scribble />
    </span>
  );
}

export default function TeamSite() {
  useSmoothPage();
  const saved = useSavedContent();
  const route = useRoute();

  const [lang, setLang] = useState<Lang>(() => (read('hlsg.lang') as Lang) || (navigator.language.startsWith('en') ? 'en' : 'vi'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (read('hlsg.theme') as 'light' | 'dark') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('lang', lang);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#17150f' : '#faf6ef');
  }, [theme, lang]);
  const t = <K extends keyof typeof UI>(k: K, vars?: Record<string, string | number>) => {
    const s = (UI[k] as { vi: string; en: string })[lang];
    return vars ? s.replace(/\{(\w+)\}/g, (_, n) => String(vars[n] ?? '')) : s;
  };

  // the group's own content if it saved any, otherwise the defaults in the current language
  const c: GroupContent = saved ?? defaultContent(lang);
  const member = route.startsWith('thanh-vien/') ? c.members.find((m) => m.slug === route.slice('thanh-vien/'.length)) : undefined;
  const page = member ? `m:${member.slug}` : route === 'hop-dong' ? 'contract' : 'home';
  useReveal(`${page}|${lang}|${JSON.stringify(c).length}`);
  useEffect(() => {
    document.title = member ? `${member.name} – ${c.group.name}` : page === 'contract' ? `${t('contract')} – ${c.group.name}` : `${c.group.name} – ${PRODUCT.name}`;
  }, [page, member, c.group.name, lang]);

  const ctx = { c, t, lang };
  return (
    <>
      <Nav {...ctx} theme={theme} onTheme={() => setTheme((v) => (write('hlsg.theme', v === 'dark' ? 'light' : 'dark'), v === 'dark' ? 'light' : 'dark'))} onLang={() => setLang((v) => (write('hlsg.lang', v === 'vi' ? 'en' : 'vi'), v === 'vi' ? 'en' : 'vi'))} />
      <main className="t-main">
        {member ? (
          <MemberPage {...ctx} m={member} />
        ) : page === 'contract' ? (
          <ContractPage {...ctx} />
        ) : (
          <>
            <Hero {...ctx} />
            <Intro {...ctx} />
            <Members {...ctx} />
            <Video {...ctx} />
            <Photos {...ctx} />
            <Activities {...ctx} />
            <ContractNote {...ctx} />
            <Logos {...ctx} />
          </>
        )}
      </main>
      <Footer {...ctx} />
    </>
  );
}

type T = <K extends keyof typeof UI>(k: K, vars?: Record<string, string | number>) => string;
interface Ctx {
  c: GroupContent;
  t: T;
  lang: Lang;
}

const NAV: [string, keyof typeof UI.nav][] = [
  ['gioi-thieu', 'gioiThieu'],
  ['thanh-vien', 'thanhVien'],
  ['video', 'video'],
  ['anh', 'anh'],
  ['hoat-dong', 'hoatDong'],
  ['hop-dong', 'hopDong'],
  ['logo', 'logo'],
];

function Nav({ c, t, lang, theme, onTheme, onLang }: Ctx & { theme: string; onTheme: () => void; onLang: () => void }) {
  const home = !window.location.hash.startsWith('#/') || window.location.hash === '#/';
  return (
    <nav className="t-nav" aria-label={t('navLabel')}>
      <a className="t-brand" href="#/">
        <Mark8 size={30} />
        <b>{c.group.name}</b>
      </a>
      <div className="t-nav__links">
        {NAV.map(([id, key]) =>
          home ? (
            <button key={id} type="button" onClick={() => go(id)}>
              {UI.nav[key][lang]}
            </button>
          ) : (
            <a key={id} href="#/" onClick={() => setTimeout(() => go(id), 80)}>
              {UI.nav[key][lang]}
            </a>
          ),
        )}
      </div>
      <div className="t-nav__tools">
        <button type="button" className="t-icon" onClick={onLang} title={t('langToggle')} aria-label={t('langToggle')} lang={lang === 'vi' ? 'en' : 'vi'}>
          {lang === 'vi' ? 'EN' : 'VI'}
        </button>
        <button type="button" className="t-icon" onClick={onTheme} title={t('themeToggle')} aria-label={t('themeToggle')} aria-pressed={theme === 'dark'}>
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </nav>
  );
}

function Hero({ c, t }: Ctx) {
  return (
    <section className="t-hero">
      <div className="t-hero__text" data-reveal>
        <h1>
          <span>
            {c.group.name}
            <Squiggle />
          </span>
        </h1>
        <p className="t-hero__product">
          {PRODUCT.name}
          <small>{PRODUCT.en}</small>
        </p>
        <p className="t-hero__course">{t('courseLine', { course: c.group.course })}</p>
        <p className="t-hero__motto">“{c.group.motto}”</p>
        <div className="t-hero__cta">
          <a className="t-btn t-btn--ink" href={PRODUCT.url} target="_blank" rel="noreferrer">
            {t('openApp')} <ExtIcon />
          </a>
          <button type="button" className="t-btn" onClick={() => go('thanh-vien')}>
            {t('meetMembers')}
          </button>
        </div>
      </div>
      <div className="t-hero__art" data-reveal aria-hidden="true">
        <MarkHlsg size={220} />
        <Arrow className="t-hero__arrow" />
        <span className="t-hero__note">{t('doodle')}</span>
      </div>
    </section>
  );
}

function Intro({ c, t }: Ctx) {
  const facts: [string, ReactNode][] = [
    [t('factCourse'), c.group.course],
    [t('factSchool'), c.group.school],
    [t('factLecturer'), c.group.lecturer],
    [t('factMembers'), t('membersCount', { n: c.members.length })],
    [t('factProduct'), t('productPlatforms', { name: PRODUCT.name })],
  ];
  return (
    <section className="t-section">
      <Title id="gioi-thieu">{t('about')}</Title>
      <div className={`t-intro ${c.group.groupPhoto ? 'has-photo' : ''}`}>
        <p className="t-lead" data-reveal>
          {c.group.intro}
        </p>
        {c.group.groupPhoto && (
          <figure className="t-polaroid t-intro__photo" data-reveal style={{ '--tilt': '2deg' } as CSSProperties}>
            <img src={media(c.group.groupPhoto)} alt={c.group.name} loading="lazy" decoding="async" />
            <figcaption>{c.group.name}</figcaption>
          </figure>
        )}
      </div>
      <dl className="t-facts">
        {facts.map(([k, v]) => (
          <div className="t-fact t-sketch" key={k} data-reveal>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Members({ c, t }: Ctx) {
  return (
    <section className="t-section">
      <Title id="thanh-vien" note={t('membersNote')}>
        {t('members')}
      </Title>
      <div className="t-members">
        {c.members.map((m) => (
          <a key={m.slug} className="t-member t-sketch" href={`#/thanh-vien/${m.slug}`} data-reveal style={{ '--accent': m.accent } as CSSProperties}>
            <Avatar m={m} size={104} />
            <b className="t-member__name">{m.name}</b>
            <span className="t-member__role">{m.role}</span>
            <span className="t-member__more">{t('seeDetail')}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** YouTube loads only after a tap (its player is ~1 MB): until then a thumbnail with a hand-drawn play button. */
function Video({ c, t }: Ctx) {
  const v = videoEmbed(c.video.url);
  const [play, setPlay] = useState(false);
  return (
    <section className="t-section">
      <Title id="video">{t('videoTitle')}</Title>
      {!v ? (
        <Empty>{t('videoEmpty')}</Empty>
      ) : (
        <div className="t-video t-sketch" data-reveal>
          {v.kind === 'youtube' && !play ? (
            <button type="button" className="t-video__poster" onClick={() => setPlay(true)} aria-label={t('videoPlay')}>
              <img src={v.thumb} alt="" loading="lazy" decoding="async" />
              <span className="t-video__play" />
            </button>
          ) : v.kind === 'youtube' || v.kind === 'drive' ? (
            <iframe
              src={v.kind === 'youtube' ? `${v.src}&autoplay=1` : v.src}
              title={t('videoTitle')}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : v.kind === 'file' ? (
            <video src={v.src} controls preload="metadata" playsInline />
          ) : (
            <a className="t-video__link" href={v.src} target="_blank" rel="noreferrer">
              {t('videoOpen')}
            </a>
          )}
        </div>
      )}
      {v && c.video.caption && <p className="t-caption">{c.video.caption}</p>}
    </section>
  );
}

function Photos({ c, t }: Ctx) {
  return (
    <section className="t-section">
      <Title id="anh">{t('photos')}</Title>
      {c.photos.length === 0 ? (
        <Empty>{t('photosEmpty')}</Empty>
      ) : (
        <div className="t-photos">
          {c.photos.map((p, i) => (
            <figure key={p.src + i} className="t-polaroid" data-reveal style={{ '--tilt': `${((i % 3) - 1) * 1.6}deg` } as CSSProperties}>
              <img src={media(p.src)} alt={p.caption || `${t('photos')} ${i + 1}`} loading="lazy" decoding="async" />
              {p.caption && <figcaption>{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function Activities({ c, t }: Ctx) {
  return (
    <section className="t-section">
      <Title id="hoat-dong">{t('activities')}</Title>
      {c.activities.length === 0 ? (
        <Empty>{t('activitiesEmpty')}</Empty>
      ) : (
        <ol className="t-timeline">
          {c.activities.map((a, i) => (
            <li key={a.date + a.title + i} data-reveal>
              <time>{a.date}</time>
              <b>{a.title}</b>
              {a.text && <p>{a.text}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function ContractNote({ c, t }: Ctx) {
  return (
    <section className="t-section">
      <Title id="hop-dong">{t('contract')}</Title>
      <div className="t-note" data-reveal>
        <p className="t-note__head">{t('contractAgree')}</p>
        <ol>
          {c.rules.slice(0, 3).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
        <p className="t-note__more">{t('contractMore', { n: c.rules.length, ch: c.channels.map((x) => x.channel).join(' · ') })}</p>
        <a className="t-btn t-btn--ink" href="#/hop-dong">
          {t('contractRead')}
        </a>
      </div>
    </section>
  );
}

function Logos({ c, t }: Ctx) {
  return (
    <section className="t-section">
      <Title id="logo">{t('logo')}</Title>
      <div className="t-logos">
        <figure className="t-logo t-sketch" data-reveal>
          <Mark8 size={132} />
          <figcaption>
            <b>{t('logoGroup', { name: c.group.name })}</b>
            <span>{t('logoGroupDesc')}</span>
          </figcaption>
        </figure>
        <figure className="t-logo t-sketch" data-reveal>
          <MarkHlsg size={132} />
          <figcaption>
            <b>{t('logoProduct')}</b>
            <span>{t('logoProductDesc')}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function MemberPage({ c, t, m }: Ctx & { m: Member }) {
  const todo = <span className="t-todo">{t('todo')}</span>;
  const facts: [string, ReactNode][] = [
    [t('mssv'), m.studentId || todo],
    [t('contact'), m.contact || todo],
    [t('strengths'), m.strengths || todo],
    [t('partInReport'), m.part || todo],
  ];
  return (
    <section className="t-section t-profile" style={{ '--accent': m.accent } as CSSProperties}>
      <a className="t-back" href="#/">
        {t('back')}
      </a>
      <header className="t-profile__head" data-reveal>
        <Avatar m={m} size={150} />
        <div>
          <h1>
            <span>
              {m.name}
              <Squiggle />
            </span>
          </h1>
          <p className="t-profile__role">{m.role}</p>
        </div>
      </header>
      <dl className="t-facts">
        {facts.map(([k, v]) => (
          <div className="t-fact t-sketch" key={k} data-reveal>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <Title>{t('contributions')}</Title>
      {m.did.length ? (
        <ul className="t-checks" data-reveal>
          {m.did.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : (
        <Empty>{t('contributionsEmpty')}</Empty>
      )}
      <Title>{t('otherMembers')}</Title>
      <div className="t-others" data-reveal>
        {c.members
          .filter((x) => x.slug !== m.slug)
          .map((x) => (
            <a key={x.slug} href={`#/thanh-vien/${x.slug}`} className="t-chip" style={{ '--accent': x.accent } as CSSProperties}>
              <Avatar m={x} size={34} />
              {x.name}
            </a>
          ))}
      </div>
    </section>
  );
}

function ContractPage({ c, t }: Ctx) {
  const todo = <span className="t-todo">{t('todo')}</span>;
  const clauses: [string, ReactNode][] = [
    [t('cl1'), <p key="p">{t('cl1Body', { name: c.group.name, course: c.group.course, school: c.group.school, product: PRODUCT.name })}</p>],
    [
      t('cl2'),
      <table key="t">
        <thead>
          <tr>
            <th>{t('thMember')}</th>
            <th>{t('thRole')}</th>
            <th>{t('thPart')}</th>
          </tr>
        </thead>
        <tbody>
          {c.members.map((m) => (
            <tr key={m.slug}>
              <td>{m.name}</td>
              <td>{m.role}</td>
              <td>{m.part}</td>
            </tr>
          ))}
        </tbody>
      </table>,
    ],
    [
      t('cl3'),
      <ol key="r">
        {c.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>,
    ],
    [
      t('cl4'),
      <ol key="v">
        {c.violations.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>,
    ],
    [
      t('cl5'),
      <table key="c">
        <thead>
          <tr>
            <th>{t('thChannel')}</th>
            <th>{t('thUse')}</th>
          </tr>
        </thead>
        <tbody>
          {c.channels.map((x) => (
            <tr key={x.channel}>
              <td>{x.channel} {!x.known && todo}</td>
              <td>{x.use}</td>
            </tr>
          ))}
        </tbody>
      </table>,
    ],
  ];
  return (
    <section className="t-section t-contract">
      <a className="t-back" href="#/">
        {t('back')}
      </a>
      <h1 data-reveal>
        <span>
          {t('contractTitle')}
          <Squiggle />
        </span>
      </h1>
      <p className="t-draft" data-reveal>
        {t('draft')}
      </p>
      {clauses.map(([title, body]) => (
        <div className="t-clause t-sketch" key={title} data-reveal>
          <h2>{title}</h2>
          {body}
        </div>
      ))}
      <div className="t-clause t-sketch" data-reveal>
        <h2>{t('cl6')}</h2>
        <div className="t-signs">
          {c.members.map((m) => (
            <div key={m.slug} className="t-sign">
              <span className="t-sign__line" />
              <b>{m.name}</b>
              <small>{t('signDate')}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer({ c, t }: Ctx) {
  return (
    <footer className="t-footer">
      <Mark8 size={36} />
      <p>
        <b>{c.group.name}</b> · {c.group.course}
        <br />
        {c.group.school} · {t('factLecturer')}: {c.group.lecturer}
      </p>
      <p className="t-footer__links">
        <a href={PRODUCT.url} target="_blank" rel="noreferrer">
          HLSG <ExtIcon />
        </a>
        <a href="/gioi-thieu/">{t('productPage')}</a>
        <a href={PRODUCT.repo} target="_blank" rel="noreferrer">
          GitLab <ExtIcon />
        </a>
      </p>
    </footer>
  );
}
