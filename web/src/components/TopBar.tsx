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
      {/* the HLSG mark (web/public/icon.svg): a hand-drawn route shaped like the S of Sài Gòn, coral on paper */}
      <svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15" fill="#faf4ec" />
        <path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="#f0533c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="44" cy="17" r="3.8" fill="#faf4ec" stroke="#f0533c" strokeWidth="3" />
        <circle cx="20" cy="47" r="4.6" fill="#f0533c" />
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
