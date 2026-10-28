import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { IconLanguage, IconMap, IconMoon, IconPen, IconSliders, IconSun } from './Icons';
import { LanguageSheet, SettingsSheet } from './Settings';

export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <NavLink to="/" className="brand" aria-label="HLSG – Hết Lạc Sài Gòn">
      {/* the HLSG mark (web/public/icon.svg): a Saigon road sign, a winding road turning into an arrow */}
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#ffc72c" />
        <rect x="6" y="6" width="52" height="52" rx="9" fill="none" stroke="#111" strokeWidth="3.5" />
        <path d="M22 50 V40 C22 32 42 34 42 24 V20" fill="none" stroke="#111" strokeWidth="7" />
        <path d="M33 22 L42 11 L51 22 Z" fill="#111" />
      </svg>
      {!compact && (
        <span className="brand__text">
          <b>HLSG</b>
          <small>{t('appTagline')}</small>
        </span>
      )}
    </NavLink>
  );
}

export function Prefs() {
  const { t } = useI18n();
  const { theme, setTheme } = useApp();
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  return (
    <div className="prefs">
      <button className="icon-btn" onClick={() => setLangOpen(true)} aria-label={t('language')} title={t('language')}>
        <IconLanguage size={20} />
      </button>
      <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t('theme')} title={t('theme')}>
        {theme === 'dark' ? <IconSun size={20} /> : <IconMoon size={20} />}
      </button>
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label={t('settings')} title={t('settings')}>
        <IconSliders size={20} />
      </button>
      {open && <SettingsSheet onClose={() => setOpen(false)} />}
      {langOpen && <LanguageSheet onClose={() => setLangOpen(false)} />}
    </div>
  );
}

/** Public navigation only. The moderator area lives at /mod and is not advertised on the public map. */
export function NavTabs() {
  const { t } = useI18n();
  return (
    <nav className="tabs" aria-label="Main">
      <NavLink to="/" end className={({ isActive }) => `tab ${isActive ? 'is-on' : ''}`}>
        <IconMap size={20} />
        <span>{t('liveMap')}</span>
      </NavLink>
      <NavLink to="/editor" className={({ isActive }) => `tab ${isActive ? 'is-on' : ''}`}>
        <IconPen size={20} />
        <span>{t('editor')}</span>
      </NavLink>
    </nav>
  );
}

export const TEAM = ['Cao Trần Tiến Dũng', 'Trần Lê Diễm Quỳnh', 'Lâm Gia Phú', 'Nguyễn Trần Triệu Lộc', 'Nguyễn Công Phúc Thịnh'];

/** Page footer: one quiet line at the very bottom of the screen with the project credit. */
export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="site-footer" title={`${t('creditMembers')} ${TEAM.join(', ')}`}>
      <span>
        © {t('creditLine')} {t('creditMembers')} {TEAM.join(', ')}.
      </span>{' '}
      <a href="/privacy" target="_blank" rel="noopener">
        {t('privacyPolicy')}
      </a>
    </footer>
  );
}

/** Project credit: Group 8, Soft Skills course, semester I final project, 2026/2027. */
export function Credits({ variant = 'chip' }: { variant?: 'chip' | 'full' }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const body = (
    <div className="credits__body">
      <p>
        <span className="credits__mark" aria-hidden="true">
          ©
        </span>{' '}
        {t('creditLine')}
      </p>
      <p className="credits__team">
        <b>{t('creditMembers')}</b> {TEAM.join(' · ')}
      </p>
    </div>
  );
  if (variant === 'full') return <section className="credits credits--full">{body}</section>;
  return (
    <div className={`credits ${open ? 'is-open' : ''}`}>
      <button className="credits__chip" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="credits__logo" aria-hidden="true">
          N8
        </span>
        <span>© {t('creditShort')}</span>
      </button>
      {open && body}
    </div>
  );
}
