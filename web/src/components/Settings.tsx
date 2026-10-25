import { useState } from 'react';
import { api, resetDeviceId } from '../lib/api';
import { useApp, type TextSize, type ThemeMode } from '../lib/app';
import { useI18n, type Lang } from '../lib/i18n';
import { IconCheck, IconLanguage } from './Icons';
import { Segmented, Sheet } from './ui';

export const LANGUAGES: { value: Lang; label: string; hint: string }[] = [
  { value: 'vi', label: 'Tiếng Việt', hint: 'Vietnamese' },
  { value: 'en', label: 'English', hint: 'Tiếng Anh' },
];

/** Popup for choosing the interface language. */
export function LanguageSheet({ onClose }: { onClose: () => void }) {
  const { lang, setLang, t } = useI18n();
  return (
    <Sheet title={t('language')} onClose={onClose}>
      <div className="lang-list" role="radiogroup" aria-label={t('language')}>
        {LANGUAGES.map((l) => (
          <button
            key={l.value}
            role="radio"
            aria-checked={lang === l.value}
            className={`lang-opt ${lang === l.value ? 'is-on' : ''}`}
            onClick={() => {
              setLang(l.value);
              onClose();
            }}
          >
            <span>
              <b>{l.label}</b>
              <small>{l.hint}</small>
            </span>
            {lang === l.value && <IconCheck size={20} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Row that shows the current language and opens the picker. */
export function LanguageButton({ className = 'lang-row' }: { className?: string }) {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <IconLanguage size={18} />
        <span>{t('language')}</span>
        <small>{LANGUAGES.find((l) => l.value === lang)?.label}</small>
      </button>
      {open && <LanguageSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const { textSize, setTextSize, themeMode, setThemeMode, config, provider, setProviderId } = useApp();
  const [erasing, setErasing] = useState(false);
  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <div className="form">
        <div className="field">
          <label>{t('textSize')}</label>
          <Segmented<TextSize>
            value={textSize}
            onChange={setTextSize}
            options={[
              { value: 'md', label: t('textMd') },
              { value: 'lg', label: t('textLg') },
              { value: 'xl', label: t('textXl') },
            ]}
          />
          <p className="hint">{t('textSizeHint')}</p>
        </div>
        <div className="field">
          <label>{t('theme')}</label>
          <Segmented<ThemeMode>
            value={themeMode}
            onChange={setThemeMode}
            options={[
              { value: 'system', label: t('themeSystem') },
              { value: 'light', label: t('themeLight') },
              { value: 'dark', label: t('themeDark') },
            ]}
          />
        </div>
        <div className="field">
          <label>{t('language')}</label>
          <LanguageButton />
        </div>
        {config && (
          <div className="field">
            <label htmlFor="prov">{t('mapProvider')}</label>
            <select id="prov" value={provider?.id} onChange={(e) => setProviderId(e.target.value)}>
              {config.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'en' && p.nameEn ? p.nameEn : p.name}
                </option>
              ))}
            </select>
            <p className="hint">{t('dataFresh')}</p>
          </div>
        )}
        <div className="field">
          <label>{t('yourData')}</label>
          <p className="hint">
            <a href="/privacy" target="_blank" rel="noopener">
              {t('privacyPolicy')}
            </a>{' '}
            ·{' '}
            <a href="/delete-data" target="_blank" rel="noopener">
              {t('deleteDataInfo')}
            </a>
          </p>
          <button
            className="btn btn--danger"
            disabled={erasing}
            onClick={async () => {
              if (!window.confirm(t('deleteMyDataAsk'))) return;
              setErasing(true);
              try {
                await api.eraseMyData();
                resetDeviceId();
                window.alert(t('deleteMyDataDone'));
              } catch (e) {
                window.alert(e instanceof Error ? e.message : String(e));
              } finally {
                setErasing(false);
              }
            }}
          >
            {t('deleteMyData')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
