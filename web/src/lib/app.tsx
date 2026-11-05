import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type AppConfig, type Maintenance, type TileProvider } from './api';
import { getSocket } from './socket';

export type ThemeMode = 'system' | 'light' | 'dark';
export type TextSize = 'md' | 'lg' | 'xl';
const TEXT_SCALE: Record<TextSize, number> = { md: 1, lg: 1.15, xl: 1.3 };
type Theme = 'light' | 'dark';

interface AppCtx {
  config: AppConfig | null;
  configError: string | null;
  /** live maintenance state (config + realtime push + 503 answers) */
  maintenance: Maintenance | null;
  provider: TileProvider | null;
  setProviderId: (id: string) => void;
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  setTheme: (t: Theme) => void;
  /** UI text/control size (map itself is not scaled) */
  textSize: TextSize;
  setTextSize: (v: TextSize) => void;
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
/** The last config: a return visit starts from this copy at once, the fresh one follows a moment later. */
const CONFIG_COPY = 'trt.configCopy';
const readConfigCopy = (): AppConfig | null => {
  try {
    const c = read(CONFIG_COPY);
    return c ? (JSON.parse(c) as AppConfig) : null;
  } catch {
    return null;
  }
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(readConfigCopy);
  const [configError, setConfigError] = useState<string | null>(null);
  const [maintenance, setMaintenance] = useState<Maintenance | null>(null);
  // One-time move to the OpenStreetMap defaults: they follow the 2025 city map (new wards, no districts).
  const [providerId, setProviderIdState] = useState<string | null>(() => {
    const saved = read('trt.provider');
    if (read('trt.mapDefaults') !== '4') {
      write('trt.mapDefaults', '4');
      // move everyone to the sharp vector maps once (they can still pick another map afterwards)
      if (saved === 'esri-dark' || saved === 'esri' || saved === 'osm' || saved === 'osm-dark') return null;
    }
    return saved;
  });
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const s = read('trt.theme');
    return s === 'light' || s === 'dark' ? s : 'system';
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [textSize, setTextSizeState] = useState<TextSize>(() => {
    const v = read('trt.textSize');
    return v === 'md' || v === 'xl' ? v : 'lg';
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
          write(CONFIG_COPY, JSON.stringify(c));
          setConfigError(null);
          setMaintenance(c.maintenance ?? null);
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

  // Maintenance switched on / off from /mod reaches every open tab at once.
  useEffect(() => {
    const s = getSocket();
    const on = (m: Maintenance) => setMaintenance(m);
    const onEvent = (e: Event) => setMaintenance((e as CustomEvent<Maintenance>).detail);
    s.on('maintenance', on);
    window.addEventListener('trt:maintenance', onEvent);
    return () => {
      s.off('maintenance', on);
      window.removeEventListener('trt:maintenance', onEvent);
    };
  }, []);

  const theme: Theme = themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f0e0d' : '#fbfaf7');
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', String(TEXT_SCALE[textSize]));
  }, [textSize]);

  const value = useMemo<AppCtx>(() => {
    // vector maps first (sharp text, smooth zoom), then the raster ones
    const vectors: TileProvider[] = (config?.vectorStyles ?? []).map((v) => ({
      id: v.id,
      name: v.name,
      nameEn: v.nameEn,
      url: '',
      attribution: v.attribution,
      maxZoom: 21,
      kind: 'map',
      vectorStyle: v.style,
    }));
    const providers = [...vectors, ...(config?.providers ?? [])];
    const fallback =
      providers.find((p) => p.id === (theme === 'dark' ? 'ofm-dark' : 'ofm-light')) ??
      providers.find((p) => p.id === (theme === 'dark' ? 'osm-dark' : 'osm')) ??
      providers[0] ??
      null;
    const provider = providers.find((p) => p.id === providerId) ?? fallback;
    return {
      config: config ? { ...config, providers } : config,
      configError,
      maintenance,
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
      textSize,
      setTextSize: (v) => {
        setTextSizeState(v);
        write('trt.textSize', v);
      },
    };
  }, [config, configError, maintenance, providerId, theme, themeMode, textSize]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}
