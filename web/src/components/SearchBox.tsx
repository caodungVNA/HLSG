import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type LatLng, type Place } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { IconLocate, IconSearch } from './Icons';
import { Spinner, useDebounced } from './ui';

interface Props {
  value: string;
  placeholder: string;
  near?: LatLng | null;
  onChange: (text: string) => void;
  onPick: (p: Place) => void;
  onUseMyLocation?: () => void;
  autoFocus?: boolean;
  dot?: 'from' | 'to';
  /** Render suggestions into this element (a full-width slot under the search row) instead of a narrow popup. */
  listHost?: HTMLElement | null;
  onFocus?: () => void;
}

export function SearchBox({ value, placeholder, near, onChange, onPick, onUseMyLocation, autoFocus, dot, listHost, onFocus }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDebounced(value, 300);
  const listId = useId();
  const userTyped = useRef(false);

  useEffect(() => {
    if (!userTyped.current || q.trim().length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    api
      .geocode(q.trim(), near ?? undefined, ctrl.signal)
      .then((r) => {
        setResults(r.results);
        setActive(0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [q, near?.lat, near?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (p: Place) => {
    userTyped.current = false;
    onPick(p);
    setOpen(false);
    setResults([]);
  };

  return (
    <div className="search">
      <div className="search__field">
        {dot ? <span className={`dot dot--${dot}`} /> : <IconSearch size={18} />}
        <input
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          onChange={(e) => {
            userTyped.current = true;
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            onFocus?.();
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, results.length - 1));
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
            else if (e.key === 'Enter') pick(results[active]);
            else return;
            e.preventDefault();
          }}
        />
        {loading && <Spinner />}
        {onUseMyLocation && !loading && (
          <button className="icon-btn icon-btn--sm" onClick={onUseMyLocation} title={t('myLocation')} aria-label={t('myLocation')}>
            <IconLocate size={18} />
          </button>
        )}
      </div>
      {open && results.length > 0 && renderList(
        <ul className={`search__list ${listHost ? 'search__list--inline' : ''}`} id={listId} role="listbox">
          {results.map((r, i) => (
            <li
              key={`${r.lat},${r.lng},${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : ''}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
            >
              <strong>{r.name}</strong>
              <span>{r.address}</span>
            </li>
          ))}
        </ul>,
      )}
    </div>
  );

  function renderList(list: JSX.Element) {
    return listHost ? createPortal(list, listHost) : list;
  }
}
