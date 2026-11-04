import { useEffect, useRef } from 'react';

/*
 * A split-flap departure board, as in a metro station: each character is a cell of two halves and two leaves; when it
 * changes, the upper leaf falls (the old character's top half) and the lower leaf lands (the new one's bottom half).
 * On arrival every cell runs through a few random digits before it settles on its own character, the cells of a row one
 * after another. Web Animations on small 3D-rotated layers; no layout work while it runs.
 */

const DIGITS = '0123456789';
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const put = (half: Element, ch: string) => {
  (half.firstChild as HTMLElement).textContent = ch;
};

/** One flip of a cell to `to` in `ms`. */
async function flip(cell: HTMLElement, to: string, ms: number) {
  const [top, bottom, leafTop, leafBottom] = Array.from(cell.children) as HTMLElement[];
  const from = cell.dataset.ch ?? ' ';
  put(top, to); // revealed behind the falling leaf
  put(leafTop, from);
  put(leafBottom, to);
  leafTop.style.visibility = 'visible';
  await leafTop.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], {
    duration: ms * 0.5,
    easing: 'cubic-bezier(0.55, 0, 1, 0.45)',
    fill: 'forwards',
  }).finished;
  leafTop.style.visibility = 'hidden';
  leafBottom.style.visibility = 'visible';
  await leafBottom.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], {
    duration: ms * 0.5,
    easing: 'cubic-bezier(0, 0.55, 0.45, 1)',
    fill: 'forwards',
  }).finished;
  put(bottom, to);
  leafBottom.style.visibility = 'hidden';
  cell.dataset.ch = to;
}

const Cell = () => (
  <span className="flap" data-ch=" ">
    <span className="flap__t">
      <b> </b>
    </span>
    <span className="flap__b">
      <b> </b>
    </span>
    <span className="flap__ft">
      <b> </b>
    </span>
    <span className="flap__fb">
      <b> </b>
    </span>
  </span>
);

/** `text` on the board; it flips in when `go` turns true (`delay` ms later), or simply shows with reduced motion. */
export function Flaps({ text, go, delay = 0 }: { text: string; go: boolean; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const cells = Array.from(ref.current?.children ?? []) as HTMLElement[];
    const chars = Array.from(text);
    const settle = () =>
      cells.forEach((c, i) => {
        for (const half of Array.from(c.children)) put(half, chars[i]);
        c.dataset.ch = chars[i];
      });
    if (still()) return settle();
    if (!go) return;
    let alive = true;
    const timers = cells.map((c, i) =>
      window.setTimeout(
        async () => {
          const turns = 3 + ((i * 5 + chars.length) % 4); // 3 to 6 random digits, different for each cell
          try {
            for (let k = 0; k < turns && alive; k++) await flip(c, DIGITS[(Math.random() * 10) | 0], 150);
            if (alive) await flip(c, chars[i], 200);
          } catch {
            /* unmounted mid-flip */
          }
        },
        delay + i * 70,
      ),
    );
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [text, go, delay]);
  return (
    <span ref={ref} className="flaps" aria-hidden="true">
      {Array.from(text).map((_, i) => (
        <Cell key={i} />
      ))}
    </span>
  );
}
