import { useRef } from 'react';

/**
 * Drag handle of the phone bottom sheet: swipe up opens it (half the screen), swipe down closes it. The sheet follows
 * the finger while dragging; a short tap still toggles it (screen readers, mouse).
 */
export function SheetGrip({ open, onChange, label }: { open: boolean; onChange: (open: boolean) => void; label: string }) {
  const drag = useRef<{ y: number; h: number; panel: HTMLElement; moved: boolean } | null>(null);

  const end = (dy: number | null) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    d.panel.style.removeProperty('max-height');
    d.panel.style.removeProperty('transition');
    if (dy === null) return;
    if (!d.moved) onChange(!open);
    else if (dy < -24) onChange(true);
    else if (dy > 24) onChange(false);
  };

  return (
    <div
      className="panel__grip"
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-expanded={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onChange(!open);
        }
      }}
      onPointerDown={(e) => {
        const panel = e.currentTarget.closest<HTMLElement>('.panel');
        if (!panel) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, h: panel.getBoundingClientRect().height, panel, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.abs(dy) < 6) return;
        d.moved = true;
        // follow the finger, never taller than half the screen or shorter than the closed sheet
        const h = Math.max(110, Math.min(window.innerHeight * 0.5, d.h - dy));
        d.panel.style.setProperty('transition', 'none');
        d.panel.style.setProperty('max-height', `${h}px`, 'important');
      }}
      onPointerUp={(e) => end(drag.current ? e.clientY - drag.current.y : null)}
      onPointerCancel={() => end(null)}
    >
      <span />
    </div>
  );
}
