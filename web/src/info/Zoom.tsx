import { useEffect, useRef, useState } from 'react';

/*
 * Tap a photo marked data-zoom="<group>" to see it full size, with its caption (data-caption or alt). Arrows, swipe and the
 * keyboard move through the photos of the same group; Esc, the close button or a tap outside the photo closes it.
 */
interface Shot {
  src: string;
  caption: string;
}

export function Zoom({ lang }: { lang: 'vi' | 'en' }) {
  const [list, setList] = useState<Shot[]>([]);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLDialogElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const open = at >= 0 && list[at];

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const img = (e.target as Element | null)?.closest<HTMLImageElement>('img[data-zoom]');
      if (!img) return;
      e.preventDefault();
      const group = [...document.querySelectorAll<HTMLImageElement>(`img[data-zoom="${CSS.escape(img.dataset.zoom ?? '')}"]`)];
      setList(group.map((x) => ({ src: x.currentSrc || x.src, caption: x.dataset.caption || x.alt || '' })));
      setAt(Math.max(0, group.indexOf(img)));
      from.current = img;
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const go = (step: number) => setAt((i) => (list.length ? (i + step + list.length) % list.length : -1));
  const close = () => {
    setAt(-1);
    from.current?.focus?.({ preventScroll: true });
  };
  const touch = useRef(0);
  const en = lang === 'en';

  return (
    <dialog
      ref={box}
      className="zoom"
      aria-label={en ? 'Photo' : 'Ảnh'}
      onClose={() => setAt(-1)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      {open && (
        <figure className="zoom__fig" key={open.src}>
          <img src={open.src} alt={open.caption} />
          {(open.caption || list.length > 1) && (
            <figcaption>
              {list.length > 1 && <span className="zoom__n">{`${at + 1}/${list.length}`}</span>}
              {open.caption}
            </figcaption>
          )}
        </figure>
      )}
      <button type="button" className="zoom__btn zoom__x" onClick={close} aria-label={en ? 'Close' : 'Đóng'}>
        ×
      </button>
      {list.length > 1 && (
        <>
          <button type="button" className="zoom__btn zoom__prev" onClick={() => go(-1)} aria-label={en ? 'Previous photo' : 'Ảnh trước'}>
            ‹
          </button>
          <button type="button" className="zoom__btn zoom__next" onClick={() => go(1)} aria-label={en ? 'Next photo' : 'Ảnh sau'}>
            ›
          </button>
        </>
      )}
    </dialog>
  );
}
