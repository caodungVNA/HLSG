import { useApp, type TextSize, type ThemeMode } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { Credits } from './TopBar';
import { Segmented, Sheet } from './ui';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang, setLang } = useI18n();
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
          <label>{t('language')}</label>
          <Segmented
            value={lang}
            onChange={setLang}
            options={[
              { value: 'vi', label: 'Tiếng Việt' },
              { value: 'en', label: 'English' },
            ]}
          />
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
        <div className="field">
          <label>{t('about')}</label>
          <Credits variant="full" />
        </div>
      </div>
    </Sheet>
  );
}
