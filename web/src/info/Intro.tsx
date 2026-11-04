import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BenThanh, clockText, saigonTime } from './BenThanh';
import { Decode } from './Decode';
import { firstScene } from './signals';

/*
 * The opening, "Giờ Bến Thành" (Bến Thành time): on night navy the market rises from the street piece by piece – wings,
 * tower, lantern, spire, its gate and windows –, the clock face appears and both hands sweep round to the time in
 * Saigon. Then the face becomes a window: it opens like an iris onto Saigon at night while the tower flies past the
 * camera. Once per browser session, on the home page; any key, click, tap or wheel opens it at once; never with
 * reduced motion. Only transform and opacity animate (the veil is one painted layer that scales).
 */

type Lang = 'vi' | 'en';
const KEY = 'hlsg.intro';
const BUILD_MS = 1250; // the market stands and the clock is set
const OPEN_MS = 1000; // the face opens onto the city
const MAX_WAIT_MS = 3000; // a slow first picture never holds the visitor longer than this

/** Played once per session, on the home page, when motion is welcome (read-only: the session flag is set on play). */
export function introWanted(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (import.meta.env.MODE === 'shots') return false;
  const hash = window.location.hash;
  if (hash && hash !== '#san-pham') return false;
  if (new URLSearchParams(window.location.search).has('nointro')) return false;
  try {
    return !sessionStorage.getItem(KEY);
  } catch {
    return true;
  }
}

const NAME = { vi: 'HẾT LẠC SÀI GÒN', en: 'HCMC LINE SMART GUIDE' };
const PLACE = { vi: 'SÀI GÒN', en: 'SAIGON' };

export function Intro({ lang, onOpen, onDone }: { lang: Lang; onOpen: () => void; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [time] = useState(saigonTime);
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState(false);
  const cb = useRef({ onOpen, onDone });
  cb.current = { onOpen, onDone };

  // the iris: where the clock face sits on this screen, and how far the veil must scale for the face to cover it all
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const m = Math.min(184, Math.max(104, Math.min(vw, vh) * 0.2)); // the mark's size
      const cy = vh * 0.44 - m * 0.0594; // the face's centre: the mark is centred at 44 %, the face at 28.2 / 64 of it
      const r = m * 0.0969; // the face's radius: 6.2 / 64
      const far = Math.hypot(vw / 2, Math.max(cy, vh - cy));
      el.style.setProperty('--m', `${m}px`);
      el.style.setProperty('--cy', `${cy}px`);
      el.style.setProperty('--r', `${r}px`);
      el.style.setProperty('--S', ((far / r) * 1.04).toFixed(2));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* private mode: it plays again next time */
    }
    let opened = false;
    let built = false;
    let scene = false;
    const timers: number[] = [];
    const go = () => {
      if (opened) return;
      opened = true;
      setOpen(true);
      cb.current.onOpen();
      timers.push(window.setTimeout(() => cb.current.onDone(), OPEN_MS));
    };
    const tryOpen = () => built && scene && go();
    const off = firstScene.on(() => {
      scene = true;
      tryOpen();
    });
    timers.push(window.setTimeout(() => setWords(true), 380));
    timers.push(
      window.setTimeout(() => {
        built = true;
        tryOpen();
      }, BUILD_MS),
    );
    timers.push(window.setTimeout(go, MAX_WAIT_MS));
    const skip = () => go();
    const opts = { passive: true } as const;
    const evs = ['pointerdown', 'wheel', 'touchstart', 'keydown'] as const;
    evs.forEach((e) => window.addEventListener(e, skip, opts));
    return () => {
      off();
      timers.forEach((t) => window.clearTimeout(t));
      evs.forEach((e) => window.removeEventListener(e, skip));
    };
  }, []);

  return (
    <div ref={ref} className={`intro ${open ? 'intro--open' : ''}`} aria-hidden="true">
      <div className="intro__veil" />
      <div className="intro__mark">
        <BenThanh time={time} street="#f4f1ea" className="bt--build" />
      </div>
      <div className="intro__words">
        {words && (
          <>
            <p className="intro__name">
              <Decode text={NAME[lang]} ms={620} />
            </p>
            <p className="intro__time">
              <Decode text={`${PLACE[lang]} · ${clockText(time)}`} ms={520} />
            </p>
          </>
        )}
      </div>
    </div>
  );
}
