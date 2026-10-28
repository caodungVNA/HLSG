import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LanguageButton } from '../components/Settings';
import { Brand, SiteFooter } from '../components/TopBar';
import { Spinner } from '../components/ui';
import ShinyText from '../components/reactbits/ShinyText';
import { api, type Maintenance } from '../lib/api';
import { useApp } from '../lib/app';
import { useDevtoolsGuard } from '../lib/guard';
import { useI18n } from '../lib/i18n';

/** Public page shown while a moderator has switched maintenance mode on (/maintenance). */
export default function MaintenancePage() {
  const { t, lang } = useI18n();
  const { config, maintenance } = useApp();
  const preview = new URLSearchParams(useLocation().search).has('preview');
  const [polled, setPolled] = useState<Maintenance | null>(null);
  const [checking, setChecking] = useState(false);
  const state = polled && maintenance ? (polled.at >= maintenance.at ? polled : maintenance) : (polled ?? maintenance);

  const check = () => {
    setChecking(true);
    api
      .maintenance()
      .then(setPolled)
      .catch(() => {})
      .finally(() => setChecking(false));
  };
  // Realtime push normally ends maintenance at once; polling is the fallback (e.g. behind a strict proxy).
  useEffect(() => {
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  if (!preview && config && state && !state.on) return <Navigate to="/" replace />;

  const until = state?.until
    ? new Date(state.until).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
    : null;
  return (
    <div className="maint-page">
      <main className="maint-page__card" aria-live="polite">
        <div className="maint-page__top">
          <Brand />
          <LanguageButton className="lang-row lang-row--compact" />
        </div>
        <svg className="maint-page__art" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="var(--surface-2)" />
          <path d="M32 84 50 36h20l18 48" fill="none" stroke="var(--amber)" strokeWidth="7" strokeLinejoin="round" />
          <path d="M40 64h40M36 74h48" stroke="var(--text)" strokeWidth="5" strokeLinecap="round" opacity=".85" />
          <path d="M26 88h68" stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
        </svg>
        <h1>
          <ShinyText color={document.documentElement.dataset.theme === 'dark' ? '#e8edf4' : '#0f172a'} shineColor="#ffb020" speed={3} delay={1}>
            {t('maintenanceTitle')}
          </ShinyText>
        </h1>
        <p className="maint-page__msg">{state?.message || t('maintenanceDefault')}</p>
        {until && <p className="maint-page__until">{t('maintenanceUntil', { time: until })}</p>}
        <p className="hint">{t('maintenanceAuto')}</p>
        <button className="btn btn--primary" onClick={check} disabled={checking}>
          {checking && <Spinner />} {t('maintenanceRetry')}
        </button>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Sends every public page to /maintenance while maintenance mode is on (moderator pages stay reachable). */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { maintenance, config } = useApp();
  const { pathname } = useLocation();
  // F12 / right-click inspect guard on public pages (moderators keep their tools in /mod)
  useDevtoolsGuard(config?.devtoolsGuard !== false && !pathname.startsWith('/mod'));
  if (maintenance?.on && !pathname.startsWith('/mod') && !pathname.startsWith('/maintenance')) return <Navigate to="/maintenance" replace />;
  return <>{children}</>;
}
