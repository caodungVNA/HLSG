import { useEffect, useRef, useState } from 'react';
import type { HeatCell } from '../components/MapView';
import { api, type Report } from './api';
import { getSocket } from './socket';

/**
 * Keeps the reports for the current viewport in sync: REST snapshot on viewport change,
 * then realtime upserts/removals pushed by the server for subscribed regions.
 * Also collects live traffic density cells.
 */
export function useLiveMap(bbox: string | null, includeCommunity = false) {
  const [reports, setReports] = useState<Map<string, Report>>(new Map());
  const [heat, setHeat] = useState<HeatCell[]>([]);
  const heatByRegion = useRef(new Map<string, { cells: HeatCell[]; at: number }>());

  useEffect(() => {
    const s = getSocket();
    const upsert = (r: Report) =>
      setReports((prev) => {
        const next = new Map(prev);
        if (r.status === 'active' || (includeCommunity && (r.status === 'needs_review' || r.status === 'pending'))) next.set(r.id, r);
        else next.delete(r.id);
        return next;
      });
    const remove = (r: Report) =>
      setReports((prev) => {
        if (!prev.has(r.id)) return prev;
        const next = new Map(prev);
        next.delete(r.id);
        return next;
      });
    const onTraffic = (msg: { cells: HeatCell[]; at: number }) => {
      if (!msg.cells.length) return;
      const key = `${Math.floor(msg.cells[0].lat / 0.1)}:${Math.floor(msg.cells[0].lng / 0.1)}`;
      heatByRegion.current.set(key, msg);
      const now = Date.now();
      const all: HeatCell[] = [];
      for (const [k, v] of heatByRegion.current) {
        if (now - v.at > 15_000) heatByRegion.current.delete(k);
        else all.push(...v.cells);
      }
      setHeat(all);
    };
    s.on('report:upsert', upsert);
    s.on('report:remove', remove);
    s.on('traffic', onTraffic);
    const resubscribe = () => bbox && s.emit('viewport', bbox);
    s.on('connect', resubscribe);
    return () => {
      s.off('report:upsert', upsert);
      s.off('report:remove', remove);
      s.off('traffic', onTraffic);
      s.off('connect', resubscribe);
    };
  }, [bbox, includeCommunity]);

  useEffect(() => {
    if (!bbox) return;
    const s = getSocket();
    s.emit('viewport', bbox);
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .reports(bbox, includeCommunity ? 'community' : 'active')
        .then((res) => {
          if (cancelled) return;
          setReports((prev) => {
            const next = new Map<string, Report>();
            // Keep realtime items outside the bbox for a smoother pan; replace those inside.
            for (const [id, r] of prev) next.set(id, r);
            for (const r of res.reports) next.set(r.id, r);
            if (next.size > 1500) return new Map(res.reports.map((r) => [r.id, r]));
            return next;
          });
        })
        .catch(() => {});
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [bbox, includeCommunity]);

  // Safety net against missed realtime events (sleeping tab, flaky network): full resync every 60 s
  // and immediately when the tab becomes visible again.
  useEffect(() => {
    if (!bbox) return;
    const sync = () =>
      api
        .reports(bbox, includeCommunity ? 'community' : 'active')
        .then((res) => setReports(new Map(res.reports.map((r) => [r.id, r]))))
        .catch(() => {});
    const t = setInterval(sync, 60_000);
    const onVis = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [bbox, includeCommunity]);

  // Drop expired items locally even if a removal event was missed while offline.
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setReports((prev) => {
        let changed = false;
        const next = new Map(prev);
        for (const [id, r] of prev)
          if (r.expiresAt && r.expiresAt < now) {
            next.delete(id);
            changed = true;
          }
        return changed ? next : prev;
      });
    }, 30_000);
    return () => clearInterval(t);
  }, []);

  return { reports, setReports, heat };
}
