import { useState } from 'react';
import type { LatLng } from '../lib/api';
import { useI18n } from '../lib/i18n';

/**
 * "Đi nhanh" (direction A): four round buttons under the search field. Home and School are the user's own places, kept
 * on this device only; the first tap saves the spot the map is showing (or where you are), right-click / long-press
 * forgets it. Airport opens directions to Tân Sơn Nhất; Report opens the report form.
 */
type Saved = { lat: number; lng: number };
type Store = { home?: Saved; school?: Saved };
const KEY = 'trt.quickPlaces';
const AIRPORT = { lat: 10.8148, lng: 106.6636 };

function read(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
function write(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: kept for this visit only */
  }
}

const IconHome = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z" />
  </svg>
);
const IconSchool = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 3L1 9l11 6 9-4.9V17h2V9z" />
    <path d="M5 13.2V17l7 4 7-4v-3.8L12 17z" />
  </svg>
);
const IconPlane = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
  </svg>
);
const IconPlus = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export function QuickPlaces(props: {
  here: () => LatLng;
  onGo: (dest: { pos: LatLng; text: string }) => void;
  onReport: () => void;
  onSaved: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [store, setStore] = useState<Store>(read);

  const own = (k: 'home' | 'school', label: string) => ({
    sub: store[k] ? t('quickSaved') : t('quickSetHere'),
    onClick: () => {
      const s = store[k];
      if (s) return props.onGo({ pos: s, text: label });
      const p = props.here();
      const next = { ...store, [k]: { lat: p.lat, lng: p.lng } };
      setStore(next);
      write(next);
      props.onSaved(t('quickSavedMsg').replace('{p}', label));
    },
    onForget: (e: React.MouseEvent) => {
      if (!store[k]) return;
      e.preventDefault();
      const next = { ...store };
      delete next[k];
      setStore(next);
      write(next);
      props.onSaved(t('quickForgot').replace('{p}', label));
    },
  });

  const home = own('home', t('quickHome'));
  const school = own('school', t('quickSchool'));
  const tiles = [
    { cls: 'qp--home', icon: <IconHome />, label: t('quickHome'), ...home },
    { cls: 'qp--school', icon: <IconSchool />, label: t('quickSchool'), ...school },
    {
      cls: 'qp--air',
      icon: <IconPlane />,
      label: t('quickAirport'),
      sub: 'Tân Sơn Nhất',
      onClick: () => props.onGo({ pos: AIRPORT, text: t('quickAirportName') }),
      onForget: undefined,
    },
    { cls: 'qp--report', icon: <IconPlus />, label: t('report'), sub: t('quickReportSub'), onClick: props.onReport, onForget: undefined },
  ];

  return (
    <section className="qp" aria-label={t('quickGo')}>
      <h3 className="qp__title">{t('quickGo')}</h3>
      <div className="qp__row">
        {tiles.map((x) => (
          <button key={x.cls} type="button" className={`qp__tile ${x.cls}`} onClick={x.onClick} onContextMenu={x.onForget}>
            <span className="qp__icon">{x.icon}</span>
            <b>{x.label}</b>
            <small>{x.sub}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
