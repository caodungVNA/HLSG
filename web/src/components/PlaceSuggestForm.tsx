import { useEffect, useState } from 'react';
import { api, ApiError, type LatLng } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Spinner, useToast } from './ui';

/**
 * "Add a missing place": a shop, an apartment block, an office or a house number the map does not know yet, at the
 * point the user long-pressed (or the map centre). A moderator checks it; once approved, search finds it everywhere.
 */
export function PlaceSuggestForm({ at, onDone }: { at: LatLng; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // the street address of the point is filled in for the user (they can correct it)
  useEffect(() => {
    let live = true;
    api
      .reverse(at)
      .then((r) => live && r.result && setAddress((a) => a || [r.result!.name, r.result!.address].filter(Boolean).join(', ').slice(0, 200)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [at]);

  const send = async () => {
    setBusy(true);
    try {
      await api.suggestPlace({ name: name.trim(), address: address.trim() || undefined, note: note.trim() || undefined, lat: at.lat, lng: at.lng });
      toast(t('placeSuggestSent'), 'ok');
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form">
      <p className="hint">{t('placeSuggestHint')}</p>
      <div className="field">
        <label htmlFor="ps-name">{t('placeName')}</label>
        <input id="ps-name" maxLength={160} autoFocus placeholder={t('placeSuggestNameEg')} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ps-addr">{t('placeAddress')}</label>
        <input id="ps-addr" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ps-note">{t('placeSuggestNote')}</label>
        <textarea id="ps-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <p className="hint">
        📍 {at.lat.toFixed(5)}, {at.lng.toFixed(5)} · {t('placeSuggestWhere')}
      </p>
      <div className="form__actions">
        <button className="btn btn--ghost" onClick={onDone}>
          {t('cancel')}
        </button>
        <button className="btn btn--primary" disabled={name.trim().length < 2 || busy} onClick={() => void send()}>
          {busy ? <Spinner /> : null} {t('submit')}
        </button>
      </div>
    </div>
  );
}
