import { useState } from 'react';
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
  const { lang, setLang } = useI18n();
  return (
    <Sheet title="Language" onClose={onClose}>
      <div className="lang-list" role="radiogroup" aria-label="Language">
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
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <IconLanguage size={18} />
        <span>Language</span>
        <small>{LANGUAGES.find((l) => l.value === lang)?.label}</small>
      </button>
      {open && <LanguageSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { textSize, setTextSize, themeMode, setThemeMode, config, provider, setProviderId } = useApp();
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
          <label>Language</label>
          <LanguageButton />
        </div>
        {config && (
          <div className="field">
            <label htmlFor="prov">{t('mapProvider')}</label>
            <select id="prov" value={provider?.id} onChange={(e) => setProviderId(e.target.value)}>
              {config.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="hint">{t('dataFresh')}</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
