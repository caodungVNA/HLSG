import { useEffect, useRef } from 'react';

/*
 * Two rows of Saigon's street names – the metro line 1 corridor above, line 2's below, outlined – drifting opposite
 * ways. The page's scroll speed drives them: they run faster while the page moves and lean into it (skew), then ease
 * back to a slow drift. One transform per row per frame, written only while the band is on screen.
 */

const ROWS = [
  ['Lê Lợi', 'Hàm Nghi', 'Tôn Đức Thắng', 'Nguyễn Huệ', 'Xa lộ Hà Nội', 'Võ Văn Kiệt', 'Điện Biên Phủ'],
  ['Cách Mạng Tháng 8', 'Trường Chinh', 'Phạm Văn Đồng', 'Nguyễn Thị Minh Khai', 'Hai Bà Trưng', 'Lý Thường Kiệt'],
];

export function StreetBand() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tracks = Array.from(el.querySelectorAll<HTMLElement>('.band__track'));
    let half = tracks.map((t) => t.scrollWidth / 2);
    const measure = () => (half = tracks.map((t) => t.scrollWidth / 2));
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);

    let raf = 0;
    let last = 0;
    let lastY = window.scrollY;
    let v = 0; // the page's scroll speed, eased (px/s)
    let skew = 0;
    let off = 0;
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      const dt = last ? Math.min(0.064, (t - last) / 1000) : 0;
      last = t;
      const y = window.scrollY;
      const vel = dt ? (y - lastY) / dt : 0;
      lastY = y;
      v += (Math.max(-3200, Math.min(3200, vel)) - v) * 0.1;
      off += (64 + Math.abs(v) * 0.32) * dt;
      skew += (Math.max(-8, Math.min(8, -v * 0.0045)) - skew) * 0.12;
      tracks.forEach((tr, i) => {
        const h = half[i] || 1;
        const x = (off * (i ? 0.82 : 1)) % h;
        tr.style.transform = `translate3d(${(i ? x - h : -x).toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
      });
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !raf) {
        last = 0;
        lastY = window.scrollY;
        raf = requestAnimationFrame(step);
      } else if (!e.isIntersecting && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <div ref={ref} className="band" data-dark aria-hidden="true">
      {ROWS.map((row, i) => (
        <div className={`band__row band__row--${i}`} key={i}>
          <div className="band__track">
            {[...row, ...row].map((s, k) => (
              <span key={k}>
                {s}
                <i />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
