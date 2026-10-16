import { useState } from 'react';
import { api, ApiError, type LatLng } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Spinner, useToast } from './ui';

const KINDS = ['bug', 'feature', 'complaint', 'map_issue', 'other'] as const;

export function FeedbackForm({ at, onDone }: { at: LatLng | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('complaint');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      await api.feedback({ kind, message: message.trim(), contact: contact.trim() || undefined, lat: at?.lat, lng: at?.lng });
      toast(t('feedbackSent'), 'ok');
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form">
      <div className="chips-select">
        {KINDS.map((k) => (
          <button key={k} className={`chip-btn ${kind === k ? 'is-on' : ''}`} onClick={() => setKind(k)}>
            {t(`fb_${k}`)}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="fb-msg">{t('message')}</label>
        <textarea id="fb-msg" rows={5} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="fb-contact">{t('contactOptional')}</label>
        <input id="fb-contact" maxLength={200} value={contact} onChange={(e) => setContact(e.target.value)} />
      </div>
      <div className="form__actions">
        <button className="btn btn--ghost" onClick={onDone}>
          {t('cancel')}
        </button>
        <button className="btn btn--primary" disabled={message.trim().length < 5 || busy} onClick={send}>
          {busy ? <Spinner /> : null} {t('submit')}
        </button>
      </div>
    </div>
  );
}
