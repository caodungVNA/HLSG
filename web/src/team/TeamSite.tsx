import { useEffect, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import Aurora from '../components/reactbits/Aurora';
import ChromaGrid from '../components/reactbits/ChromaGrid';
import GradientText from '../components/reactbits/GradientText';
import Magnet from '../components/reactbits/Magnet';
import ScrollFloat from '../components/reactbits/ScrollFloat';
import ScrollReveal from '../components/reactbits/ScrollReveal';
import SplitText from '../components/reactbits/SplitText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StarBorder from '../components/reactbits/StarBorder';
import { ACTIVITIES, ACTIVITY_PHOTOS, CHANNELS, GROUP, MEMBERS, portrait, RULES, VIOLATIONS, type Member } from './data';

gsap.registerPlugin(ScrollTrigger);

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis: Lenis | null = null;

/** Lenis drives the page scroll; GSAP's ScrollTrigger reads its position on every frame. */
function useSmoothPage() {
  useEffect(() => {
    if (reduced()) return;
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis?.destroy();
      lenis = null;
    };
  }, []);
}

const go = (target: string) => {
  const el = document.querySelector(target);
  if (!el) return;
  if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -72, duration: 1.2 });
  else el.scrollIntoView({ behavior: 'smooth' });
};

/** #/thanh-vien/<slug>, #/hop-dong, or the home page. */
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      if (lenis) lenis.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

const Todo = () => <span className="t-todo">(nhóm cập nhật)</span>;

function Logo8({ size = 40 }: { size?: number }) {
  return <img src="./logo.svg" width={size} height={size} alt="Logo Nhóm 8" />;
}

function Nav() {
  const links: [string, string][] = [
    ['#gioi-thieu', 'Giới thiệu'],
    ['#thanh-vien', 'Thành viên'],
    ['#hinh-anh', 'Ảnh hoạt động'],
    ['#hoat-dong', 'Hoạt động'],
    ['#hop-dong-tom-tat', 'Hợp đồng'],
    ['#logo', 'Logo'],
  ];
  const home = !window.location.hash.startsWith('#/');
  return (
    <header className="t-nav">
      <a className="t-brand" href="#/">
        <Logo8 size={38} />
        <span>
          <b>{GROUP.name}</b>
          <small>{GROUP.course}</small>
        </span>
      </a>
      <nav>
        {links.map(([href, label]) =>
          home ? (
            <button key={href} onClick={() => go(href)}>
              {label}
            </button>
          ) : (
            <a key={href} href={`#/`} onClick={() => setTimeout(() => go(href), 60)}>
              {label}
            </a>
          ),
        )}
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="t-hero" id="gioi-thieu">
      <div className="t-hero__bg" aria-hidden="true">
        <Aurora colorStops={['#ffd9cf', '#f0533c', '#ffe7c2']} amplitude={0.8} blend={0.7} speed={0.4} opacity={0.55} lightMode />
      </div>
      <div className="t-hero__content">
        <AnimatedContent trigger="mount" distance={30} duration={0.9} scale={0.8} blur={8}>
          <Logo8 size={84} />
        </AnimatedContent>
        <SplitText text={GROUP.name} tag="h1" className="t-hero__title" splitType="chars" effect="rise" delay={60} duration={0.9} trigger="load" />
        <div className="t-hero__product">
          <GradientText colors={['#f0533c', '#ff8a70', '#f0533c']} animationSpeed={7}>
            {GROUP.product.name}
          </GradientText>
          <span className="t-hero__en">{GROUP.product.en}</span>
        </div>
        <SplitText text={GROUP.motto} tag="p" className="t-hero__motto" splitType="words" effect="blur" delay={40} duration={0.8} trigger="load" />
        <div className="t-hero__cta">
          <Magnet magnetStrength={4}>
            <StarBorder as="a" href={GROUP.product.url} color="#f0533c" backgroundColor="#1c1c1e" textColor="#fff">
              Mở HLSG ↗
            </StarBorder>
          </Magnet>
          <Magnet magnetStrength={4}>
            <StarBorder as="button" onClick={() => go('#thanh-vien')} color="#f0533c" backgroundColor="#ffffff" textColor="#1c1c1e">
              Gặp các thành viên ↓
            </StarBorder>
          </Magnet>
        </div>
      </div>
      <button className="t-hero__scroll" onClick={() => go('#thong-tin')} aria-label="Cuộn xuống">
        <span />
      </button>
    </section>
  );
}

