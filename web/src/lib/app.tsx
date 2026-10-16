import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type AppConfig, type TileProvider } from './api';

export type ThemeMode = 'system' | 'light' | 'dark';
type Theme = 'light' | 'dark';

interface AppCtx {
  config: AppConfig | null;
  configError: string | null;
  provider: TileProvider | null;
  setProviderId: (id: string) => void;
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  setTheme: (t: Theme) => void;
  /** 0 = crystal clear glass, 1 = fully frosted/opaque */
  glass: number;
  setGlass: (v: number) => void;
}

const Ctx = createContext<AppCtx | null>(null);

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

const CONFIG_REFRESH_MS = 10 * 60_000;

export function AppProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [providerId, setProviderIdState] = useState<string | null>(read('trt.provider'));
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const s = read('trt.theme');
    return s === 'light' || s === 'dark' ? s : 'system';
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [glass, setGlassState] = useState(() => {
    const v = Number(read('trt.glass'));
    return Number.isFinite(v) && read('trt.glass') !== null ? Math.min(1, Math.max(0, v)) : 0.45;
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Config (map providers, report types) is refreshed periodically so short-lived tile sessions
  // (e.g. Google Map Tiles) and newly configured providers never go stale in a long-open tab.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = (attempt = 0) =>
      api
        .config()
        .then((c) => {
          if (cancelled) return;
          setConfig(c);
          setConfigError(null);
          timer = setTimeout(() => load(0), CONFIG_REFRESH_MS);
        })
        .catch((e) => {
          if (cancelled) return;
          setConfigError(String(e.message ?? e));
          timer = setTimeout(() => load(attempt + 1), Math.min(10_000, 1000 * 2 ** attempt));
        });
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const theme: Theme = themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#070c16' : '#eef1f7');
  }, [theme]);

  useEffect(() => {
    const s = document.documentElement.style;
    // Map slider (0..1) to glass alpha and blur. Clearer glass blurs more to keep text legible.
    s.setProperty('--glass-alpha', (0.12 + glass * 0.8).toFixed(3));
    s.setProperty('--glass-blur', `${Math.round(30 - glass * 14)}px`);
  }, [glass]);

  const value = useMemo<AppCtx>(() => {
    const providers = config?.providers ?? [];
    const fallback = providers.find((p) => p.id === (theme === 'dark' ? 'osm-dark' : 'osm')) ?? providers[0] ?? null;
    const provider = providers.find((p) => p.id === providerId) ?? fallback;
    return {
      config,
      configError,
      provider,
      setProviderId: (id) => {
        setProviderIdState(id);
        write('trt.provider', id);
      },
      theme,
      themeMode,
      setThemeMode: (m) => {
        setThemeModeState(m);
        write('trt.theme', m);
      },
      setTheme: (t) => {
        setThemeModeState(t);
        write('trt.theme', t);
      },
      glass,
      setGlass: (v) => {
        setGlassState(v);
        write('trt.glass', String(v));
      },
    };
  }, [config, configError, providerId, theme, themeMode, glass]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}
