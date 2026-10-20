import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type AppConfig, type LatLng, type Report, type ReportType } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { shrinkImage } from '../lib/image';
import { IconCamera, IconClose, ReportGlyph, TYPE_COLOR } from './Icons';
import { Segmented, Spinner, useToast } from './ui';

const QUICK_TYPES: ReportType[] = ['construction', 'metro_works', 'closure', 'jam', 'accident', 'flood', 'hazard', 'police', 'speed_camera', 'map_edit'];

interface Props {
  config: AppConfig;
  location: LatLng | null;
  line: [number, number][];
  reporterPos: LatLng | null;
  initialType?: ReportType;
  allowedTypes?: ReportType[];
  onDone: (r: Report | null) => void;
  /** When provided the parent shows a map-picking UI; form shows instructions only. */
  pickHint?: boolean;
  submitOverride?: (data: Record<string, unknown>, photos: File[]) => Promise<{ merged: boolean; report: Report }>;
  /** Quick report: offer to switch to drawing a whole road stretch (opens the contribute page on that tool). */
  stretchLink?: boolean;
}

export function ReportForm({ config, location, line, reporterPos, initialType, allowedTypes, onDone, pickHint, submitOverride, stretchLink }: Props) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [type, setType] = useState<ReportType>(initialType ?? 'construction');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const meta = config.reportTypes[type];
  const types = allowedTypes ?? QUICK_TYPES;
  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const canSubmit = !!location && (!meta.needsPhoto || photos.length > 0) && !busy;

  const submit = async () => {
    if (!location) return;
    setBusy(true);
    try {
      const data = {
        type,
        lat: location.lat,
        lng: location.lng,
        line: line.length >= 2 ? line : null,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        severity,
        reporterLat: reporterPos?.lat ?? null,
        reporterLng: reporterPos?.lng ?? null,
      };
      const res = submitOverride ? await submitOverride(data, photos) : await api.submitReport(data, photos);
      toast(res.merged ? t('merged') : t('submitted'), 'ok');
      onDone(res.report);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form">
      <div className="field">
        <label>{t('reportType')}</label>
        <div className="type-grid">
          {types.map((k) => (
            <button
              key={k}
              className={`type-tile ${type === k ? 'is-on' : ''}`}
              style={{ ['--c' as string]: TYPE_COLOR[k] }}
              onClick={() => setType(k)}
              aria-pressed={type === k}
            >
              <span className="type-tile__icon">
                <ReportGlyph type={k} size={22} />
              </span>
              <span>{lang === 'vi' ? config.reportTypes[k].label : config.reportTypes[k].labelEn}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>{t('location')}</label>
        <p className={`hint ${location ? 'hint--ok' : ''}`}>
          {location && reporterPos && location.lat === reporterPos.lat && location.lng === reporterPos.lng && line.length < 2
            ? lang === 'vi'
              ? '📍 Vị trí GPS của bạn'
              : '📍 Your GPS position'
            : location
            ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}${line.length >= 2 ? ` · ${line.length} pts` : ''}`
            : pickHint
              ? t('pickOnMap')
              : t('geoDenied')}
        </p>
        {stretchLink && (
          <a className="link" href="/editor?tool=line">
            {lang === 'vi' ? 'Báo cho cả một đoạn đường? Chọn đoạn đường trên bản đồ →' : 'A whole road stretch? Draw it on the map →'}
          </a>
        )}
      </div>

      <div className="field">
        <label htmlFor="rf-title">{t('title')}</label>
        <input id="rf-title" value={title} maxLength={120} placeholder={lang === 'vi' ? meta.label : meta.labelEn} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="rf-desc">{t('description')}</label>
        <textarea id="rf-desc" rows={3} maxLength={2000} value={description} placeholder={t('descriptionHint')} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="field">
        <label>{t('severity')}</label>
        <Segmented
          value={severity}
          onChange={setSeverity}
          options={[
            { value: 'low', label: t('sev_low') },
            { value: 'medium', label: t('sev_medium') },
            { value: 'high', label: t('sev_high') },
          ]}
        />
      </div>
      <div className="field">
        <label>
          {t('photos')} {meta.needsPhoto && <em className="req">· {t('photosRequired')}</em>}
        </label>
        <div className="photos">
          {previews.map((u, i) => (
            <div className="photo" key={u}>
              <img src={u} alt="" />
              <button className="photo__x" aria-label={t('delete')} onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>
                <IconClose size={14} />
              </button>
            </div>
          ))}
          {photos.length < config.maxPhotos && (
            <label className="photo photo--add">
              <IconCamera size={22} />
              <span>{t('addPhoto')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                multiple
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).slice(0, config.maxPhotos - photos.length);
                  e.target.value = '';
                  // resized on the device first: quick to send, quick for moderators and the map to load
                  void Promise.all(files.map(shrinkImage)).then((small) => setPhotos((p) => [...p, ...small].slice(0, config.maxPhotos)));
                }}
              />
            </label>
          )}
        </div>
      </div>
      {!config.aiReview && <p className="hint hint--warn">{t('aiOff')}</p>}
      <div className="form__actions">
        <button className="btn btn--ghost" onClick={() => onDone(null)}>
          {t('cancel')}
        </button>
        <button className="btn btn--primary" disabled={!canSubmit} onClick={submit}>
          {busy ? (
            <>
              <Spinner /> {t('sending')}
            </>
          ) : (
            t('submit')
          )}
        </button>
      </div>
    </div>
  );
}
