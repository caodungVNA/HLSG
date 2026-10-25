import { useState } from 'react';
import { api, ApiError, API_BASE, reportText, type AppConfig, type LatLng, type Report } from '../lib/api';
import { fmtAgo } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { IconCheck, IconClose, IconThumbDown, ReportGlyph, TYPE_COLOR } from './Icons';
import { useToast } from './ui';

export function ReportDetail({
  report,
  config,
  myPos,
  onClose,
  onUpdated,
}: {
  report: Report;
  config: AppConfig;
  myPos: LatLng | null;
  onClose: () => void;
  onUpdated: (r: Report) => void;
}) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const meta = config.reportTypes[report.type];

  const vote = async (v: 1 | -1) => {
    setBusy(true);
    try {
      const res = await api.vote(report.id, v, myPos);
      onUpdated(res.report);
      toast(t('thanksVote'), 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="detail" style={{ ['--c' as string]: TYPE_COLOR[report.type] }}>
      <header className="detail__head">
        <span className="detail__icon">
          <ReportGlyph type={report.type} size={22} />
        </span>
        <div className="detail__titles">
          <span className="eyebrow">{lang === 'vi' ? meta.label : meta.labelEn}</span>
          <h3>{reportText(report, lang).title}</h3>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <IconClose />
        </button>
      </header>
      <div className="detail__meta">
        <span className={`chip chip--${report.status}`}>{t(`status_${report.status}` as 'status_active')}</span>
        {report.verifiedBy && <span className="chip chip--verified">{t(`verifiedBy_${report.verifiedBy}` as 'verifiedBy_ai')}</span>}
        <span className="muted">{fmtAgo(report.createdAt, lang)}</span>
        <span className="muted">
          ▲ {report.upvotes} · ▼ {report.downvotes}
        </span>
      </div>
      {report.description && <p className="detail__desc">{reportText(report, lang).description}</p>}
      {report.photos.length > 0 && (
        <div className="detail__photos">
          {report.photos.map((p) => (
            <a key={p} href={API_BASE + p} target="_blank" rel="noreferrer">
              <img src={API_BASE + p} alt="" loading="lazy" decoding="async" />
            </a>
          ))}
        </div>
      )}
      {(report.status === 'active' || report.status === 'needs_review' || report.status === 'pending') && (
        <div className="detail__votes">
          <button className="btn btn--ok" disabled={busy} onClick={() => vote(1)}>
            <IconCheck size={18} /> {t('stillThere')}
          </button>
          <button className="btn btn--ghost" disabled={busy} onClick={() => vote(-1)}>
            <IconThumbDown size={18} /> {t('notThere')}
          </button>
        </div>
      )}
    </article>
  );
}
