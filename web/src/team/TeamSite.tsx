import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { media, useSavedContent } from './content';
import { defaultContent, initials, PRODUCT, UI, videoEmbed, type GroupContent, type Lang, type Member } from './data';

/*
 * Group website (/nhom) – the same "Paper Atlas" world as /gioi-thieu: warm paper, near-black ink, Inter Tight.
 * The first screen is a member spotlight: one person at a time, picked from a row of avatars; the backdrop and the text
 * cross-fade. Content comes from /mod ("Website nhóm"); parts the group has not filled in yet (photos, activities) stay
 * hidden instead of showing placeholders. Vietnamese or English, light or dark. No animation library.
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

/** #/thanh-vien/<slug>, #/hop-dong, or the home page (a plain #video jumps to that section). */
function useRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => {
      const r = get();
      setRoute(r);
      if (!r.startsWith('thanh-vien/') && r !== 'hop-dong') return;
      window.scrollTo(0, 0);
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

/** Fades blocks in the first time they scroll into view. */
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
      { rootMargin: '0px 0px -6% 0px', threshold: 0.1 },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

/* ---------- icons and marks ---------- */
const ArrowUpRight = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7M8 7h9v9" />
  </svg>
);
const ArrowRight = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const ArrowLeft = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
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
const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" />
  </svg>
);
export function MarkHlsg({ size = 64 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="var(--coral)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="17" r="3.8" fill="none" stroke="var(--coral)" strokeWidth="3" />
      <circle cx="20" cy="47" r="4.6" fill="var(--coral)" />
    </svg>
  );
}
export function Mark8({ size = 64 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 15 C 22 15 22 29 32 31 C 42 33 42 49 32 49 C 22 49 22 33 32 31 C 42 29 42 15 32 15 Z" fill="none" stroke="var(--coral)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Avatar({ m, size }: { m: Member; size: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, '--a': m.accent, fontSize: size * 0.36 } as CSSProperties}>
      {m.photo ? <img src={media(m.photo)} alt="" loading="lazy" decoding="async" /> : initials(m.name)}
    </span>
  );
}

