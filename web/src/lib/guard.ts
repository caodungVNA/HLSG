import { useEffect } from 'react';

/**
 * Deterrent against casual inspection of the public site: blocks the browser's right-click menu and the usual
 * DevTools / view-source shortcuts. It cannot stop a determined user (browser menus, disabling JavaScript), so the
 * server never relies on it – every API route is protected on its own.
 */
export function useDevtoolsGuard(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onContext = (e: MouseEvent) => {
      // the map's own right-click menu still works (Leaflet listens itself); only the browser menu is suppressed
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, [contenteditable="true"]')) return; // paste etc. in text fields
      e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        e.key === 'F12' ||
        (mod && e.shiftKey && (k === 'i' || k === 'j' || k === 'c' || k === 'k')) || // DevTools / console / inspect
        (e.metaKey && e.altKey && (k === 'i' || k === 'j' || k === 'c' || k === 'u')) || // macOS variants
        (mod && !e.shiftKey && k === 'u') || // view source
        (mod && !e.shiftKey && k === 's'); // save page
      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('contextmenu', onContext, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('contextmenu', onContext, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [enabled]);
}
