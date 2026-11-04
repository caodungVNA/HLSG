import 'lenis/dist/lenis.css';

/*
 * /info motion helpers, started once the page is up (never in the first download's critical path):
 * - Lenis smooth wheel scrolling on desktop (phones keep their own touch scrolling); in-page links glide;
 * - magnetic calls: a call to action leans towards the pointer;
 * - in browsers without CSS scroll-driven animations (Firefox, Safari on a desktop), the same two scroll effects through
 *   GSAP ScrollTrigger: the opening sinking away as the page leaves it, the phone settling flat as the showcase arrives.
 *   Chrome and Edge run them in CSS on the compositor, phones included (scene.css).
 * Nothing here runs with reduced motion.
 */

type Lenis = import('lenis').default;
let lenis: Lenis | null = null;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = () => window.matchMedia('(pointer: fine)').matches;
const scrollDriven = () => typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');

/** Smooth wheel scrolling for the whole page (desktop), started once; plain in-page links glide to their section. */
export async function startSmoothScroll() {
  if (lenis || reduced() || !fine()) return;
  const { default: Lenis } = await import('lenis');
  if (lenis) return;
  lenis = new Lenis({ autoRaf: true, lerp: 0.11, overscroll: false, allowNestedScroll: true });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
    const id = a?.getAttribute('href')?.slice(1);
    // member and contract pages (#/…) are routes: the browser handles them
    if (!a || !id || id.startsWith('/') || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = document.getElementById(id);
    if (!target || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: -64, duration: 1.4 });
  });
}

/** The scroll effects through GSAP where CSS cannot run them; returns the undo. */
export async function startScrollFallback(): Promise<() => void> {
  if (reduced() || !fine() || scrollDriven()) return () => {};
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
  gsap.registerPlugin(ScrollTrigger);
  lenis?.on('scroll', ScrollTrigger.update);
  const ctx = gsap.context(() => {
    const hero = document.querySelector('.ch');
    if (hero) {
      const st = { trigger: hero, start: 'top top', scrub: true };
      gsap.to('.ch__stage', { yPercent: 32, scale: 1.08, ease: 'none', scrollTrigger: { ...st, end: 'bottom top' } });
      gsap.to('.ch__copy', { y: () => -0.14 * window.innerHeight, autoAlpha: 0, ease: 'none', scrollTrigger: { ...st, end: '55% top' } });
    }
    const body = document.querySelector('.show__body');
    if (body)
      gsap.fromTo(
        '.show__device .phone',
        { rotateX: 24, rotateZ: -6, y: 90, scale: 0.84, opacity: 0.2, transformPerspective: 1400 },
        {
          rotateX: 0,
          rotateZ: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: body, start: 'top bottom', end: 'top top', scrub: true },
        },
      );
  });
  return () => ctx.revert();
}

/** Calls to action lean towards the pointer (a few pixels, eased by a CSS transition on `translate`). */
export function startMagnets(): () => void {
  if (reduced() || !fine()) return () => {};
  let cur: HTMLElement | null = null;
  const move = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('.cta, .pill--lg') ?? null;
    if (cur && cur !== el) cur.style.translate = '';
    cur = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    el.style.translate = `${(dx * 14).toFixed(1)}px ${(dy * 10).toFixed(1)}px`;
  };
  const out = () => {
    if (cur) cur.style.translate = '';
    cur = null;
  };
  document.addEventListener('pointermove', move, { passive: true });
  document.documentElement.addEventListener('pointerleave', out);
  return () => {
    out();
    document.removeEventListener('pointermove', move);
    document.documentElement.removeEventListener('pointerleave', out);
  };
}

/**
 * A soft 3D lean towards the pointer for one element (the Bến Thành mark): eased, and asleep when the pointer rests.
 * `zone` is where the pointer counts.
 */
export function startTilt(el: HTMLElement, zone: HTMLElement, max = 7): () => void {
  if (reduced() || !fine()) return () => {};
  let raf = 0;
  let tx = 0;
  let ty = 0;
  let x = 0;
  let y = 0;
  const step = () => {
    raf = 0;
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    el.style.transform = `perspective(1100px) rotateX(${y.toFixed(2)}deg) rotateY(${x.toFixed(2)}deg)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.02) raf = requestAnimationFrame(step);
  };
  const move = (e: PointerEvent) => {
    const r = zone.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * max;
    ty = -((e.clientY - r.top) / r.height - 0.5) * 2 * max;
    if (!raf) raf = requestAnimationFrame(step);
  };
  const leave = () => {
    tx = 0;
    ty = 0;
    if (!raf) raf = requestAnimationFrame(step);
  };
  zone.addEventListener('pointermove', move, { passive: true });
  zone.addEventListener('pointerleave', leave);
  return () => {
    cancelAnimationFrame(raf);
    zone.removeEventListener('pointermove', move);
    zone.removeEventListener('pointerleave', leave);
  };
}
