import { useState } from 'react';
import { api, type LatLng, type Place } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SearchBox } from './SearchBox';
import { Segmented, Sheet, Spinner } from './ui';

/**
 * "Đi nhanh" (direction A): four round buttons under the search field. Home and School are the user's own places, kept
 * on this device only. Tapping one that is not set (or "Sửa", or right-click / long-press) opens an editor: type the
 * address (with suggestions), or take the spot the map shows / where you are, then save, change or delete it.
 * Airport opens directions to Tân Sơn Nhất; Report opens the report form.
 */
type Key = 'home' | 'school';
type Saved = { lat: number; lng: number; name?: string; address?: string };
type Store = Partial<Record<Key, Saved>>;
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
  me?: LatLng | null;
  onGo: (dest: { pos: LatLng; text: string }) => void;
  onReport: () => void;
  onSaved: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [store, setStore] = useState<Store>(read);
  const [editing, setEditing] = useState<Key | null>(null);

  const label = (k: Key) => (k === 'home' ? t('quickHome') : t('quickSchool'));
  const commit = (next: Store) => {
    setStore(next);
    write(next);
  };

  const own = (k: Key) => {
    const s = store[k];
    return {
      sub: s ? s.name || t('quickSaved') : t('quickAdd'),
      title: s ? [s.name, s.address].filter(Boolean).join(', ') || undefined : t('quickAddHint'),
      onClick: () => (s ? props.onGo({ pos: s, text: s.name || label(k) }) : setEditing(k)),
      onEdit: (e: React.MouseEvent) => {
        e.preventDefault();
        setEditing(k);
      },
    };
  };

  const tiles = [
    { cls: 'qp--home', icon: <IconHome />, label: t('quickHome'), ...own('home') },
    { cls: 'qp--school', icon: <IconSchool />, label: t('quickSchool'), ...own('school') },
    {
      cls: 'qp--air',
      icon: <IconPlane />,
      label: t('quickAirport'),
      sub: 'Tân Sơn Nhất',
      title: undefined,
      onClick: () => props.onGo({ pos: AIRPORT, text: t('quickAirportName') }),
      onEdit: undefined,
    },
    { cls: 'qp--report', icon: <IconPlus />, label: t('report'), sub: t('quickReportSub'), title: undefined, onClick: props.onReport, onEdit: undefined },
  ];

  return (
    <section className="qp" aria-label={t('quickGo')}>
      <div className="qp__head">
        <h3 className="qp__title">{t('quickGo')}</h3>
        <button type="button" className="qp__edit" onClick={() => setEditing(store.home || !store.school ? 'home' : 'school')}>
          {t('quickEdit')}
        </button>
      </div>
      <div className="qp__row">
        {tiles.map((x) => (
          <button key={x.cls} type="button" className={`qp__tile ${x.cls}`} title={x.title} onClick={x.onClick} onContextMenu={x.onEdit}>
            <span className="qp__icon">{x.icon}</span>
            <b>{x.label}</b>
            <small>{x.sub}</small>
          </button>
        ))}
      </div>
      {editing && (
        <QuickPlaceEditor
          which={editing}
          store={store}
          label={label}
          here={props.here}
          me={props.me}
          onWhich={setEditing}
          onClose={() => setEditing(null)}
          onSave={(k, v) => {
            commit({ ...store, [k]: v });
            props.onSaved(t('quickSavedMsg').replace('{p}', label(k)));
            setEditing(null);
          }}
          onDelete={(k) => {
            const next = { ...store };
            delete next[k];
            commit(next);
            props.onSaved(t('quickForgot').replace('{p}', label(k)));
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

/** The Home / School editor: an address field with suggestions, two "use this spot" buttons, a name, save and delete. */
function QuickPlaceEditor(props: {
  which: Key;
  store: Store;
  label: (k: Key) => string;
  here: () => LatLng;
  me?: LatLng | null;
  onWhich: (k: Key) => void;
  onClose: () => void;
  onSave: (k: Key, v: Saved) => void;
  onDelete: (k: Key) => void;
}) {
  const { t } = useI18n();
  const { which, store } = props;
  // a draft per place, so switching Nhà / Trường keeps what was typed
  const [drafts, setDrafts] = useState<Store>(() => ({ ...store }));
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const d = drafts[which];
  const set = (v: Saved | undefined) => setDrafts((all) => ({ ...all, [which]: v }));

  const pick = (p: Place) => {
    set({ lat: p.lat, lng: p.lng, name: p.name, address: p.address });
    setQuery('');
  };
  // a point without a name: ask the server for the street address, keep the point either way
  const usePoint = async (at: LatLng) => {
    setBusy(true);
    set({ lat: at.lat, lng: at.lng, name: d?.name });
    try {
      const r = await api.reverse(at);
      if (r.result) set({ lat: at.lat, lng: at.lng, name: d?.name || r.result.name, address: r.result.address });
    } catch {
      /* offline: the bare point is still fine */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={t('quickEditTitle')} onClose={props.onClose}>
      <div className="form qpe">
        <Segmented<Key>
          value={which}
          onChange={(k) => {
            setQuery('');
            props.onWhich(k);
          }}
          options={[
            { value: 'home', label: t('quickHome') },
            { value: 'school', label: t('quickSchool') },
          ]}
        />
        <div className="field">
          <label>{t('quickAddress')}</label>
          <SearchBox value={query} placeholder={t('quickAddressPh')} near={props.me ?? props.here()} onChange={setQuery} onPick={pick} autoFocus={!d} />
        </div>
        <div className="qpe__spots">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => usePoint(props.here())} disabled={busy}>
            {t('quickUseMap')}
          </button>
          {props.me && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => usePoint(props.me!)} disabled={busy}>
              {t('quickUseMe')}
            </button>
          )}
        </div>
        {d ? (
          <div className="qpe__chosen">
            <div className="field">
              <label htmlFor="qpe-name">{t('quickName')}</label>
              <input
                id="qpe-name"
                maxLength={80}
                value={d.name ?? ''}
                placeholder={props.label(which)}
                onChange={(e) => set({ ...d, name: e.target.value })}
              />
            </div>
            <p className="hint">
              📍 {d.address || `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}`} {busy && <Spinner size={12} />}
            </p>
          </div>
        ) : (
          <p className="hint">{t('quickEmpty')}</p>
        )}
        <div className="form__actions">
          {store[which] && (
            <button type="button" className="btn btn--ghost qpe__del" onClick={() => props.onDelete(which)}>
              {t('quickDelete')}
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={props.onClose}>
            {t('cancel')}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!d || busy}
            onClick={() => d && props.onSave(which, { ...d, name: d.name?.trim() || undefined })}
          >
            {t('quickSave')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
