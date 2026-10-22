import { useEffect, useRef, useState } from 'react';
import { api, type Camera } from '../lib/api';
import { useI18n, type DictKey } from '../lib/i18n';
import { FLOW_COLORS } from './MapView';
import { IconClose } from './Icons';

const FRAME_MS = 30_000;
/** AI level 0..3 -> map colour (standstill shares red) */
const levelColor = (l: number) => FLOW_COLORS[Math.min(2, l) as 0 | 1 | 2];

/**
 * Camera card: shown when a camera is tapped. Kind, limit and source; for live cameras the latest still frame
 * (a new one every 30 s, swapped in only once loaded so it never flickers) and what the AI read on it, with the
 * roads the camera leads to and their state now.
 */
export function CameraCard({ camera, onClose }: { camera: Camera; onClose: () => void }) {
  const { t } = useI18n();
  const [cam, setCam] = useState(camera);
  const [frame, setFrame] = useState<string | null>(null);
  const [frameAt, setFrameAt] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    setCam(camera);
    setFrame(null);
    setOffline(false);
    if (!camera.live) return;
    const tick = () => {
      // same 30 s bucket for every viewer -> browser and server caches are shared
      const src = `/api/cameras/${encodeURIComponent(camera.id)}/snapshot?t=${Math.floor(Date.now() / FRAME_MS)}`;
      const img = new Image();
      img.onload = () => {
        if (!alive.current) return;
        setFrame(src);
        setFrameAt(Date.now());
        setOffline(false);
      };
      img.onerror = () => alive.current && setOffline(true);
      img.src = src;
      api
        .camera(camera.id)
        .then((r) => alive.current && setCam(r.camera))
        .catch(() => {});
    };
    tick();
    const timer = window.setInterval(() => document.visibilityState === 'visible' && tick(), FRAME_MS);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
    };
  }, [camera.id, camera.live]); // eslint-disable-line react-hooks/exhaustive-deps

  const kind = cam.kind === 'speed' ? t('camSpeed') : cam.kind === 'red_light' ? t('camRedLight') : t('camTraffic');
  const st = cam.status;
  const lvl = (l: number) => (l === 3 ? t('camStandstill') : l === 2 ? t('flowRed') : l === 1 ? t('flowYellow') : t('flowGreen'));
  const ago = (ts: number) => Math.max(0, Math.round((Date.now() - ts) / 60_000));
  return (
    <section className="road-card cam-card" aria-live="polite">
      <header className="road-card__head">
        <b>{cam.name || kind}</b>
        <button className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <IconClose size={18} />
        </button>
      </header>
      <p className="cam-card__meta">
        📷 {kind}
        {cam.maxspeed ? ` · ${t('camLimit', { n: cam.maxspeed })}` : ''} · {t(`camSource_${cam.source}` as DictKey)}
      </p>
      {cam.live ? (
        <div className="cam-card__frame">
          {frame ? <img src={frame} alt={cam.name || kind} /> : <div className="cam-card__ph">{offline ? t('camOffline') : t('camLoading')}</div>}
          {frame && (
            <small>
              {offline ? `${t('camOffline')} · ` : ''}
              {t('camFrameEvery')}
              {frameAt ? ` · ${new Date(frameAt).toLocaleTimeString()}` : ''}
            </small>
          )}
        </div>
      ) : (
        <p className="hint">{t('camNoLive')}</p>
      )}
      <a className="layer-link" href="https://giaothong.hochiminhcity.gov.vn/Map.aspx" target="_blank" rel="noopener noreferrer">
        {t('camOfficial')} ↗
      </a>
      {st && (
        <>
          <h4>{t('camAiTitle')}</h4>
          <p className="road-card__now">
            <i style={{ background: levelColor(st.level) }} />
            <b>{lvl(st.level)}</b>
            <span>
              {st.vehicles !== null ? `· ~${st.vehicles} ${t('camVehicles')} ` : ''}· {t('camAgo', { n: ago(st.at) })}
            </span>
          </p>
          {st.reason && <p className="hint">{st.reason}</p>}
          {st.roads.length > 0 && (
            <>
              <h4>{t('camRoads')}</h4>
              <ul className="cam-card__roads">
                {st.roads.map((r) => (
                  <li key={r.name}>
                    <i style={{ background: FLOW_COLORS[r.level] }} />
                    <span>{r.name}</span>
                    <small>{r.m < 30 ? t('camHere') : `${r.m} m`}</small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
