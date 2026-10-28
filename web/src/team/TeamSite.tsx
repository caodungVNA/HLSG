import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { media, useGroupContent } from './content';
import { initials, PRODUCT, videoEmbed, type GroupContent, type Member } from './data';

/*
 * Group website (/nhom): hand-drawn and minimal – warm paper, one coral ink, a handwriting font for titles, sketchy
 * borders and doodles that draw themselves once on screen. Content comes from /mod ("Website nhóm"); empty parts show a
 * short note until the group fills them in. No WebGL, no animation library: CSS + one IntersectionObserver.
 */

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
};

/** #/thanh-vien/<slug>, #/hop-dong, or the home page. */
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
      lenis?.scrollTo(0, { immediate: true });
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

const Todo = () => <span className="t-todo">(nhóm cập nhật)</span>;

/* ---------- doodles (one stroke each, drawn with pathLength=1 so CSS can animate them) ---------- */
// the underline is stretched to the title's width, so it is revealed with a wipe (dashes would follow the stretch)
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

const LINKS: [string, string][] = [
  ['gioi-thieu', 'Giới thiệu'],
  ['thanh-vien', 'Thành viên'],
  ['video', 'Video'],
  ['anh', 'Ảnh'],
  ['hoat-dong', 'Hoạt động'],
  ['hop-dong', 'Hợp đồng'],
  ['logo', 'Logo'],
];

function Nav({ c }: { c: GroupContent }) {
  const home = !window.location.hash.startsWith('#/') || window.location.hash === '#/';
  return (
    <nav className="t-nav" aria-label="Mục lục">
      <a className="t-brand" href="#/">
        <Mark8 size={30} />
        <b>{c.group.name}</b>
      </a>
      <div className="t-nav__links">
        {LINKS.map(([id, label]) =>
          home ? (
            <button key={id} type="button" onClick={() => go(id)}>
              {label}
            </button>
          ) : (
            <a key={id} href="#/" onClick={() => setTimeout(() => go(id), 80)}>
              {label}
            </a>
          ),
        )}
      </div>
    </nav>
  );
}

function Hero({ c }: { c: GroupContent }) {
  return (
    <section className="t-hero">
      <div className="t-hero__text" data-reveal>
        <p className="t-kicker">Đồ án cuối kỳ · {c.group.course}</p>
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
        <p className="t-hero__motto">“{c.group.motto}”</p>
        <div className="t-hero__cta">
          <a className="t-btn t-btn--ink" href={PRODUCT.url} target="_blank" rel="noreferrer">
            Mở HLSG ↗
          </a>
          <button type="button" className="t-btn" onClick={() => go('thanh-vien')}>
            Gặp các thành viên ↓
          </button>
        </div>
      </div>
      <div className="t-hero__art" data-reveal aria-hidden="true">
        <MarkHlsg size={220} />
        <Arrow className="t-hero__arrow" />
        <span className="t-hero__note">đi đúng đường!</span>
      </div>
    </section>
  );
}

