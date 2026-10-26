import { useEffect, useRef, useState } from 'react';
import type { HeatCell } from '../components/MapView';
import { api, type FlowSegment, type Report } from './api';
import { getSocket } from './socket';

/**
 * Keeps the reports for the current viewport in sync: REST snapshot on viewport change,
 * then realtime upserts/removals pushed by the server for subscribed regions.
 * Also collects live traffic density cells.
 */
export function useLiveMap(bbox: string | null, includeCommunity = false) {
  const [reports, setReports] = useState<Map<string, Report>>(new Map());
  const [heat, setHeat] = useState<HeatCell[]>([]);
  const [flow, setFlow] = useState<FlowSegment[]>([]);
  /** usually-busy main roads at this hour (only shown where nobody is measuring live) */
  const [predicted, setPredicted] = useState<FlowSegment[]>([]);
  const byRegion = useRef(new Map<string, { cells: HeatCell[]; flow: FlowSegment[]; at: number }>());
  const lastFlowSig = useRef('');
  const lastHeatSig = useRef('');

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
    // Frames arrive per region every few seconds (empty ones clear old colours); stale regions drop after 15 s.
    const onTraffic = (msg: { region?: string; cells: HeatCell[]; flow?: FlowSegment[]; at: number }) => {
      const key = msg.region ?? (msg.cells[0] ? `${Math.floor(msg.cells[0].lat / 0.1)}:${Math.floor(msg.cells[0].lng / 0.1)}` : null);
      if (!key) return;
      byRegion.current.set(key, { cells: msg.cells, flow: msg.flow ?? [], at: Date.now() });
      const now = Date.now();
      const cells: HeatCell[] = [];
      const segs = new Map<string, FlowSegment>();
      for (const [k, v] of byRegion.current) {
        if (now - v.at > 15_000) {
          byRegion.current.delete(k);
          continue;
        }
        cells.push(...v.cells);
        for (const f of v.flow) segs.set(f.k, f);
      }
      const flowList = [...segs.values()];
      const flowSig = flowList.map((f) => `${f.k}:${f.l}:${f.v}`).sort().join('|');
      if (flowSig !== lastFlowSig.current) {
        lastFlowSig.current = flowSig;
        setFlow(flowList);
      }
      const heatSig = cells.map((c) => `${c.lat},${c.lng},${c.count}`).join('|');
      if (heatSig !== lastHeatSig.current) {
        lastHeatSig.current = heatSig;
        setHeat(cells);
      }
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
      // Coloured roads right away, without waiting for the next realtime frame.
      api
        .traffic(bbox)
        .then((res) => {
          if (cancelled) return;
          if (res.segments.length) setFlow((prev) => (prev.length ? prev : res.segments));
          setPredicted(res.predicted ?? []);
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
    const t = setInterval(() => document.visibilityState === 'visible' && sync(), 60_000);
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

  // Usual-for-this-hour colours: refreshed every 2 minutes (live colours arrive over the socket every few seconds).
  useEffect(() => {
    if (!bbox) return;
    // hidden tabs skip it (no battery or data spent on a map nobody is looking at)
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') api.traffic(bbox).then((res) => setPredicted(res.predicted ?? [])).catch(() => {});
    }, 2 * 60_000);
    return () => clearInterval(t);
  }, [bbox]);

  return { reports, setReports, heat, flow, predicted };
}
