import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { MinutesRows } from './Minutes';
import { HlsgMark } from '../components/HlsgMark';
import { media, useSavedContent } from '../team/content';
import { defaultContent, initials, PRODUCT, UI, videoEmbed, type GroupContent, type Lang, type Member } from '../team/data';

/*
 * The Nhóm 8 part of /info: the group section (who we are, one row per member, prototype video, activity photos and
 * sessions, contract), the member pages (#/thanh-vien/<slug>) and the group contract (#/hop-dong). Content comes from
 * /mod ("Website nhóm"); parts the group has not filled in yet show a short note.
 */

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** #/thanh-vien/<slug>, #/hop-dong, or the home page (plain anchors like #nhom just scroll). */
export function useRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => {
      const r = get();
      setRoute(r);
      if (!r.startsWith('thanh-vien/') && r !== 'hop-dong' && r !== 'bbhn' && r !== 'tiendo') return;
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
export function useReveal(...deps: unknown[]) {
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/* ---------- icons and marks ---------- */
const ArrowRight = () => (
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
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const ArrowLeft = () => (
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
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);
const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" />
  </svg>
);
export function MarkHlsg({ size = 64 }: { size?: number }) {
  return <HlsgMark size={size} src="./favicon.svg" />;
}
export function Mark8({ size = 64 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M32 15 C 22 15 22 29 32 31 C 42 33 42 49 32 49 C 22 49 22 33 32 31 C 42 29 42 15 32 15 Z"
        fill="none"
        stroke="var(--coral)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Avatar({ m, size }: { m: Member; size: number }) {
  return (
    <span
      className="avatar"
      style={
        {
          width: size,
          height: size,
          '--a': m.accent,
          fontSize: size * 0.36,
        } as CSSProperties
      }
    >
      {m.photo ? <img src={media(m.photo)} alt="" loading="lazy" decoding="async" /> : initials(m.name)}
    </span>
  );
}

/** The group's own content if it saved any (read once, cached for the session), otherwise the defaults in `lang`. */
export function useGroup(lang: Lang): Ctx {
  const saved = useSavedContent();
  const t = <K extends keyof typeof UI>(k: K, vars?: Record<string, string | number>) => {
    const s = (UI[k] as { vi: string; en: string })[lang];
    return vars ? s.replace(/\{(\w+)\}/g, (_, n) => String(vars[n] ?? '')) : s;
  };
  // saved content wins; what the group has not saved yet (minutes, progress, ids, activities) falls back to the built-in text
  const c = useMemo<GroupContent>(() => {
    const d = defaultContent(lang);
    if (!saved) return d;
    return {
      ...saved,
      members: saved.members.map((m) => {
        const dm = d.members.find((x) => x.slug === m.slug);
        return dm ? { ...m, studentId: m.studentId ?? dm.studentId, contact: m.contact ?? dm.contact } : m;
      }),
      photos: saved.photos.length ? saved.photos : d.photos,
      activities: saved.activities.length ? saved.activities : d.activities,
      sessions: saved.sessions ?? d.sessions,
      progress: saved.progress ?? d.progress,
      poster: saved.poster === undefined ? d.poster : saved.poster,
    };
  }, [saved, lang]);
  return { c, t, lang };
}

type T = <K extends keyof typeof UI>(k: K, vars?: Record<string, string | number>) => string;
export interface Ctx {
  c: GroupContent;
  t: T;
  lang: Lang;
}

/**
 * Desktop: a portrait card of the member under the pointer follows it down the rows (eased, leaning with its sideways
 * speed) – one transform per frame, asleep when the pointer rests. Touch screens and reduced motion: the rows alone.
 */
function RowCard({ list, members }: { list: RefObject<HTMLOListElement | null>; members: Member[] }) {
  const card = useRef<HTMLDivElement>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const shown = useRef<Member | undefined>(undefined);
  useEffect(() => {
    const ol = list.current;
    const el = card.current;
    if (!ol || !el || reduced() || !window.matchMedia('(pointer: fine)').matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let r = 0;
    let live = false;
    const step = () => {
      raf = 0;
      const nx = x + (tx - x) * 0.14;
      const vx = nx - x;
      x = nx;
      y += (ty - y) * 0.14;
      r += (Math.max(-9, Math.min(9, vx * 0.45)) - r) * 0.18;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(r) > 0.15) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX + 30;
      ty = e.clientY - 130;
      if (!live) {
        x = tx;
        y = ty;
        live = true;
      }
      setSlug((e.target as Element).closest<HTMLElement>('[data-slug]')?.dataset.slug ?? null);
      if (!raf) raf = requestAnimationFrame(step);
    };
    const leave = () => {
      setSlug(null);
      live = false;
    };
    ol.addEventListener('pointermove', move, { passive: true });
    ol.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      ol.removeEventListener('pointermove', move);
      ol.removeEventListener('pointerleave', leave);
    };
  }, [list]);
  const m = members.find((x) => x.slug === slug);
  if (m) shown.current = m; // keeps its face while it fades out
  const s = shown.current;
  return (
    <div ref={card} className={`rcard ${m ? 'is-on' : ''}`} aria-hidden="true" style={{ '--a': s?.accent } as CSSProperties}>
      {s && (
        <div className="rcard__in">
          <div className="rcard__art">
            {s.photo ? <img src={media(s.photo)} alt="" decoding="async" /> : <span>{initials(s.name)}</span>}
          </div>
          <b>{s.name}</b>
          <small>{s.role}</small>
        </div>
      )}
    </div>
  );
}

/** The group on the /info home page, editorial style: who we are, one row per member, the prototype video, the
 * activity photos and sessions (with an empty note until the group adds them in /mod) and the contract. */
export function GroupSection({ c, t, lang }: Ctx) {
  const rows = useRef<HTMLOListElement>(null);
  return (
    <section className="ed" id="nhom" aria-labelledby="nhom-title">
      <header className="ed__head" data-reveal>
        <h2 id="nhom-title" className="ed__title">
          <span>{c.group.name}</span>
          <span>{lang === 'en' ? 'the people' : 'những người'}</span>
          <span className="ed__grey">{lang === 'en' ? 'behind HLSG' : 'làm ra HLSG'}</span>
        </h2>
        <div className="ed__note">
          <p>{c.group.intro}</p>
          <ul className="ed__meta">
            {[c.group.course, c.group.school, ...c.group.lecturer.split(/\s*(?:,|;|\svà\s|\sand\s)\s*/)].filter(Boolean).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </header>

      <ol className="ed__rows" ref={rows}>
        {c.members.map((m, i) => (
          <li key={m.slug} data-reveal data-slug={m.slug} style={{ '--d': `${i * 70}ms` } as CSSProperties}>
            <a className="ed__row" href={`#/thanh-vien/${m.slug}`} style={{ '--a': m.accent } as CSSProperties}>
              <span className="ed__who">
                <Avatar m={m} size={48} />
                <span>
                  <b>{m.name}</b>
                  <small>{m.role}</small>
                </span>
              </span>
              <span className="ed__part">{m.part}</span>
              <span className="ed__go">
                {t('seeProfile')} <ArrowRight />
              </span>
            </a>
          </li>
        ))}
      </ol>
      <RowCard list={rows} members={c.members} />

      <MinutesRows c={c} t={t} lang={lang} />
      <Video c={c} t={t} lang={lang} />
      <Poster c={c} t={t} lang={lang} />
      <Photos c={c} t={t} lang={lang} />
      <Activities c={c} t={t} lang={lang} />
      <Links c={c} t={t} lang={lang} />

      <a className="ed__contract" href="#/hop-dong" data-reveal>
        <span>
          <b>{t('contract')}</b>
          <small>{t('contractRow', { n: c.rules.length })}</small>
        </span>
        <span className="ed__go">
          {t('contractOpen')} <ArrowRight />
        </span>
      </a>
    </section>
  );
}

/** The poster of the promotional video; it opens full size like the activity photos. */
function Poster({ c, t }: Ctx) {
  if (!c.poster?.src) return null;
  return (
    <section className="ed__block" id="poster" data-reveal>
      <h3 className="ed__h">{t('posterTitle')}</h3>
      <figure className="poster">
        <img src={media(c.poster.src)} alt={c.poster.caption || t('posterTitle')} data-zoom="poster" loading="lazy" decoding="async" />
        {c.poster.caption && <figcaption className="caption">{c.poster.caption}</figcaption>}
      </figure>
    </section>
  );
}

/** YouTube loads only after a tap (its player is ~1 MB): until then a still with a play button. */
function Video({ c, t }: Ctx) {
  const v = videoEmbed(c.video.url);
  const [play, setPlay] = useState(false);
  return (
    <section className="ed__block" id="video" data-reveal>
      <h3 className="ed__h">{t('videoTitle')}</h3>
      <div className={`frame ${v ? '' : 'frame--empty'}`}>
        {!v ? (
          <div className="frame__empty">
            <MarkHlsg size={40} />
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

/** Documents and links the group added in /mod; the block is not there until there is one. */
function Links({ c, t }: Ctx) {
  if (!c.links?.length) return null;
  return (
    <section className="ed__block" id="tai-lieu" data-reveal>
      <h3 className="ed__h">{t('links')}</h3>
      <ul className="links">
        {c.links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noreferrer noopener">
              <span>{l.title}</span>
              <ArrowRight />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Photos({ c, t }: Ctx) {
  return (
    <section className="ed__block" id="anh" data-reveal>
      <h3 className="ed__h">{t('photos')}</h3>
      {c.photos.length === 0 ? (
        <p className="ed__empty">{t('photosEmpty')}</p>
      ) : (
        <div className="photos">
          {c.photos.map((p, i) => (
            <figure key={p.src + i} className="photo">
              <img src={media(p.src)} alt={p.caption || `${t('photos')} ${i + 1}`} data-zoom="photos" loading="lazy" decoding="async" />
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
    <section className="ed__block" id="hoat-dong" data-reveal>
      <h3 className="ed__h">{t('activities')}</h3>
      {c.activities.length === 0 ? (
        <p className="ed__empty">{t('activitiesEmpty')}</p>
      ) : (
        <ol className="timeline">
          {c.activities.map((a, i) => (
            <li key={a.date + a.title + i}>
              <time>{a.date}</time>
              <div>
                <b>{a.title}</b>
                {a.text && <p>{a.text}</p>}
                {a.photo && <img className="timeline__img" src={media(a.photo)} alt={a.title} data-zoom="timeline" data-caption={`${a.date} · ${a.title}`} loading="lazy" decoding="async" />}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function MemberPage({ c, t, m }: Ctx & { m: Member }) {
  // the page slides in from the side the member sits on in the list (next = from the right, previous = from the left)
  const prev = useRef<string | null>(null);
  const at = c.members.findIndex((x) => x.slug === m.slug);
  const was = prev.current ? c.members.findIndex((x) => x.slug === prev.current) : -1;
  const dir = was < 0 ? 'in' : at > was ? 'next' : 'prev';
  useEffect(() => {
    prev.current = m.slug;
  }, [m.slug]);
  const before = c.members[(at - 1 + c.members.length) % c.members.length];
  const after = c.members[(at + 1) % c.members.length];
  const todo = <span className="todo">{t('todo')}</span>;
  const facts: [string, ReactNode][] = [
    [t('partInReport'), m.part || todo],
    [t('mssv'), m.studentId || todo],
    [t('contact'), m.contact || todo],
    [t('strengths'), m.strengths || todo],
  ];
  return (
    <section key={m.slug} className={`profile profile--${dir}`} style={{ '--a': m.accent } as CSSProperties}>
      <a className="back" href="#nhom">
        <ArrowLeft /> {t('back').replace('← ', '')}
      </a>
      <header className="profile__head">
        <div className="profile__art" aria-hidden="true">
          {m.photo ? <img src={media(m.photo)} alt={m.name} data-zoom="member" decoding="async" /> : <span>{initials(m.name)}</span>}
        </div>
        <div className="profile__id">
          <h1>{m.name}</h1>
          <p className="profile__role">{m.role}</p>
        </div>
      </header>
      <dl className="gfacts gfacts--wide" data-reveal>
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
        <ul className="did" data-reveal>
          {m.did.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('contributionsEmpty')}</p>
      )}
      <nav className="pn" aria-label={t('otherMembers')} data-reveal>
        <a href={`#/thanh-vien/${before.slug}`} className="pn__a" style={{ '--a': before.accent } as CSSProperties}>
          <ArrowLeft /> <span>{before.name}</span>
        </a>
        <a href={`#/thanh-vien/${after.slug}`} className="pn__a pn__a--r" style={{ '--a': after.accent } as CSSProperties}>
          <span>{after.name}</span> <ArrowRight />
        </a>
      </nav>
      <h2 className="block__title block__title--sm" data-reveal>
        {t('otherMembers')}
      </h2>
      <div className="others" data-reveal>
        {c.members
          .filter((x) => x.slug !== m.slug)
          .map((x) => (
            <a key={x.slug} href={`#/thanh-vien/${x.slug}`} className="mchip">
              <Avatar m={x} size={30} />
              {x.name}
            </a>
          ))}
      </div>
    </section>
  );
}

export function ContractPage({ c, t }: Ctx) {
  const clauses: [string, ReactNode][] = [
    [
      t('cl1'),
      <p key="p">
        {t('cl1Body', {
          name: c.group.name,
          course: c.group.course,
          school: c.group.school,
          product: PRODUCT.name,
        })}
      </p>,
    ],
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
                <td>{x.channel}</td>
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
      <a className="back" href="#nhom">
        <ArrowLeft /> {t('back').replace('← ', '')}
      </a>
      <h1 className="doc__title">{t('contractTitle')}</h1>
      {clauses.map(([title, body]) => (
        <div className="clause" key={title} data-reveal>
          <h2>{title}</h2>
          {body}
        </div>
      ))}
    </section>
  );
}
