import { useEffect, useRef } from 'react';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * A label that decodes itself (after "Stratum"): left to right in `ms` (400 by default), the resolved letters trailed by
 * a short band of random ones, whenever its text changes or the pointer hovers it.
 */
export function Decode({ text, className, ms = 400 }: { text: string; className?: string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const run = () => {
    const el = ref.current;
    if (!el || still()) {
      if (el) el.textContent = text;
      return;
    }
    const t0 = performance.now();
    let last = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      if (now - last > 45 || k === 1) {
        last = now;
        const done = Math.floor(k * text.length);
        let out = text.slice(0, done);
        for (let i = done; i < Math.min(text.length, done + 4); i++) out += text[i] === ' ' ? ' ' : SCRAMBLE[(Math.random() * 26) | 0];
        el.textContent = out;
      }
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = text;
    };
    requestAnimationFrame(step);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, [text]);
  return (
    <span ref={ref} className={className} aria-label={text} onPointerEnter={run}>
      {text}
    </span>
  );
}
