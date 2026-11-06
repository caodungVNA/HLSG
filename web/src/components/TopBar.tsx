import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { HlsgMark } from './HlsgMark';
import { RotatingWords } from './RotatingWords';
import { IconLanguage, IconMap, IconMoon, IconPen, IconSliders, IconSun } from './Icons';
import { LanguageSheet, SettingsSheet } from './Settings';

export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <NavLink to="/" className="brand" aria-label="HLSG – Hết Lạc Sài Gòn">
      {/* the HLSG mark: the S of Sài Gòn as a road, lifted by five people (HlsgMark.tsx) */}
      <HlsgMark size={36} />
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
    <footer className="site-footer" title={`${t('creditLine')} ${t('creditMembers')} ${TEAM.join(', ')}`}>
      <span className="site-footer__full">
        © {t('creditLine')} {t('creditMembers')} {TEAM.join(', ')}.
      </span>
      {/* less room: the group, the school and the members, then the group and the school; never a sentence cut off halfway */}
      <span className="site-footer__mid">
        © {t('creditShort')} · {TEAM.join(', ')}
      </span>
      <span className="site-footer__short">© {t('creditShort')}</span>{' '}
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