function SectionTitle({ children, id }: { children: string; id?: string }) {
  return (
    <div id={id} className="t-title">
      <ScrollFloat effect="float" splitBy="chars" animationDuration={1} stagger={0.02} textClassName="t-title__text">
        {children}
      </ScrollFloat>
    </div>
  );
}

function Info() {
  const facts: [string, string][] = [
    ['Môn học', GROUP.course],
    ['Trường', GROUP.school],
    ['Giảng viên', GROUP.lecturer],
    ['Thành viên', `${MEMBERS.length} sinh viên`],
    ['Sản phẩm', `${GROUP.product.name} – web, Android, iPhone, Wear OS`],
  ];
  return (
    <section className="t-section" id="thong-tin">
      <SectionTitle>Thông tin chung</SectionTitle>
      <ScrollReveal baseOpacity={0.12} enableBlur blurStrength={6} baseRotation={2} textClassName="t-reveal">
        {GROUP.intro}
      </ScrollReveal>
      <AnimatedContent className="t-facts" stagger={0.08} distance={40} duration={0.7}>
        {facts.map(([k, v]) => (
          <SpotlightCard key={k} className="t-fact" theme="light" spotlightColor="#f0533c" intensity={0.18}>
            <small>{k}</small>
            <b>{v}</b>
          </SpotlightCard>
        ))}
      </AnimatedContent>
    </section>
  );
}

function Members() {
  return (
    <section className="t-section" id="thanh-vien">
      <SectionTitle>Thành viên</SectionTitle>
      <p className="t-lead">Bấm vào thẻ để xem trang chi tiết của từng người.</p>
      <ChromaGrid
        theme="light"
        items={MEMBERS.map((m) => ({ image: portrait(m), title: m.name, subtitle: m.role, accent: m.accent, url: `#/thanh-vien/${m.slug}`, alt: `Ảnh ${m.name}` }))}
        minCardWidth={200}
        grayscale={0}
        dim={0}
      />
    </section>
  );
}

function Gallery() {
  // only the photos the group has actually added; while there are none the section stays empty (just a short note),
  // no placeholder boxes
  const photos = ACTIVITY_PHOTOS.filter((p) => p.src);
  return (
    <section className="t-section" id="hinh-anh">
      <SectionTitle>Ảnh hoạt động</SectionTitle>
      {photos.length === 0 ? (
        <p className="t-lead t-photos__soon">Ảnh các buổi làm nhóm, thực hành và thuyết trình – nhóm sẽ cập nhật sau.</p>
      ) : (
        <AnimatedContent className="t-photos" stagger={0.06} distance={40}>
          {photos.map((p, i) => (
            <figure key={i}>
              <img src={p.src!} alt={p.caption || `Ảnh hoạt động ${i + 1}`} loading="lazy" />
              {p.caption && <figcaption>{p.caption}</figcaption>}
            </figure>
          ))}
        </AnimatedContent>
      )}
    </section>
  );
}

function Activities() {
  return (
    <section className="t-section" id="hoat-dong">
      <SectionTitle>Hoạt động thực hành / làm nhóm</SectionTitle>
      <ol className="t-timeline">
        {ACTIVITIES.map((a, i) => (
          <li key={a.date + a.title}>
            <AnimatedContent direction="horizontal" reverse={i % 2 === 1} distance={80} duration={0.8} blur={4}>
              <SpotlightCard className="t-step" theme="light" spotlightColor="#f0533c" intensity={0.14}>
                <time>{a.date}</time>
                <b>{a.title}</b>
                <p>{a.text}</p>
              </SpotlightCard>
            </AnimatedContent>
          </li>
        ))}
      </ol>
      <p className="t-note">
        Toàn bộ lịch sử làm việc (thời gian, nội dung, người chịu trách nhiệm) xem trong <a href={`${GROUP.product.repo}/-/commits/main`}>lịch sử commit</a> và{' '}
        <a href={`${GROUP.product.repo}/-/blob/main/docs/MINH-CHUNG-DO-AN.md`}>tài liệu minh chứng</a>.
      </p>
    </section>
  );
}

