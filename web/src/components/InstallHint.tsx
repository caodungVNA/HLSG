import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { IconClose } from './Icons';
import ShinyText from './reactbits/ShinyText';
import { useApp } from '../lib/app';

const KEY = 'trt.installHintOff';

/** Chrome / Edge on Android and desktop hand over an install prompt; iOS has none (Share → Add to Home Screen). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
/** In-app browsers (Zalo, Facebook, Messenger, Instagram…) cannot add to the home screen. */
const inAppBrowser = () => /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i.test(navigator.userAgent);

/**
 * "Install HLSG" hint on the live map: the app on iPhone is the web app added to the home screen (full screen,
 * own icon and launch screen), so iOS visitors get the two steps; Android / desktop Chrome get a real install button.
 * Shown once per device until closed; never inside the installed app or on /mod.
 */
export function InstallHint() {
  const { t } = useI18n();
  // ShinyText mixes real colours (CSS variables do not work inside its gradients)
  const { theme } = useApp();
  const { pathname } = useLocation();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [shared, setShared] = useState(false);
  const [off, setOff] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1' || isStandalone();
    } catch {
      return isStandalone();
    }
  });
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  const close = () => {
    setOff(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* private mode */
    }
  };
  if (off || pathname !== '/') return null;
  const ios = isIos() && !inAppBrowser();
  if (!ios && !prompt) return null;
  /**
   * Tap = start installing. Android / desktop Chrome: the real install dialog. iPhone: no web page may add itself to the
   * home screen, so the closest is the Share sheet (where "Add to Home Screen" sits); without Web Share, the steps stay.
   */
  const install = async () => {
    if (prompt) {
      await prompt.prompt();
      await prompt.userChoice.catch(() => null);
      setPrompt(null);
      close();
      return;
    }
    if (navigator.share) {
      setShared(true);
      await navigator.share({ title: 'HLSG – Hết Lạc Sài Gòn', url: location.origin + '/' }).catch(() => {});
    }
  };
  return (
    <div className="install-hint" role="note">
      <button className="install-hint__main" onClick={() => void install()}>
        <img src="/ios/apple-touch-icon.png" alt="" width={36} height={36} />
        <span>
          <b>
            {/* React Bits ShinyText: a light sweeps across the title now and then */}
            <ShinyText color={theme === 'dark' ? '#e8edf4' : '#0f172a'} shineColor="#ffb020" speed={2.4} delay={3}>
              {t('installTitle')}
            </ShinyText>
          </b>
          {ios ? (
            <small>
              {shared ? t('installIosPick') : t('installIos1')}{' '}
              {!shared && (
                <svg viewBox="0 0 24 24" width="15" height="15" aria-label={t('installShare')} role="img">
                  <path fill="currentColor" d="M12 2 7.5 6.5l1.4 1.4L11 5.8V15h2V5.8l2.1 2.1 1.4-1.4L12 2Zm-7 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9h-2v9H7v-9H5Z" />
                </svg>
              )}{' '}
              {shared ? '' : t('installIos2')}
            </small>
          ) : (
            <small>{t('installAndroid')}</small>
          )}
        </span>
        <span className="btn btn--primary btn--sm">{t('install')}</span>
      </button>
      <button className="icon-btn" onClick={close} aria-label={t('close')}>
        <IconClose size={18} />
      </button>
    </div>
  );
}