function Intro({ c }: { c: GroupContent }) {
  const facts: [string, ReactNode][] = [
    ['Môn học', c.group.course],
    ['Trường', c.group.school],
    ['Giảng viên', c.group.lecturer],
    ['Thành viên', `${c.members.length} sinh viên`],
    ['Sản phẩm', `${PRODUCT.name} – web, Android, iPhone, Wear OS`],
  ];
  return (
    <section className="t-section">
      <Title id="gioi-thieu">Giới thiệu</Title>
      <div className={`t-intro ${c.group.groupPhoto ? 'has-photo' : ''}`}>
        <p className="t-lead" data-reveal>
          {c.group.intro}
        </p>
        {c.group.groupPhoto && (
          <figure className="t-polaroid t-intro__photo" data-reveal style={{ '--tilt': '2deg' } as CSSProperties}>
            <img src={media(c.group.groupPhoto)} alt={`Ảnh ${c.group.name}`} loading="lazy" decoding="async" />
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

function Members({ c }: { c: GroupContent }) {
  return (
    <section className="t-section">
      <Title id="thanh-vien" note="Bấm vào từng người để xem trang chi tiết.">
        Thành viên
      </Title>
      <div className="t-members">
        {c.members.map((m) => (
          <a key={m.slug} className="t-member t-sketch" href={`#/thanh-vien/${m.slug}`} data-reveal style={{ '--accent': m.accent } as CSSProperties}>
            <Avatar m={m} size={104} />
            <b className="t-member__name">{m.name}</b>
            <span className="t-member__role">{m.role}</span>
            <span className="t-member__more">Xem chi tiết →</span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** YouTube loads only after a tap (its player is ~1 MB): until then a thumbnail with a hand-drawn play button. */
function Video({ c }: { c: GroupContent }) {
  const v = videoEmbed(c.video.url);
  const [play, setPlay] = useState(false);
  return (
    <section className="t-section">
      <Title id="video">Video prototype</Title>
      {!v ? (
        <Empty>Video prototype của HLSG – nhóm sẽ cập nhật sau.</Empty>
      ) : (
        <div className="t-video t-sketch" data-reveal>
          {v.kind === 'youtube' && !play ? (
            <button type="button" className="t-video__poster" onClick={() => setPlay(true)} aria-label="Phát video prototype">
              <img src={v.thumb} alt="" loading="lazy" decoding="async" />
              <span className="t-video__play" />
            </button>
          ) : v.kind === 'youtube' || v.kind === 'drive' ? (
            <iframe
              src={v.kind === 'youtube' ? `${v.src}&autoplay=1` : v.src}
              title="Video prototype HLSG"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : v.kind === 'file' ? (
            <video src={v.src} controls preload="metadata" playsInline />
          ) : (
            <a className="t-video__link" href={v.src} target="_blank" rel="noreferrer">
              Xem video prototype ↗
            </a>
          )}
        </div>
      )}
      {v && c.video.caption && <p className="t-caption">{c.video.caption}</p>}
    </section>
  );
}

function Photos({ c }: { c: GroupContent }) {
  return (
    <section className="t-section">
      <Title id="anh">Ảnh hoạt động</Title>
      {c.photos.length === 0 ? (
        <Empty>Ảnh các buổi làm nhóm, thực hành và thuyết trình – nhóm sẽ cập nhật sau.</Empty>
      ) : (
        <div className="t-photos">
          {c.photos.map((p, i) => (
            <figure key={p.src + i} className="t-polaroid" data-reveal style={{ '--tilt': `${((i % 3) - 1) * 1.6}deg` } as CSSProperties}>
              <img src={media(p.src)} alt={p.caption || `Ảnh hoạt động ${i + 1}`} loading="lazy" decoding="async" />
              {p.caption && <figcaption>{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function Activities({ c }: { c: GroupContent }) {
  return (
    <section className="t-section">
      <Title id="hoat-dong">Hoạt động thực hành / làm nhóm</Title>
      {c.activities.length === 0 ? (
        <Empty>Các buổi họp, thực hành và làm việc nhóm – nhóm sẽ cập nhật sau.</Empty>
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

function ContractNote({ c }: { c: GroupContent }) {
  return (
    <section className="t-section">
      <Title id="hop-dong">Hợp đồng nhóm</Title>
      <div className="t-note" data-reveal>
        <p className="t-note__head">Cả nhóm thống nhất:</p>
        <ol>
          {c.rules.slice(0, 3).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
        <p className="t-note__more">
          … cùng {c.rules.length} quy tắc, cách xử lý vi phạm và kế hoạch giao tiếp ({c.channels.map((x) => x.channel).join(' · ')}).
        </p>
        <a className="t-btn t-btn--ink" href="#/hop-dong">
          Đọc hợp đồng đầy đủ →
        </a>
      </div>
    </section>
  );
}

function Logos({ c }: { c: GroupContent }) {
  return (
    <section className="t-section">
      <Title id="logo">Logo</Title>
      <div className="t-logos">
        <figure className="t-logo t-sketch" data-reveal>
          <Mark8 size={132} />
          <figcaption>
            <b>Logo {c.group.name}</b>
            <span>Số 8 vẽ tay bằng một nét liền, không nhấc bút – như năm thành viên cùng đi một đường, vòng nào rồi cũng gặp lại nhau.</span>
          </figcaption>
        </figure>
        <figure className="t-logo t-sketch" data-reveal>
          <MarkHlsg size={132} />
          <figcaption>
            <b>Logo sản phẩm HLSG</b>
            <span>Chữ S của Sài Gòn vẽ thành một lộ trình: từ điểm xuất phát (vòng tròn rỗng) tới điểm đến (chấm đặc) – đi đâu cũng không lạc.</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function MemberPage({ c, m }: { c: GroupContent; m: Member }) {
  const facts: [string, ReactNode][] = [
    ['MSSV', m.studentId || <Todo />],
    ['Liên hệ', m.contact || <Todo />],
    ['Thế mạnh / sở thích', m.strengths || <Todo />],
    ['Phụ trách trong báo cáo', m.part || <Todo />],
  ];
  return (
    <section className="t-section t-profile" style={{ '--accent': m.accent } as CSSProperties}>
      <a className="t-back" href="#/">
        ← Trang nhóm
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
      <Title>Đóng góp</Title>
      {m.did.length ? (
        <ul className="t-checks" data-reveal>
          {m.did.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : (
        <Empty>Phần đóng góp – nhóm sẽ cập nhật sau.</Empty>
      )}
      <Title>Các thành viên khác</Title>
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

function ContractPage({ c }: { c: GroupContent }) {
  const clauses: [string, ReactNode][] = [
    [
      '1. Thành lập',
      <p key="p">
        {c.group.name} được thành lập để thực hiện đồ án cuối kỳ môn {c.group.course}, {c.group.school}. Mục tiêu: hoàn thành sản phẩm {PRODUCT.name} và báo cáo đúng hạn,
        đúng yêu cầu của giảng viên.
      </p>,
    ],
    [
      '2. Thành viên và vai trò',
      <table key="t">
        <thead>
          <tr>
            <th>Thành viên</th>
            <th>Vai trò</th>
            <th>Phụ trách</th>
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
      '3. Quy tắc làm việc',
      <ol key="r">
        {c.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>,
    ],
    [
      '4. Xử lý khi vi phạm',
      <ol key="v">
        {c.violations.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>,
    ],
    [
      '5. Kế hoạch giao tiếp',
      <table key="c">
        <thead>
          <tr>
            <th>Kênh</th>
            <th>Dùng cho</th>
          </tr>
        </thead>
        <tbody>
          {c.channels.map((x) => (
            <tr key={x.channel}>
              <td>
                {x.channel} {!x.known && <Todo />}
              </td>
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
        ← Trang nhóm
      </a>
      <h1 data-reveal>
        <span>
          Hợp đồng thành lập nhóm
          <Squiggle />
        </span>
      </h1>
      <p className="t-draft" data-reveal>
        Bản dự thảo – các thành viên đọc, chỉnh sửa và ký xác nhận trước khi nộp.
      </p>
      {clauses.map(([title, body]) => (
        <div className="t-clause t-sketch" key={title as string} data-reveal>
          <h2>{title}</h2>
          {body}
        </div>
      ))}
      <div className="t-clause t-sketch" data-reveal>
        <h2>6. Ký xác nhận</h2>
        <div className="t-signs">
          {c.members.map((m) => (
            <div key={m.slug} className="t-sign">
              <span className="t-sign__line" />
              <b>{m.name}</b>
              <small>Ngày: ……/……/2026</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer({ c }: { c: GroupContent }) {
  return (
    <footer className="t-footer">
      <Mark8 size={36} />
      <p>
        <b>{c.group.name}</b> · {c.group.course}
        <br />
        {c.group.school} · Giảng viên: {c.group.lecturer}
      </p>
      <p className="t-footer__links">
        <a href={PRODUCT.url} target="_blank" rel="noreferrer">
          HLSG ↗
        </a>
        <a href={PRODUCT.repo} target="_blank" rel="noreferrer">
          GitLab ↗
        </a>
      </p>
    </footer>
  );
}

export default function TeamSite() {
  useSmoothPage();
  const c = useGroupContent();
  const route = useRoute();
  const member = route.startsWith('thanh-vien/') ? c.members.find((m) => m.slug === route.slice('thanh-vien/'.length)) : undefined;
  const page = member ? `m:${member.slug}` : route === 'hop-dong' ? 'contract' : 'home';
  useReveal(`${page}|${JSON.stringify(c).length}`);
  useEffect(() => {
    document.title = member ? `${member.name} – ${c.group.name}` : page === 'contract' ? `Hợp đồng nhóm – ${c.group.name}` : `${c.group.name} – ${PRODUCT.name}`;
  }, [page, member, c.group.name]);
  return (
    <>
      <Nav c={c} />
      <main className="t-main">
        {member ? (
          <MemberPage c={c} m={member} />
        ) : page === 'contract' ? (
          <ContractPage c={c} />
        ) : (
          <>
            <Hero c={c} />
            <Intro c={c} />
            <Members c={c} />
            <Video c={c} />
            <Photos c={c} />
            <Activities c={c} />
            <ContractNote c={c} />
            <Logos c={c} />
          </>
        )}
      </main>
      <Footer c={c} />
    </>
  );
}
