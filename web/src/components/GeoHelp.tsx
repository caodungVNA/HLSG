import { getOnce, inAppBrowser, type GeoFix, type GeoProblem } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { IconLocate } from './Icons';
import { Sheet, Spinner } from './ui';
import { useState } from 'react';

const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = () => /Android/i.test(navigator.userAgent);

/** Explains why there is no location and how to turn it on for this device / browser, with a retry button. */
export function GeoHelp({ problem, onClose, onFix }: { problem: GeoProblem; onClose: () => void; onFix: (f: GeoFix) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(problem);
  const steps =
    now === 'insecure'
      ? [t('geoHelpInsecure')]
      : now === 'unsupported'
        ? [t('geoHelpUnsupported')]
        : now === 'denied'
          ? [inAppBrowser() ? t('geoHelpInApp') : null, isIOS() ? t('geoHelpIos') : isAndroid() ? t('geoHelpAndroid') : t('geoHelpDesktop')].filter(
              (s): s is string => !!s,
            )
          : [t('geoHelpSignal'), isIOS() ? t('geoHelpIosServices') : isAndroid() ? t('geoHelpAndroidGps') : t('geoHelpDesktopWifi')];
  const retry = async () => {
    setBusy(true);
    try {
      onFix(await getOnce());
      onClose();
    } catch (e) {
      setNow((e as { problem?: GeoProblem }).problem ?? 'unavailable');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title={t('geoHelpTitle')} onClose={onClose}>
      <div className="geo-help">
        <p className="geo-help__lead">{now === 'denied' ? t('geoHelpDeniedLead') : t('geoHelpLead')}</p>
        <ol>
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {now !== 'insecure' && now !== 'unsupported' && (
          <button className="btn btn--primary btn--block" onClick={retry} disabled={busy}>
            {busy ? <Spinner /> : <IconLocate size={18} />} {t('geoTryAgain')}
          </button>
        )}
      </div>
    </Sheet>
  );
}
