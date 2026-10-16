import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { getSocket, useConnectionState } from '../lib/socket';
import { IconMap, IconMoon, IconPen, IconShield, IconSliders, IconSun } from './Icons';
import { SettingsSheet } from './Settings';

export function Brand() {
  const { t } = useI18n();
  return (
    <NavLink to="/" className="brand" aria-label="TrackerRT">
      <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--ink-900)" />
        <path d="M18 46 C 24 30, 40 34, 46 18" fill="none" stroke="var(--amber)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="46" cy="18" r="6" fill="var(--mint)" />
        <circle cx="18" cy="46" r="4" fill="#fff" />
      </svg>
      <span className="brand__text">
        <b>TrackerRT</b>
        <small>{t('appTagline')}</small>
      </span>
    </NavLink>
  );
}

export function LiveBadge() {
  const { t } = useI18n();
  const connected = useConnectionState(getSocket());
  return (
    <span className={`live ${connected ? 'live--on' : 'live--off'}`} title={connected ? t('live') : t('reconnecting')}>
      <i />
      {connected ? t('live') : t('reconnecting')}
    </span>
  );
}

export function Prefs() {
  const { lang, setLang, t } = useI18n();
  const { theme, setTheme } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div className="prefs">
      <button className="pill" onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')} aria-label={t('language')} title={t('language')}>
        <span className={lang === 'vi' ? 'is-on' : ''}>VI</span>
        <span className={lang === 'en' ? 'is-on' : ''}>EN</span>
      </button>
      <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t('theme')} title={t('theme')}>
        {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
      </button>
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label={t('settings')} title={t('settings')}>
        <IconSliders size={18} />
      </button>
      {open && <SettingsSheet onClose={() => setOpen(false)} />}
    </div>
  );
}

export function NavTabs() {
  const { t } = useI18n();
  return (
    <nav className="tabs" aria-label="Main">
      <NavLink to="/" end className={({ isActive }) => `tab ${isActive ? 'is-on' : ''}`}>
        <IconMap size={18} />
        <span>{t('liveMap')}</span>
      </NavLink>
      <NavLink to="/editor" className={({ isActive }) => `tab ${isActive ? 'is-on' : ''}`}>
        <IconPen size={18} />
        <span>{t('editor')}</span>
      </NavLink>
      <NavLink to="/mod" className={({ isActive }) => `tab ${isActive ? 'is-on' : ''}`}>
        <IconShield size={18} />
        <span>{t('moderator')}</span>
      </NavLink>
    </nav>
  );
}
