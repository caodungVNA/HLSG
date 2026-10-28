import { useEffect, type RefObject } from 'react';
import 'lenis/dist/lenis.css';

/**
 * Motion helpers on GSAP (animations) and Lenis (smooth wheel scrolling). Both are loaded on first use, after the map
 * is up, so they never add to the start-up download; nothing moves when the device asks for reduced motion.
 */
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

type Gsap = typeof import('gsap').gsap;
let gsapLoad: Promise<Gsap> | null = null;
/** Set once loaded: animations only start with GSAP already there (no "shown, hidden, animated" flicker). */
let gsapReady: Gsap | null = null;
export const loadGsap = () =>
  (gsapLoad ??= import('gsap').then((m) => {
    gsapReady = m.gsap;
    return m.gsap;
  }));

/** Fetch GSAP when the browser is idle after start-up, so the first animation is ready in time. */
export function preloadMotion() {
  if (reducedMotion()) return;
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(() => void loadGsap(), { timeout: 4000 });
  else setTimeout(() => void loadGsap(), 2500);
}

/**
 * Smooth wheel / trackpad scrolling inside one scrollable element (desktop side panel, /mod content). Touch keeps the
 * phone's own scrolling; lists and tables scrolling inside the element keep theirs too.
 */
export function useSmoothScroll(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || reducedMotion() || !window.matchMedia('(pointer: fine)').matches) return;
    let lenis: import('lenis').default | null = null;
    let alive = true;
    void import('lenis').then(({ default: Lenis }) => {
      if (!alive) return;
      lenis = new Lenis({ wrapper: el, content: el, autoRaf: true, lerp: 0.14, allowNestedScroll: true, overscroll: false });
    });
    return () => {
      alive = false;
      lenis?.destroy();
    };
  }, [ref, enabled]);
}

/**
 * Children of `ref` slide in one after another the first time they appear (alert list, review queue). Rows that were
 * already shown are left alone, so live updates never make the whole list jump again.
 */
export function useStaggerIn(ref: RefObject<HTMLElement | null>, deps: unknown[]) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fresh = Array.from(el.children).filter((c): c is HTMLElement => c instanceof HTMLElement && !c.dataset.shown);
    fresh.forEach((c) => (c.dataset.shown = '1'));
    const gsap = gsapReady;
    if (!fresh.length || !gsap || reducedMotion()) return;
    gsap.fromTo(
      fresh.slice(0, 20),
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: 0.03, clearProps: 'transform,opacity,visibility' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** A card or sheet rises into place when it opens (report details, install card). */
export function useRiseIn(ref: RefObject<HTMLElement | null>, key: unknown = null) {
  useEffect(() => {
    const el = ref.current;
    const gsap = gsapReady;
    if (!el || !gsap || reducedMotion()) return;
    const tween = gsap.fromTo(
      el,
      { autoAlpha: 0, y: 16, scale: 0.98 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.6)', clearProps: 'transform,opacity,visibility' },
    );
    return () => void tween.kill();
  }, [ref, key]);
}
