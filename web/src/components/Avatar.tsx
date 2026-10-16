import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { avatarUrl } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Sheet, Spinner } from './ui';

/** First letters of the first and last word ("Cao Dũng" → "CD", "caodung" → "C"), Unicode-safe. */
export function initials(name: string) {
  const words = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (!words.length) return '?';
  const first = (w: string) => Array.from(w)[0] ?? '';
  const out = words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0]);
  return out.toLocaleUpperCase('vi');
}

function hue(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % 360;
}

/** Round avatar: the stored photo, or the initials centred in the circle when there is none (or it fails to load). */
export function Avatar({ name, seed, id, size = 36, src }: { name: string; seed?: string; id?: string | null; size?: number; src?: string }) {
  const [broken, setBroken] = useState(false);
  const url = src ?? (id ? avatarUrl(id) : null);
  useEffect(() => setBroken(false), [url]);
  const style = { width: size, height: size, ['--av-h' as string]: hue(seed ?? name), fontSize: Math.round(size * 0.4) };
  return (
    <span className="avatar" style={style} aria-label={name} role="img">
      {url && !broken ? (
        <img src={url} alt="" width={size} height={size} draggable={false} loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        <span className="avatar__txt" aria-hidden="true">
          {initials(name)}
        </span>
      )}
    </span>
  );
}

const OUT = 256;
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;

type View = { x: number; y: number; zoom: number; rot: number };
const START: View = { x: 0, y: 0, zoom: 1, rot: 0 };

/**
 * Crop editor: the image always covers the round frame (cannot be dragged off it), so whatever is saved fills the
 * circle. Drag / arrow keys to move; wheel, pinch, slider or +/- to zoom (around the cursor or pinch centre);
 * rotate in 90° steps. Exports a 256×256 WebP (JPEG fallback) under the server's size limit.
 */
export function AvatarEditor({ file, maxBytes, onCancel, onSave }: { file: File; maxBytes: number; onCancel: () => void; onSave: (b: Blob) => Promise<void> }) {
  const { t } = useI18n();
  const frameRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState(false);
  const [size, setSize] = useState(260);
  const [v, setV] = useState<View>(START);
  const [busy, setBusy] = useState(false);
  const vRef = useRef(v);
  vRef.current = v;

  // Decode the picked file locally (never uploaded uncropped).
  useEffect(() => {
    if (file.size > MAX_INPUT_BYTES) {
      setError(true);
      return;
    }
    const url = URL.createObjectURL(file);
    const el = new Image();
    let alive = true;
    el.onload = () => alive && (el.naturalWidth && el.naturalHeight ? setImg(el) : setError(true));
    el.onerror = () => alive && setError(true);
    el.src = url;
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(el.clientWidth || 260));
    ro.observe(el);
    setSize(el.clientWidth || 260);
    return () => ro.disconnect();
  }, [img]);

  const geom = useCallback(
    (rot: number) => {
      const w = img?.naturalWidth ?? 1;
      const h = img?.naturalHeight ?? 1;
      const [rw, rh] = rot % 180 ? [h, w] : [w, h];
      return { w, h, rw, rh, base: size / Math.min(rw, rh) };
    },
    [img, size],
  );

  const clamp = useCallback(
    (n: View): View => {
      const { rw, rh, base } = geom(n.rot);
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, n.zoom));
      const s = base * zoom;
      const mx = Math.max(0, (rw * s - size) / 2);
      const my = Math.max(0, (rh * s - size) / 2);
      return { rot: n.rot, zoom, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) };
    },
    [geom, size],
  );

  // Re-clamp when the frame resizes (e.g. phone rotation).
  useEffect(() => setV((cur) => clamp(cur)), [clamp]);

  /** Zoom to `zoom`, keeping the image point under (px, py) — relative to the frame centre — fixed. */
  const zoomAt = useCallback(
    (zoom: number, px = 0, py = 0) =>
      setV((cur) => {
        const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
        const k = z / cur.zoom;
        return clamp({ ...cur, zoom: z, x: px - (px - cur.x) * k, y: py - (py - cur.y) * k });
      }),
    [clamp],
  );

  // Wheel needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = frameRef.current;
    if (!el || !img) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
      zoomAt(vRef.current.zoom * factor, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [img, zoomAt]);

  // Pointer drag (mouse, pen, one finger) and two-finger pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: vRef.current.zoom };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const r = frameRef.current!.getBoundingClientRect();
      const mid = { x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2 };
      zoomAt((pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.dist, mid.x, mid.y);
    } else if (pointers.current.size === 1) {
      setV((cur) => clamp({ ...cur, x: cur.x + now.x - prev.x, y: cur.y + now.y - prev.y }));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 32 : 8;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      setV((cur) => clamp({ ...cur, x: cur.x + moves[e.key][0], y: cur.y + moves[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') zoomAt(v.zoom * 1.15);
    else if (e.key === '-') zoomAt(v.zoom / 1.15);
  };

  const save = async () => {
    if (!img || busy) return;
    setBusy(true);
    try {
      const { w, h, base } = geom(v.rot);
      const k = OUT / size;
      const canvas = document.createElement('canvas');
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; // transparent PNGs get a white backdrop (JPEG fallback has no alpha)
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(OUT / 2 + v.x * k, OUT / 2 + v.y * k);
      ctx.rotate((v.rot * Math.PI) / 180);
      const s = base * v.zoom * k;
      ctx.scale(s, s);
      ctx.drawImage(img, -w / 2, -h / 2);
      const encode = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
      let blob: Blob | null = null;
      for (const q of [0.9, 0.8, 0.65, 0.5]) {
        blob = await encode('image/webp', q);
        if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', q); // Safari < 17 cannot encode WebP
        if (blob && blob.size <= maxBytes) break;
      }
      if (!blob) throw new Error('encode');
      await onSave(blob);
    } finally {
      setBusy(false);
    }
  };

  const { w, h, base } = geom(v.rot);
  return (
    <Sheet title={t('cropTitle')} onClose={onCancel}>
      {error ? (
        <p className="hint hint--warn">{t('imageUnreadable')}</p>
      ) : !img ? (
        <Spinner size={22} />
      ) : (
        <div className="cropper">
          <div
            ref={frameRef}
            className="cropper__frame"
            tabIndex={0}
            aria-label={t('cropHint')}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{
                width: w,
                height: h,
                left: size / 2 - w / 2,
                top: size / 2 - h / 2,
                transform: `translate(${v.x}px, ${v.y}px) rotate(${v.rot}deg) scale(${base * v.zoom})`,
              }}
            />
            <div className="cropper__mask" />
          </div>
          <p className="hint">{t('cropHint')}</p>
          <div className="cropper__controls">
            <label className="cropper__zoom">
              <span>{t('zoom')}</span>
              <input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step={0.01} value={v.zoom} onChange={(e) => zoomAt(Number(e.target.value))} />
            </label>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setV((cur) => clamp({ ...cur, rot: (cur.rot + 90) % 360 }))}>
              ⟳ {t('rotate')}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setV(START)}>
              {t('reset')}
            </button>
          </div>
          <div className="cropper__actions">
            <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
              {t('cancel')}
            </button>
            <button type="button" className="btn btn--primary" onClick={save} disabled={busy}>
              {busy && <Spinner />} {t('save')}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
