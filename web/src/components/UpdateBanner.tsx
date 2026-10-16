import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';

declare const __BUILD_ID__: string;

/** Polls /version.json; when a newer build is deployed, offers a one-tap reload so nobody runs a stale UI. */
export function UpdateBanner() {
  const { t } = useI18n();
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const check = () =>
      fetch('/version.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((v: { build?: string } | null) => v?.build && v.build !== __BUILD_ID__ && setStale(true))
        .catch(() => {});
    const timer = setInterval(check, 5 * 60_000);
    const onVis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  if (!stale) return null;
  return (
    <div className="update glass" role="status">
      <span>{t('updateAvailable')}</span>
      <button className="btn btn--primary btn--sm" onClick={() => location.reload()}>
        {t('reload')}
      </button>
    </div>
  );
}
