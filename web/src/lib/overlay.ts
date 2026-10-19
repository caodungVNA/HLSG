import { useEffect, type RefObject } from 'react';

/**
 * Only one floating layer (menu, map layers, search list, phone sheet) is open at a time: opening one announces
 * itself and every other open layer closes, so they never stack on top of each other.
 */
export type OverlayId = 'menu' | 'layers' | 'sheet';

export function announceOverlay(id: OverlayId) {
  window.dispatchEvent(new CustomEvent<OverlayId>('trt:overlay', { detail: id }));
}

/** Closes this layer when another one opens, when the user taps / clicks outside it, or presses Escape. */
export function useExclusiveOverlay(id: OverlayId, open: boolean, close: () => void, inside: RefObject<HTMLElement | null>[] = []) {
  useEffect(() => {
    if (!open) return;
    announceOverlay(id);
    const onOther = (e: Event) => (e as CustomEvent<OverlayId>).detail !== id && close();
    const onDown = (e: PointerEvent) => {
      if (!inside.length) return;
      const target = e.target as Node;
      if (inside.some((r) => r.current?.contains(target))) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('trt:overlay', onOther);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('trt:overlay', onOther);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, open]);
}