function ContractSummary() {
  return (
    <section className="t-section" id="hop-dong-tom-tat">
      <SectionTitle>Hợp đồng, quy tắc và giao tiếp</SectionTitle>
      <AnimatedContent className="t-cards3" stagger={0.1} distance={40}>
        <SpotlightCard className="t-card" theme="light" spotlightColor="#f0533c">
          <b>Hợp đồng thành lập</b>
          <p>Mục tiêu, thành viên và vai trò, cam kết của cả nhóm.</p>
        </SpotlightCard>
        <SpotlightCard className="t-card" theme="light" spotlightColor="#f0533c">
          <b>{RULES.length} quy tắc làm việc</b>
          <p>{RULES[0]}</p>
        </SpotlightCard>
        <SpotlightCard className="t-card" theme="light" spotlightColor="#f0533c">
          <b>Kế hoạch giao tiếp</b>
          <p>{CHANNELS.map((c) => c.channel).join(' · ')}</p>
        </SpotlightCard>
      </AnimatedContent>
      <p>
        <Magnet magnetStrength={4}>
          <StarBorder as="a" href="#/hop-dong" color="#f0533c" backgroundColor="#1c1c1e" textColor="#fff">
            Đọc hợp đồng nhóm →
          </StarBorder>
        </Magnet>
      </p>
    </section>
  );
}

function Logos() {
  return (
    <section className="t-section" id="logo">
      <SectionTitle>Logo</SectionTitle>
      <AnimatedContent className="t-logos" stagger={0.15} distance={60} rotate={-4}>
        <SpotlightCard className="t-logo" theme="light" spotlightColor="#f0533c">
          <Logo8 size={140} />
          <b>Logo Nhóm 8</b>
          <p>Số 8 vẽ bằng hai vòng đường phát sáng neon giao nhau như một nút giao thông; chấm sáng ở giữa là điểm gặp nhau của cả nhóm.</p>
        </SpotlightCard>
        <SpotlightCard className="t-logo" theme="light" spotlightColor="#f0533c">
          <img src="./hlsg.svg" width={140} height={140} alt="Logo HLSG" />
          <b>Logo sản phẩm HLSG</b>
          <p>Chữ S của Sài Gòn là một con đường phát sáng neon, có vạch kẻ đường – đi đâu cũng không lạc.</p>
        </SpotlightCard>
      </AnimatedContent>
    </section>
  );
}

function MemberPage({ m }: { m: Member }) {
  const facts: [string, React.ReactNode][] = [
    ['MSSV', m.studentId ?? <Todo />],
    ['Phụ trách trong báo cáo', m.part],
    ['Liên hệ', m.contact ?? <Todo />],
    ['Thế mạnh / sở thích', m.strengths ?? <Todo />],
  ];
  const others = MEMBERS.filter((x) => x !== m);
  return (
    <>
      <section className="t-profile">
        <div className="t-hero__bg" aria-hidden="true">
          <Aurora colorStops={['#ffd9cf', '#f0533c', '#ffe7c2']} amplitude={0.7} blend={0.7} speed={0.4} opacity={0.45} lightMode />
        </div>
        <a className="t-back" href="#/">
          ← Trang nhóm
        </a>
        <div className="t-profile__card">
          <AnimatedContent trigger="mount" scale={0.7} blur={10} duration={0.9}>
            <img className="t-profile__photo" src={portrait(m)} alt={`Ảnh ${m.name}`} style={{ borderColor: m.accent }} />
          </AnimatedContent>
          <div>
            <SplitText key={m.slug} text={m.name} tag="h1" className="t-profile__name" splitType="chars" effect="rise" trigger="load" delay={40} />
            <span className="t-profile__role" style={{ color: m.accent }}>
              {m.role}
            </span>
          </div>
        </div>
      </section>
      <section className="t-section">
        <AnimatedContent className="t-facts" stagger={0.08} distance={30} trigger="mount">
          {facts.map(([k, v]) => (
            <SpotlightCard key={k} className="t-fact" theme="light" spotlightColor={m.accent} intensity={0.18}>
              <small>{k}</small>
              <b>{v}</b>
            </SpotlightCard>
          ))}
        </AnimatedContent>
        <SectionTitle>Đóng góp</SectionTitle>
        <AnimatedContent className="t-list" stagger={0.1} distance={30}>
          {m.did.map((d) => (
            <p key={d}>
              <span style={{ color: m.accent }}>●</span> {d}
            </p>
          ))}
        </AnimatedContent>
        <SectionTitle>Các thành viên khác</SectionTitle>
        <ChromaGrid
          theme="light"
          items={others.map((x) => ({ image: portrait(x), title: x.name, subtitle: x.role, accent: x.accent, url: `#/thanh-vien/${x.slug}` }))}
          minCardWidth={170}
          grayscale={0}
          dim={0}
        />
      </section>
    </>
  );
}