export default function TeamSite() {
  const saved = useSavedContent();
  const route = useRoute();

  const [lang, setLang] = useState<Lang>(() => (read('hlsg.lang') as Lang) || (navigator.language.startsWith('en') ? 'en' : 'vi'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('lang', lang);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f0e0d' : '#f2f0ec');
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
  // /nhom/#video (linked from /gioi-thieu) lands on the video once the page has its height
  useEffect(() => {
    if (route !== 'video') return;
    requestAnimationFrame(() => document.getElementById('video')?.scrollIntoView({ block: 'start' }));
  }, [route]);

  const ctx = { c, t, lang };
  return (
    <>
      <Nav
        {...ctx}
        theme={theme}
        onTheme={() => setTheme((v) => (write('hlsg.theme', v === 'dark' ? 'light' : 'dark'), v === 'dark' ? 'light' : 'dark'))}
        onLang={() => setLang((v) => (write('hlsg.lang', v === 'vi' ? 'en' : 'vi'), v === 'vi' ? 'en' : 'vi'))}
      />
      <main>
        {member ? (
          <MemberPage {...ctx} m={member} />
        ) : page === 'contract' ? (
          <ContractPage {...ctx} />
        ) : (
          <>
            <Spotlight {...ctx} />
            <Product {...ctx} />
            <Video {...ctx} />
            {c.photos.length > 0 && <Photos {...ctx} />}
            {c.activities.length > 0 && <Activities {...ctx} />}
            <ContractRow {...ctx} />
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

function Nav({ c, t, lang, theme, onTheme, onLang }: Ctx & { theme: string; onTheme: () => void; onLang: () => void }) {
  return (
    <header className="chrome">
      <a className="brand" href="#/">
        <Mark8 size={26} />
        <b>{c.group.name}</b>
      </a>
      <nav className="nav" aria-label={t('navLabel')}>
        <a className="nav__link" href="/gioi-thieu/">
          HLSG
        </a>
        <a className="nav__link" href="#/hop-dong">
          {t('contract')}
        </a>
        <button type="button" className="icon" onClick={onLang} title={t('langToggle')} aria-label={t('langToggle')} lang={lang === 'vi' ? 'en' : 'vi'}>
          {lang === 'vi' ? 'EN' : 'VI'}
        </button>
        <button type="button" className="icon" onClick={onTheme} title={t('themeToggle')} aria-label={t('themeToggle')} aria-pressed={theme === 'dark'}>
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
        <a className="pill" href={PRODUCT.url} target="_blank" rel="noreferrer">
          {t('openApp')}
        </a>
      </nav>
    </header>
  );
}

/** One member at a time: the backdrop and the words cross-fade; arrow keys move along the avatar row. */
function Spotlight({ c, t }: Ctx) {
  const [i, setI] = useState(0);
  const n = c.members.length;
  const idx = Math.min(i, n - 1);
  const m = c.members[idx];
  const rowRef = useRef<HTMLDivElement>(null);
  if (!m) return null;
  const pick = (k: number) => {
    const next = (k + n) % n;
    setI(next);
    rowRef.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') (e.preventDefault(), pick(idx + 1));
    else if (e.key === 'ArrowLeft') (e.preventDefault(), pick(idx - 1));
  };
  return (
    <section className="spot" style={{ '--a': m.accent } as CSSProperties}>
      <div className="spot__bg" aria-hidden="true">
        {c.members.map((x, k) => (
          <div key={x.slug} className={`spot__layer ${k === idx ? 'is-on' : ''}`} style={{ '--a': x.accent } as CSSProperties}>
            {x.photo ? <img src={media(x.photo)} alt="" decoding="async" loading={k === 0 ? 'eager' : 'lazy'} /> : <span className="spot__mono">{initials(x.name)}</span>}
          </div>
        ))}
      </div>
      <div className="spot__inner">
        <div className="spot__top">
          <h1 className="spot__title">{t('heroTitle', { name: c.group.name, n })}</h1>
          <p key={m.slug} className="spot__bio swap">
            {m.part}
          </p>
        </div>
        <div className="spot__bottom">
          <div className="spot__row" ref={rowRef} role="group" aria-label={t('pickMember')} onKeyDown={onKey}>
            {c.members.map((x, k) => (
              <button
                key={x.slug}
                type="button"
                className={`spot__pick ${k === idx ? 'is-on' : ''}`}
                onClick={() => setI(k)}
                aria-pressed={k === idx}
                aria-label={t('showMember', { name: x.name })}
                tabIndex={k === idx ? 0 : -1}
              >
                <i aria-hidden="true" />
                <Avatar m={x} size={56} />
              </button>
            ))}
          </div>
          <div className="spot__meta">
            <b key={m.slug} className="swap">
              {m.name}
            </b>
            <span className="spot__role">{m.role}</span>
            <span className="spot__course">{c.group.course}</span>
            <a className="link" href={`#/thanh-vien/${m.slug}`}>
              {t('seeProfile')} <ArrowRight />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Product({ c, t }: Ctx) {
  const facts: [string, ReactNode][] = [
    [t('factCourse'), c.group.course],
    [t('factSchool'), c.group.school],
    [t('factLecturer'), c.group.lecturer],
  ];
  return (
    <section className="block block--split" id="gioi-thieu">
      <div data-reveal>
        <h2 className="block__title">
          {PRODUCT.name}
          <span className="block__sub">{PRODUCT.en}</span>
        </h2>
        <p className="lead">{c.group.intro}</p>
        <p className="quote">“{c.group.motto}”</p>
        <div className="ctas">
          <a className="pill pill--lg" href={PRODUCT.url} target="_blank" rel="noreferrer">
            {t('openApp')} <ArrowUpRight />
          </a>
          <a className="link" href="/gioi-thieu/">
            {t('productPage')}
          </a>
        </div>
      </div>
      <div data-reveal>
        {c.group.groupPhoto && (
          <figure className="photo photo--group">
            <img src={media(c.group.groupPhoto)} alt={c.group.name} loading="lazy" decoding="async" />
          </figure>
        )}
        <dl className="facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** YouTube loads only after a tap (its player is ~1 MB): until then a still with a play button. */
function Video({ c, t }: Ctx) {
  const v = videoEmbed(c.video.url);
  const [play, setPlay] = useState(false);
  return (
    <section className="block" id="video">
      <h2 className="block__title" data-reveal>
        {t('videoTitle')}
      </h2>
      <div className={`frame ${v ? '' : 'frame--empty'}`} data-reveal>
        {!v ? (
          <div className="frame__empty">
            <MarkHlsg size={44} />
            <p>{t('videoSoon')}</p>
          </div>
        ) : v.kind === 'youtube' && !play ? (
          <button type="button" className="frame__poster" onClick={() => setPlay(true)} aria-label={t('videoPlay')}>
            <img src={v.thumb} alt="" loading="lazy" decoding="async" />
            <span className="frame__play">
              <PlayIcon />
            </span>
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
          <a className="frame__empty link" href={v.src} target="_blank" rel="noreferrer">
            {t('videoOpen')}
          </a>
        )}
      </div>
      {v && c.video.caption && <p className="caption">{c.video.caption}</p>}
    </section>
  );
}

function Photos({ c, t }: Ctx) {
  return (
    <section className="block" id="anh">
      <h2 className="block__title" data-reveal>
        {t('photos')}
      </h2>
      <div className="photos">
        {c.photos.map((p, i) => (
          <figure key={p.src + i} className="photo" data-reveal>
            <img src={media(p.src)} alt={p.caption || `${t('photos')} ${i + 1}`} loading="lazy" decoding="async" />
            {p.caption && <figcaption>{p.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

function Activities({ c, t }: Ctx) {
  return (
    <section className="block" id="hoat-dong">
      <h2 className="block__title" data-reveal>
        {t('activities')}
      </h2>
      <ol className="timeline">
        {c.activities.map((a, i) => (
          <li key={a.date + a.title + i} data-reveal>
            <time>{a.date}</time>
            <div>
              <b>{a.title}</b>
              {a.text && <p>{a.text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ContractRow({ c, t }: Ctx) {
  return (
    <section className="block">
      <a className="row-link" href="#/hop-dong" data-reveal>
        <span>
          <b>{t('contract')}</b>
          <span>{t('contractRow', { n: c.rules.length })}</span>
        </span>
        <span className="row-link__go">
          {t('contractOpen')} <ArrowRight />
        </span>
      </a>
    </section>
  );
}

function MemberPage({ c, t, m }: Ctx & { m: Member }) {
  const todo = <span className="todo">{t('todo')}</span>;
  const facts: [string, ReactNode][] = [
    [t('partInReport'), m.part || todo],
    [t('mssv'), m.studentId || todo],
    [t('contact'), m.contact || todo],
    [t('strengths'), m.strengths || todo],
  ];
  return (
    <section className="profile" style={{ '--a': m.accent } as CSSProperties}>
      <a className="back" href="#/">
        <ArrowLeft /> {t('back').replace('← ', '')}
      </a>
      <header className="profile__head">
        <div className="profile__art" aria-hidden="true">
          {m.photo ? <img src={media(m.photo)} alt="" decoding="async" /> : <span>{initials(m.name)}</span>}
        </div>
        <div className="profile__id">
          <h1>{m.name}</h1>
          <p className="profile__role">{m.role}</p>
        </div>
      </header>
      <dl className="facts facts--wide" data-reveal>
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h2 className="block__title block__title--sm" data-reveal>
        {t('contributions')}
      </h2>
      {m.did.length ? (
        <ul className="checks" data-reveal>
          {m.did.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('contributionsEmpty')}</p>
      )}
      <h2 className="block__title block__title--sm" data-reveal>
        {t('otherMembers')}
      </h2>
      <div className="others" data-reveal>
        {c.members
          .filter((x) => x.slug !== m.slug)
          .map((x) => (
            <a key={x.slug} href={`#/thanh-vien/${x.slug}`} className="chip">
              <Avatar m={x} size={30} />
              {x.name}
            </a>
          ))}
      </div>
    </section>
  );
}

function ContractPage({ c, t }: Ctx) {
  const todo = <span className="todo">{t('todo')}</span>;
  const clauses: [string, ReactNode][] = [
    [t('cl1'), <p key="p">{t('cl1Body', { name: c.group.name, course: c.group.course, school: c.group.school, product: PRODUCT.name })}</p>],
    [
      t('cl2'),
      <div className="table" key="t">
        <table>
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
        </table>
      </div>,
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
      <div className="table" key="c">
        <table>
          <thead>
            <tr>
              <th>{t('thChannel')}</th>
              <th>{t('thUse')}</th>
            </tr>
          </thead>
          <tbody>
            {c.channels.map((x) => (
              <tr key={x.channel}>
                <td>
                  {x.channel} {!x.known && todo}
                </td>
                <td>{x.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    ],
  ];
  return (
    <section className="doc">
      <a className="back" href="#/">
        <ArrowLeft /> {t('back').replace('← ', '')}
      </a>
      <h1 className="doc__title">{t('contractTitle')}</h1>
      <p className="doc__draft">{t('draft')}</p>
      {clauses.map(([title, body]) => (
        <div className="clause" key={title} data-reveal>
          <h2>{title}</h2>
          {body}
        </div>
      ))}
      <div className="clause" data-reveal>
        <h2>{t('cl6')}</h2>
        <div className="signs">
          {c.members.map((m) => (
            <div key={m.slug} className="sign">
              <span className="sign__line" />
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
    <footer className="foot">
      <span>
        {c.group.name} · {c.group.school} · {t('factLecturer')}: {c.group.lecturer}
      </span>
      <span className="foot__links">
        <a href={PRODUCT.url} target="_blank" rel="noreferrer">
          HLSG
        </a>
        <a href="/gioi-thieu/">{t('productPage')}</a>
        <a href={PRODUCT.repo} target="_blank" rel="noreferrer">
          GitLab
        </a>
      </span>
    </footer>
  );
}
