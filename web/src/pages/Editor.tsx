import { useMemo, useRef, useState } from 'react';
import { IconTrash, IconUndo, ReportGlyph, TYPE_COLOR } from '../components/Icons';
import { MapView, type MapViewHandle } from '../components/MapView';
import { ReportDetail } from '../components/ReportDetail';
import { ReportForm } from '../components/ReportForm';
import { Brand, LiveBadge, NavTabs, Prefs } from '../components/TopBar';
import { Segmented, useMediaQuery } from '../components/ui';
import type { LatLng, Report } from '../lib/api';
import { useApp } from '../lib/app';
import { fmtAgo } from '../lib/format';
import { useGeolocation } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { useLiveMap } from '../lib/live';
import { BootScreen } from './LiveMap';

export default function Editor() {
  const { t, lang } = useI18n();
  const { config, provider } = useApp();
  const narrow = useMediaQuery('(max-width: 899px)');
  const mapRef = useRef<MapViewHandle>(null);
  const [bbox, setBbox] = useState<string | null>(null);
  const [tool, setTool] = useState<'point' | 'line'>('point');
  const [point, setPoint] = useState<LatLng | null>(null);
  const [line, setLine] = useState<[number, number][]>([]);
  const [focus, setFocus] = useState<Report | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [panel, setPanel] = useState<'new' | 'queue'>('new');
  const { fix } = useGeolocation(true);
  const { reports, setReports } = useLiveMap(bbox, true);
  const me = fix ? { lat: fix.lat, lng: fix.lng } : null;

  const active = useMemo(() => [...reports.values()].filter((r) => r.status === 'active'), [reports]);
  const pending = useMemo(() => [...reports.values()].filter((r) => r.status !== 'active'), [reports]);

  if (!config) return <BootScreen />;

  const location = tool === 'line' && line.length >= 2 ? { lat: line[Math.floor(line.length / 2)][0], lng: line[Math.floor(line.length / 2)][1] } : point;

  return (
    <div className="screen screen--editor">
      <MapView
        ref={mapRef}
        provider={provider}
        initial={config.defaultCenter}
        reports={active}
        pendingReports={pending}
        user={fix ? { lat: fix.lat, lng: fix.lng, heading: fix.heading, accuracy: fix.accuracy } : null}
        draft={{ point: tool === 'point' ? point : null, line: tool === 'line' ? line : [] }}
        focusReportId={focus?.id}
        onMoveEnd={(b) => setBbox(b)}
        onReportClick={(r) => setFocus(r)}
        onMapClick={(p) => {
          if (panel !== 'new') return;
          if (tool === 'point') setPoint(p);
          else setLine((l) => [...l, [p.lat, p.lng]]);
        }}
      />
      <header className="topbar">
        <Brand />
        {!narrow && <NavTabs />}
        <div className="topbar__right">
          <LiveBadge />
          <Prefs />
        </div>
      </header>

      <aside className="panel is-open panel--editor">
        <p className="lead">{t('editorIntro')}</p>
        <Segmented
          value={panel}
          onChange={setPanel}
          options={[
            { value: 'new', label: t('report') },
            { value: 'queue', label: `${t('communityQueue')} (${pending.length})` },
          ]}
        />
        {panel === 'new' ? (
          <>
            <div className="tools">
              <Segmented
                size="sm"
                value={tool}
                onChange={(v) => setTool(v)}
                options={[
                  { value: 'point', label: lang === 'vi' ? 'Điểm' : 'Point' },
                  { value: 'line', label: lang === 'vi' ? 'Đoạn đường' : 'Road stretch' },
                ]}
              />
              {tool === 'line' && (
                <div className="tools__actions">
                  <button className="icon-btn" disabled={!line.length} onClick={() => setLine((l) => l.slice(0, -1))} title={t('undo')} aria-label={t('undo')}>
                    <IconUndo size={18} />
                  </button>
                  <button className="icon-btn" disabled={!line.length} onClick={() => setLine([])} title={t('clearLine')} aria-label={t('clearLine')}>
                    <IconTrash size={18} />
                  </button>
                </div>
              )}
            </div>
            <p className="hint">{tool === 'point' ? t('pickOnMap') : t('drawOnMap')}</p>
            <ReportForm
              key={formKey}
              config={config}
              location={location}
              line={tool === 'line' ? line : []}
              reporterPos={me}
              pickHint
              onDone={(r) => {
                if (r) {
                  setPoint(null);
                  setLine([]);
                  setFormKey((k) => k + 1);
                } else {
                  setPoint(null);
                  setLine([]);
                }
              }}
            />
          </>
        ) : (
          <ul className="alert-list">
            {pending.length === 0 && <p className="empty">{t('noAlerts')}</p>}
            {pending.map((r) => (
              <li key={r.id}>
                <button
                  className="alert-row"
                  style={{ ['--c' as string]: TYPE_COLOR[r.type] }}
                  onClick={() => {
                    setFocus(r);
                    mapRef.current?.flyTo(r, 17);
                  }}
                >
                  <span className="alert-row__icon">
                    <ReportGlyph type={r.type} size={18} />
                  </span>
                  <span className="alert-row__text">
                    <b>{r.title}</b>
                    <small>
                      {t(`status_${r.status}` as 'status_active')} · {fmtAgo(r.createdAt, lang)} · ▲{r.upvotes} ▼{r.downvotes}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {focus && (
        <div className="float-card">
          <ReportDetail
            report={reports.get(focus.id) ?? focus}
            config={config}
            myPos={me}
            onClose={() => setFocus(null)}
            onUpdated={(r) => {
              setReports((prev) => new Map(prev).set(r.id, r));
              setFocus(r);
            }}
          />
        </div>
      )}
      {narrow && (
        <div className="bottom-tabs">
          <NavTabs />
        </div>
      )}
    </div>
  );
}
