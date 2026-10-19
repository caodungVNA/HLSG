import type { RoadInfo } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { FLOW_COLORS } from './MapView';
import { IconClose } from './Icons';
import { Spinner } from './ui';

const DAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const level = (r: number) => (r < 0.5 ? 2 : r < 0.75 ? 1 : 0);

/** Small bar chart: one bar per value, taller = more congested (1 - speed ratio), coloured by level. */
function Bars({ values, labels, mark }: { values: number[]; labels: (i: number) => string | null; mark?: number }) {
  const w = 100 / values.length;
  return (
    <div className="road-bars">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-hidden="true">
        {values.map((r, i) => {
          const h = 4 + (1 - r) * 26;
          return <rect key={i} x={i * w + w * 0.12} y={30 - h} width={w * 0.76} height={h} rx={0.8} fill={FLOW_COLORS[level(r)]} opacity={mark === undefined || mark === i ? 1 : 0.72} />;
        })}
      </svg>
      {/* labels as text (not inside the stretched SVG), so they stay sharp and undistorted */}
      <div className="road-bars__labels" style={{ gridTemplateColumns: `repeat(${values.length}, 1fr)` }}>
        {values.map((_, i) => (
          <span key={i}>{labels(i) ?? ''}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Road card: shown when a road is tapped. Sits beside / below the map content (never on top of the road itself)
 * and explains when this road is usually busy – by hour, by weekday – plus the measured weekly / monthly averages.
 */
export function RoadCard({ road, loading, onClose }: { road: RoadInfo | null; loading: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  const days = lang === 'vi' ? DAYS_VI : DAYS_EN;
  const lvlText = (l: number) => (l === 2 ? t('flowRed') : l === 1 ? t('flowYellow') : t('flowGreen'));
  return (
    <section className="road-card" aria-live="polite">
      <header className="road-card__head">
        <b>{road?.name || t('roadUnnamed')}</b>
        <button className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <IconClose size={18} />
        </button>
      </header>
      {loading && !road ? (
        <Spinner />
      ) : !road ? (
        <p className="hint">{t('roadNone')}</p>
      ) : (
        <>
          <p className="road-card__now">
            <i style={{ background: FLOW_COLORS[road.now.level] }} />
            <b>{lvlText(road.now.level)}</b>
            <span>
              {road.now.speed !== null
                ? `· ${road.now.speed} km/h ${t('roadMeasured')}`
                : `· ~${road.now.expected} km/h ${t('roadUsual')}`}{' '}
              ({t('roadFree')} {road.free} km/h)
            </span>
          </p>
          <h4>{t('roadPeaks')}</h4>
          <ul className="road-card__peaks">
            {road.peaks.slice(0, 3).map((p) => (
              <li key={`${p.day}-${p.hour}`}>
                <i style={{ background: FLOW_COLORS[p.level] }} />
                {days[p.day]} {String(p.hour).padStart(2, '0')}:00–{String(p.hour + 1).padStart(2, '0')}:00
                <small> · ~{Math.round(p.ratio * road.free)} km/h</small>
              </li>
            ))}
          </ul>
          <h4>
            {t('roadToday')} ({days[road.today]})
          </h4>
          <Bars values={road.week.slice(road.today * 24, road.today * 24 + 24)} labels={(i) => (i % 3 === 0 ? `${i}h` : null)} mark={new Date().getHours()} />
          <h4>{t('roadByDay')}</h4>
          <Bars values={road.byDay} labels={(i) => days[i]} mark={road.today} />
          <div className="road-card__avg">
            <span>
              {t('roadWeek')}: <b>{road.week7 ? `${road.week7.speed} km/h · ${lvlText(level(road.week7.ratio))}` : '—'}</b>
            </span>
            <span>
              {t('roadMonth')}: <b>{road.month30 ? `${road.month30.speed} km/h · ${lvlText(level(road.month30.ratio))}` : '—'}</b>
            </span>
          </div>
          <p className="hint tiny">{road.learned ? t('roadLearned') : t('roadModel')}</p>
        </>
      )}
    </section>
  );
}
