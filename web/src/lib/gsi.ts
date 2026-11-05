export interface GoogleId {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string; auto_select?: boolean }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
      prompt: () => void;
      disableAutoSelect: () => void;
    };
  };
}
declare global {
  interface Window {
    google?: GoogleId;
  }
}

/** Google's sign-in script, loaded only where it can be used and only once. */
let gsiLoad: Promise<GoogleId> | null = null;
export const loadGsi = () =>
  (gsiLoad ??= new Promise<GoogleId>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error('gsi')));
    s.onerror = () => {
      gsiLoad = null;
      reject(new Error('gsi'));
    };
    document.head.appendChild(s);
  }));

/**
 * "This browser was signed in last time": the session cookie is HttpOnly, so this is how the sign-in page knows, before the
 * server answers, whether to show the button straight away or wait for the profile. Only a hint: the server decides.
 */
const HINT_KEY = 'trt.acct';
export const accountHint = {
  get(): boolean {
    try {
      return localStorage.getItem(HINT_KEY) === '1';
    } catch {
      return false;
    }
  },
  set(on: boolean) {
    try {
      if (on) localStorage.setItem(HINT_KEY, '1');
      else localStorage.removeItem(HINT_KEY);
    } catch {
      /* ignore */
    }
  },
};

/** The sign-in button will be needed soon: its script downloads now, alongside the app, not after it. */
export function preloadGsi() {
  if (!accountHint.get()) void loadGsi().catch(() => {});
}
