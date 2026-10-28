import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { RotatingWords } from './RotatingWords';
import { IconLanguage, IconMap, IconMoon, IconPen, IconSliders, IconSun } from './Icons';
import { LanguageSheet, SettingsSheet } from './Settings';

export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <NavLink to="/" className="brand" aria-label="HLSG – Hết Lạc Sài Gòn">
      {/* the HLSG mark (web/public/icon.svg): the S of Sài Gòn as a glowing road on a night sky */}
      <svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="brand-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1b1f4b" />
            <stop offset="1" stopColor="#0a0e1a" />
          </linearGradient>
          <linearGradient id="brand-road" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#ff2e7e" />
            <stop offset=".5" stopColor="#ff6a2b" />
            <stop offset="1" stopColor="#ffc23d" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="15" fill="url(#brand-sky)" />
        <path d="M44 15 H27 A9 9 0 0 0 27 33 H37 A9 9 0 0 1 37 51 H20" fill="none" stroke="url(#brand-road)" strokeWidth="9" strokeLinecap="round" />
        <path d="M44 15 H27 A9 9 0 0 0 27 33 H37 A9 9 0 0 1 37 51 H20" fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="2.5 3.5" strokeLinecap="round" opacity=".9" />
      </svg>
      {!compact && (
        <span className="brand__text">
          <b>HLSG</b>
          <small className="brand__rotate">
            {t('brandNeverLost')}
            <RotatingWords words={['Quận 1', 'Thủ Đức', 'Bến Thành', 'Chợ Lớn', 'Phú Mỹ Hưng', 'Gò Vấp']} />
          </small>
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
