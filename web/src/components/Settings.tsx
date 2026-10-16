import { useApp, type ThemeMode } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { Segmented, Sheet } from './ui';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang, setLang } = useI18n();
  const { glass, setGlass, themeMode, setThemeMode, config, provider, setProviderId } = useApp();
  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <div className="form">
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
          <label htmlFor="glass">{t('glassLevel')}</label>
          <div className="glass-demo">
            <div className="glass-demo__bg" aria-hidden="true" />
            <div className="glass glass-demo__pill">{t('preview')}</div>
          </div>
          <input
            id="glass"
            className="range"
            type="range"
            min={0}
            max={100}
            value={Math.round(glass * 100)}
            onChange={(e) => setGlass(Number(e.target.value) / 100)}
            style={{ ['--v' as string]: `${Math.round(glass * 100)}%` }}
          />
          <div className="range-labels">
            <span>{t('glassClear')}</span>
            <span>{t('glassFrosted')}</span>
          </div>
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
            <label>{t('mapProvider')}</label>
            <select value={provider?.id} onChange={(e) => setProviderId(e.target.value)}>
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