function ContractPage() {
  return (
    <section className="t-section t-contract">
      <a className="t-back" href="#/">
        ← Trang nhóm
      </a>
      <SplitText text="Hợp đồng thành lập nhóm" tag="h1" className="t-contract__title" splitType="words" effect="rise" trigger="load" />
      <p className="t-draft">BẢN DỰ THẢO – các thành viên đọc, chỉnh sửa và ký xác nhận trước khi nộp.</p>
      {[
        [
          '1. Thành lập',
          <p key="p">
            {GROUP.name} được thành lập để thực hiện đồ án cuối kỳ môn {GROUP.course}, {GROUP.school}. Mục tiêu: hoàn thành sản phẩm {GROUP.product.name} và báo cáo đúng hạn, đúng
            yêu cầu của giảng viên.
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
              {MEMBERS.map((m) => (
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
            {RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>,
        ],
        [
          '4. Xử lý khi vi phạm',
          <ol key="v">
            {VIOLATIONS.map((r) => (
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
              {CHANNELS.map((c) => (
                <tr key={c.channel}>
                  <td>
                    {c.channel} {!c.known && <Todo />}
                  </td>
                  <td>{c.use}</td>
                </tr>
              ))}
            </tbody>
          </table>,
        ],
        [
          '6. Ký xác nhận',
          <table key="s" className="t-sign">
            <thead>
              <tr>
                <th>Thành viên</th>
                <th>Ngày</th>
                <th>Chữ ký</th>
              </tr>
            </thead>
            <tbody>
              {MEMBERS.map((m) => (
                <tr key={m.slug}>
                  <td>{m.name}</td>
                  <td />
                  <td />
                </tr>
              ))}
            </tbody>
          </table>,
        ],
      ].map(([title, body]) => (
        <AnimatedContent key={title as string} distance={40} duration={0.7}>
          <div className="t-clause">
            <h2>{title}</h2>
            {body}
          </div>
        </AnimatedContent>
      ))}
    </section>
  );
}

export default function TeamSite() {
  useSmoothPage();
  const route = useRoute();
  const member = route.startsWith('thanh-vien/') ? MEMBERS.find((m) => m.slug === route.slice('thanh-vien/'.length)) : undefined;
  return (
    <>
      <Nav />
      <main key={route}>
        {member ? (
          <MemberPage m={member} />
        ) : route === 'hop-dong' ? (
          <ContractPage />
        ) : (
          <>
            <Hero />
            <Info />
            <Members />
            <Gallery />
            <Activities />
            <ContractSummary />
            <Logos />
          </>
        )}
      </main>
      <footer className="t-footer">
        <p>
          {GROUP.name} · {GROUP.school} · Giảng viên: {GROUP.lecturer}
        </p>
        <p>
          Sản phẩm: <a href={GROUP.product.url}>{GROUP.product.name}</a> · Mã nguồn: <a href={GROUP.product.repo}>GitLab</a> · Hiệu ứng: GSAP, Lenis, React Bits
        </p>
      </footer>
    </>
  );
}
