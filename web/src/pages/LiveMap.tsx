import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FeedbackForm } from '../components/FeedbackForm';
import { GeoHelp } from '../components/GeoHelp';
import {
  IconChat,
  IconLayers,
  IconLocate,
  IconLanguage,
  IconMenu,
  IconMoon,
  IconPen,
  IconSliders,
  IconSun,
  IconPlus,
  IconAndroid,
  IconMetroProgress,
  IconUser,
  IconRoute,
  IconSwap,
  IconVolume,
  ManeuverIcon,
  ReportGlyph,
  TYPE_COLOR,
} from '../components/Icons';
import { FLOW_COLORS, MapView, type MapViewHandle } from '../components/MapView';
import { ReportDetail } from '../components/ReportDetail';
import { ReportForm } from '../components/ReportForm';
import { SearchBox } from '../components/SearchBox';
import { SheetGrip } from '../components/SheetGrip';
import { PlaceSuggestForm } from '../components/PlaceSuggestForm';
import { MetroProgress } from '../components/MetroProgress';
import { QuickPlaces } from '../components/QuickPlaces';
import { PLAY_URL } from '../lib/links';
// the report button's sparkle (React Bits) loads after start-up; the plain button shows until then
const ReportButtonFx = lazy(() => import('../components/ReportButtonFx'));
// the gooey travel-mode tabs load only when directions open (kept out of the start-up bundle)
const GooeyNav = lazy(() => import('../components/reactbits/GooeyNav'));
import { useRiseIn, useSmoothScroll, useStaggerIn } from '../lib/motion';
import { Brand, SiteFooter } from '../components/TopBar';
import { LanguageSheet, LANGUAGES, SettingsSheet } from '../components/Settings';
import { Segmented, Sheet, Spinner, useMediaQuery, useToast } from '../components/ui';
import { Link } from 'react-router-dom';
import { preloadGsi } from '../lib/gsi';
import { api, ApiError, reportText, type CityCamera, type ContributorProfile, type LatLng, type PlanResult, type PlannedRoute, type Profile, type Report, type TrafficOverlay, type Camera, type TransitLine, type TransitStop, type SpeedSign } from '../lib/api';
import { useApp } from '../lib/app';
import { fmtAgo, fmtClock, fmtDistance, fmtDuration, haversine } from '../lib/format';
import { getOnce, useGeolocation, useGeoPermission, type GeoProblem } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { useLiveMap } from '../lib/live';
import { speak, useNavigation } from '../lib/navigation';
import { announceOverlay, useExclusiveOverlay } from '../lib/overlay';
import { getSocket } from '../lib/socket';

type Mode = 'explore' | 'directions' | 'navigate';
type Endpoint = { text: string; pos: LatLng | null; isMe?: boolean };

/** Stable empty list (a new [] on every render would redraw the overlay tiles). */
const NO_OVERLAYS: TrafficOverlay[] = [];
// the same empty arrays every render: a new [] each time redrew the route and camera layers on every GPS fix
const NO_ROUTES: PlannedRoute[] = [];
const NO_CAMERAS: Camera[] = [];

export default function LiveMap() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { config, provider } = useApp();
  const narrow = useMediaQuery('(max-width: 899px)');
  const mapRef = useRef<MapViewHandle>(null);

  const [bbox, setBbox] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const [mode, setMode] = useState<Mode>('explore');
  const [sheetOpen, setSheetOpen] = useState(false);
  // direction A: handling the map tucks the panel away (desktop: only the search row stays; phones: the sheet drops to
  // the search row); touching the panel or "Hiện bảng" brings it back
  const [mapActive, setMapActive] = useState(false);
  const [follow, setFollow] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);
  // Full-width slots under the search rows where suggestions appear (instead of narrow popups over the panel).
  const [searchHost, setSearchHost] = useState<HTMLDivElement | null>(null);
  // Live traffic layers (TomTom / Google) are ON by default; we remember only the ones a user switched off.
  const [overlaysOff, setOverlaysOff] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('trt.overlaysOff') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const overlayIds = (config?.trafficLayers ?? []).map((o) => o.id).filter((id) => !overlaysOff.includes(id));
  const toggleOverlay = (id: string, on: boolean) =>
    setOverlaysOff((prev) => {
      const next = on ? prev.filter((x) => x !== id) : [...new Set([...prev, id])];
      try {
        localStorage.setItem('trt.overlaysOff', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  const [voice, setVoice] = useState(true);
  // Public transport layers: metro on by default, buses off (168 routes would hide the traffic colours).
  const readFlag = (k: string, dflt: boolean) => {
    try {
      const v = localStorage.getItem(k);
      return v === null ? dflt : v === '1';
    } catch {
      return dflt;
    }
  };
  /**
   * Light start (idea: Phú): the first seconds only bring up the base map and the alerts. Traffic colours, metro lines,
   * speed signs and third-party traffic tiles join once the map is drawn and the browser is idle (or at the first
   * touch), so opening the app never stutters.
   */
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (warm) return;
    const go = () => setWarm(true);
    // Safari has no requestIdleCallback: a plain timer there
    const idle = 'requestIdleCallback' in window;
    const t = idle ? window.requestIdleCallback(go, { timeout: 2500 }) : window.setTimeout(go, 1500);
    window.addEventListener('pointerdown', go, { once: true });
    return () => {
      if (idle) window.cancelIdleCallback(t);
      else window.clearTimeout(t);
      window.removeEventListener('pointerdown', go);
    };
  }, [warm]);
  // metro on by default (3 lines, 14 stations, loaded after the map): the stretches being built are part of the picture
  const [showMetro, setShowMetro] = useState(() => readFlag('trt.metro', true));
  const [showBus, setShowBus] = useState(() => readFlag('trt.bus', false));
  const setFlag = (k: string, set: (v: boolean) => void) => (on: boolean) => {
    set(on);
    try {
      localStorage.setItem(k, on ? '1' : '0');
    } catch {
      /* ignore */
    }
  };
  const [transitData, setTransitData] = useState<{ metro?: { lines: TransitLine[]; stops: TransitStop[] }; bus?: { lines: TransitLine[]; stops: TransitStop[] } }>({});
  useEffect(() => {
    // each mode loaded once, when first switched on (and not before the light start is over)
    if (!warm) return;
    if (showMetro && !transitData.metro) api.transit(['metro', 'rail']).then((r) => setTransitData((d) => ({ ...d, metro: r }))).catch(() => {});
    if (showBus && !transitData.bus) api.transit(['bus']).then((r) => setTransitData((d) => ({ ...d, bus: r }))).catch(() => {});
  }, [warm, showMetro, showBus, transitData.metro, transitData.bus]);
  const [showSigns, setShowSigns] = useState(() => readFlag('trt.signs', false));
  // Street zoom only: bus stops (when buses are on) and speed-limit signs of the area in view.
  const [busStops, setBusStops] = useState<TransitStop[]>([]);
  const [signs, setSigns] = useState<SpeedSign[]>([]);
  const street = zoom >= 15 && mode !== 'navigate';
  useEffect(() => {
    if (!bbox || !street || !showBus) return setBusStops([]);
    const tm = setTimeout(() => api.transitStops(bbox).then((r) => setBusStops(r.stops)).catch(() => {}), 350);
    return () => clearTimeout(tm);
  }, [bbox, street, showBus]);
  useEffect(() => {
    if (!bbox || !street || !showSigns || !warm) return setSigns([]);
    const tm = setTimeout(() => api.speedSigns(bbox).then((r) => setSigns(r.signs)).catch(() => {}), 350);
    return () => clearTimeout(tm);
  }, [bbox, street, showSigns, warm]);
  // The city's traffic cameras: the list loads once, as soon as the layer is on; moderators can turn the layer off for everyone
  // (config.cityCameras). Icons once a district fills the view; not while navigating.
  const [showCityCams, setShowCityCams] = useState(() => readFlag('trt.citycams', true));
  const [cityCams, setCityCams] = useState<{ viewer: string; cameras: CityCamera[] } | null>(null);
  const cityCamsAllowed = config?.cityCameras === true;
  useEffect(() => {
    if (!showCityCams || !cityCamsAllowed || cityCams) return;
    api.cityCameras().then(setCityCams).catch(() => {});
  }, [showCityCams, cityCamsAllowed, cityCams]);
  const mapLabels = useMemo(
    () => ({
      cityCamWait: t('cityCamWait'),
      cityCamOpen: t('cityCamOpen'),
      cityCamNote: t('cityCamNote'),
      line: t('transitLineHint'),
      stop: t('transitStop'),
      station: t('transitStationTitle'),
      limit: t('signLimit'),
      source: t('signSource'),
      from: '',
      to: '',
      operating: t('metro_operating'),
      construction: t('metro_construction'),
      preparing: t('metro_preparing'),
      planned: t('metro_planned'),
    }),
    [t],
  );
  const transit = useMemo(() => {
    const parts = [showBus && transitData.bus, showMetro && transitData.metro].filter((x): x is { lines: TransitLine[]; stops: TransitStop[] } => !!x);
    return parts.length ? { lines: parts.flatMap((p) => p.lines), stops: parts.flatMap((p) => p.stops) } : null;
  }, [showMetro, showBus, transitData]);

  const [query, setQuery] = useState('');
  const [from, setFrom] = useState<Endpoint>({
    text: '',
    pos: null,
    isMe: true,
  });
  const [to, setTo] = useState<Endpoint>({ text: '', pos: null });
  const [profile, setProfile] = useState<Profile>('motorbike');
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [selected, setSelected] = useState(0);
  const [routing, setRouting] = useState(false);

  const [focus, setFocus] = useState<Report | null>(null);
  const [reportAt, setReportAt] = useState<LatLng | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [placeAt, setPlaceAt] = useState<LatLng | null>(null);
  const [showMetroInfo, setShowMetroInfo] = useState(false);
  // a line picked in the metro progress panel: the metro layer comes on, the sheet closes and the map flies to the line
  const showMetroLine = async (projectId: string, colour: string) => {
    try {
      const metro = transitData.metro ?? (await api.transit(['metro', 'rail']));
      if (!transitData.metro) setTransitData((d) => ({ ...d, metro }));
      const segs = metro.lines.filter((l) => l.project === projectId).flatMap((l) => l.segs);
      if (!segs.length) return toast(t('metroNoLine'), 'info');
      if (!showMetro) setFlag('trt.metro', setShowMetro)(true);
      setShowMetroInfo(false);
      // phones: the bottom panel steps aside so the line is in view (wide screens frame it beside the panel)
      if (window.innerWidth < 900) setPanelHidden(true);
      mapRef.current?.showLines(segs, colour);
    } catch {
      toast(t('errorGeneric'), 'error');
    }
  };
  const panelRef = useRef<HTMLElement>(null);
  const alertListRef = useRef<HTMLUListElement>(null);
  const focusCardRef = useRef<HTMLDivElement>(null);
  const [ctxMenu, setCtxMenu] = useState<{
    p: LatLng;
    x: number;
    y: number;
  } | null>(null);

  const geoPerm = useGeoPermission();
  const [geoKey, setGeoKey] = useState(0);
  const [geoHelp, setGeoHelp] = useState<GeoProblem | null>(null);
  const [onceFix, setOnceFix] = useState<LatLng | null>(null);
  // Permission granted later (prompt answered, browser settings changed): start watching again.
  useEffect(() => {
    if (geoPerm === 'granted') setGeoKey((k) => k + 1);
  }, [geoPerm]);
  const { fix, problem: geoError } = useGeolocation(true, true, geoKey);
  const { reports, setReports } = useLiveMap(bbox);
  const overlays = useMemo<TrafficOverlay[]>(
    () => (config?.trafficLayers ?? []).filter((o) => !overlaysOff.includes(o.id)),
    [config?.trafficLayers, overlaysOff],
  );
  const reportList = useMemo(() => [...reports.values()], [reports]);
  const me = fix ? { lat: fix.lat, lng: fix.lng } : onceFix;

  const activeRoute = plan?.routes[selected] ?? null;

  // Shareable deep links: /?to=lat,lng[&from=lat,lng][&profile=car]
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const parse = (v: string | null) => {
      const p = v?.split(',').map(Number);
      return p && p.length === 2 && p.every(Number.isFinite) ? { lat: p[0], lng: p[1] } : null;
    };
    const dest = parse(q.get('to'));
    const orig = parse(q.get('from'));
    const prof = q.get('profile');
    if (prof === 'car' || prof === 'motorbike' || prof === 'bicycle' || prof === 'foot') setProfile(prof);
    if (dest) {
      setMode('directions');
      setTo({
        pos: dest,
        text: `${dest.lat.toFixed(5)}, ${dest.lng.toFixed(5)}`,
      });
      if (orig)
        setFrom({
          pos: orig,
          text: `${orig.lat.toFixed(5)}, ${orig.lng.toFixed(5)}`,
          isMe: false,
        });
      api
        .reverse(dest)
        .then((r) => r.result && setTo((cur) => (cur.pos === dest ? { ...cur, text: r.result!.name } : cur)))
        .catch(() => {});
      if (orig)
        api
          .reverse(orig)
          .then((r) => r.result && setFrom((cur) => (cur.pos === orig ? { ...cur, text: r.result!.name } : cur)))
          .catch(() => {});
    }
  }, []);

  // ---------- routing ----------
  const routeAbort = useRef<AbortController | null>(null);
  const computeRoute = useCallback(
    async (origin: LatLng, dest: LatLng, prof: Profile, opts: { fit?: boolean; silent?: boolean; keepSelection?: boolean; alternatives?: number } = {}) => {
      routeAbort.current?.abort();
      const ctrl = new AbortController();
      routeAbort.current = ctrl;
      setRouting(true);
      try {
        const res = await api.route(origin, dest, prof, ctrl.signal, opts.alternatives);
        setPlan(res);
        if (!opts.keepSelection) setSelected(res.recommendedIndex);
        else setSelected((cur) => (cur < res.routes.length ? cur : res.recommendedIndex));
        if (opts.fit !== false && res.routes[res.recommendedIndex]) mapRef.current?.fitRoute(res.routes[res.recommendedIndex]);
        return res;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return null;
        if (!opts.silent) toast(e instanceof ApiError ? e.message : t('routeFailed'), 'error');
        return null;
      } finally {
        if (routeAbort.current === ctrl) setRouting(false);
      }
    },
    [t, toast],
  );

  const fromPos = from.isMe ? me : from.pos;
  useEffect(() => {
    if (mode !== 'directions' || !fromPos || !to.pos) return;
    void computeRoute(fromPos, to.pos, profile);
    // Recompute when endpoints/profile change; GPS jitter alone must not trigger new requests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, to.pos, profile, from.isMe ? !!me : from.pos]);

  // Route options keep their traffic colours and times up to date while they are on screen.
  const fromRef = useRef(fromPos);
  fromRef.current = fromPos;
  useEffect(() => {
    if (mode !== 'directions' || !to.pos) return;
    const dest = to.pos;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible' || !fromRef.current) return;
      void computeRoute(fromRef.current, dest, profile, { fit: false, silent: true, keepSelection: true });
    }, 120_000);
    return () => clearInterval(id);
  }, [mode, to.pos, profile, computeRoute]);


  // ---------- navigation ----------
  // One reroute at a time, and it is left to finish: asking again every 8 s aborted the request still in flight, so on a slow
  // answer the new route never arrived. Triggers during the wait are ignored; a failed one may be tried again after 4 s.
  const lastReroute = useRef(0);
  const rerouting = useRef(false);
  const reroute = useCallback(
    async (reason: 'off' | 'hazard') => {
      if (!me || !to.pos || rerouting.current || Date.now() - lastReroute.current < 4000) return;
      rerouting.current = true;
      lastReroute.current = Date.now();
      toast(reason === 'off' ? t('offRoute') : t('rerouteHazard'), 'warn');
      try {
        const res = await computeRoute(me, to.pos, profile, { fit: false, silent: true, alternatives: 1 });
        const r = res?.routes[res.recommendedIndex];
        if (r) getSocket().emit('nav:start', r.id);
        else if (res === null) toast(t('routeFailed'), 'error');
      } finally {
        rerouting.current = false;
        lastReroute.current = Date.now();
      }
    },
    [me, to.pos, profile, computeRoute, toast, t],
  );

  const nav = useNavigation(mode === 'navigate' ? activeRoute : null, fix, {
    lang,
    voice,
    onOffRoute: () => void reroute('off'),
  });

  // The result of the automatic check of my own report, as soon as it is known (a few seconds after sending).
  useEffect(() => {
    const s = getSocket();
    const onReviewed = (r: Report & { reasons?: string[]; reasons_en?: string[] }) => {
      const title = reportText(r, lang).title;
      if (r.status === 'active') {
        toast(t('reviewedActive').replace('{title}', title), 'ok');
        setReports((prev) => new Map(prev).set(r.id, r));
      } else if (r.status === 'rejected') {
        const why = (lang === 'en' && r.reasons_en?.length ? r.reasons_en : r.reasons)?.[0] ?? '';
        toast(t('reviewedRejected').replace('{title}', title).replace('{why}', why), 'warn');
      } else toast(t('reviewedWaiting').replace('{title}', title), 'ok');
    };
    s.on('report:reviewed', onReviewed);
    return () => {
      s.off('report:reviewed', onReviewed);
    };
  }, [lang, t, toast, setReports]);

  useEffect(() => {
    const s = getSocket();
    const onSuggest = () => mode === 'navigate' && void reroute('hazard');
    s.on('reroute:suggested', onSuggest);
    return () => {
      s.off('reroute:suggested', onSuggest);
    };
  }, [mode, reroute]);

  useEffect(() => {
    if (nav?.arrived && mode === 'navigate') {
      toast(t('arrived'), 'ok');
      stopNav();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav?.arrived]);

  // Keep the screen on while navigating.
  useEffect(() => {
    if (mode !== 'navigate' || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    (
      navigator as unknown as {
        wakeLock: { request: (t: string) => Promise<typeof lock> };
      }
    ).wakeLock
      .request('screen')
      .then((l) => (lock = l))
      .catch(() => {});
    return () => void lock?.release();
  }, [mode]);

  const camLabel = (k: Camera['kind']) => (k === 'speed' ? t('camSpeed') : k === 'red_light' ? t('camRedLight') : t('camTraffic'));
  const travelled = activeRoute && nav ? Math.max(0, activeRoute.distance - nav.remainingDistance) : 0;
  const nextCam = mode === 'navigate' ? activeRoute?.cameras?.find((c) => c.at > travelled - 10) : undefined;
  const camAhead = nextCam && nextCam.at - travelled <= 400 ? { ...nextCam, dist: Math.max(0, nextCam.at - travelled) } : null;
  const warnedCams = useRef(new Set<string>());
  useEffect(() => {
    if (!camAhead || warnedCams.current.has(camAhead.id) || camAhead.dist > 320) return;
    warnedCams.current.add(camAhead.id);
    if (voice) speak(`${camLabel(camAhead.kind)}${camAhead.maxspeed ? `, ${t('camLimit').replace('{n}', String(camAhead.maxspeed))}` : ''}`, lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camAhead?.id, camAhead && camAhead.dist <= 320]);

  const startNav = () => {
    if (!activeRoute) return;
    if (!me) {
      setGeoHelp(geoError ?? 'unavailable');
      return;
    }
    getSocket().emit('nav:start', activeRoute.id);
    setMode('navigate');
    setFollow(true);
    setSheetOpen(false);
  };

  function stopNav() {
    getSocket().emit('nav:stop');
    setMode('directions');
    setFollow(false);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  // ---------- actions ----------
  // Asked from a tap, so the browser can show its permission prompt; the live watch restarts after it.
  const locate = async () => {
    try {
      const p = me ?? (await getOnce());
      if (!fix) {
        setOnceFix({ lat: p.lat, lng: p.lng });
        setGeoKey((k) => k + 1);
      }
      mapRef.current?.flyTo({ lat: p.lat, lng: p.lng }, 16);
      setFollow(mode === 'navigate');
    } catch (e) {
      setGeoHelp((e as { problem?: GeoProblem }).problem ?? 'unavailable');
    }
  };

  // Phones: the bottom sheet and the map-layers card never show at the same time.
  useEffect(() => {
    if (sheetOpen && narrow) announceOverlay('sheet');
  }, [sheetOpen, narrow]);
  useEffect(() => {
    const onOther = (e: Event) => (e as CustomEvent<string>).detail === 'layers' && setSheetOpen(false);
    window.addEventListener('trt:overlay', onOther);
    return () => window.removeEventListener('trt:overlay', onOther);
  }, []);
  const layersRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('layers', layersOpen, () => setLayersOpen(false), [layersRef]);
  // Searching near the map view when there is no GPS fix (rounded so panning does not re-query every frame).
  const center = bbox ? mapRef.current?.getCenter() : null;
  const searchNear = me ?? (center ? { lat: +center.lat.toFixed(2), lng: +center.lng.toFixed(2) } : null);

  const openDirections = (dest?: { pos: LatLng; text: string }, origin?: { pos: LatLng; text: string }) => {
    setMode('directions');
    setSheetOpen(true);
    if (dest) setTo({ pos: dest.pos, text: dest.text });
    if (origin) setFrom({ pos: origin.pos, text: origin.text, isMe: false });
  };

  const labelFor = async (p: LatLng) => {
    try {
      return (await api.reverse(p)).result?.name ?? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
    } catch {
      return `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
    }
  };

  const nearby = useMemo(() => {
    const c = me ?? (bbox ? mapRef.current?.getCenter() : null);
    if (!c) return reportList.slice(0, 30);
    return [...reportList].sort((a, b) => haversine(c, a) - haversine(c, b)).slice(0, 30);
  }, [reportList, me, bbox]);

  // motion: smooth wheel scrolling in the desktop panel, alerts sliding in, the report card rising into place
  useSmoothScroll(panelRef, !narrow && mode !== 'navigate');
  useStaggerIn(alertListRef, [nearby]);
  useRiseIn(focusCardRef, focus?.id ?? null);

  if (!config) return <BootScreen />;

  const step = activeRoute && nav ? activeRoute.steps[Math.min(nav.stepIndex + 1, activeRoute.steps.length - 1)] : null;
  const stepAfter = activeRoute && nav ? activeRoute.steps[nav.stepIndex + 2] : null;
  const userMarker = fix
    ? {
        lat: nav?.snapped?.lat ?? fix.lat,
        lng: nav?.snapped?.lng ?? fix.lng,
        heading: fix.heading,
        accuracy: fix.accuracy,
      }
    : null;

  const reportButton = (
    <button
      className="fab fab--report"
      onClick={() => {
        setReportAt(me ?? mapRef.current?.getCenter() ?? null);
        setShowReport(true);
      }}
      aria-label={t('report')}
    >
      <IconPlus size={26} />
      <span>{narrow ? t('report') : t('reportOnRoad')}</span>
    </button>
  );

  return (
    <div className={`screen mode-${mode} ${sheetOpen ? 'sheet-open' : ''} ${panelHidden && !narrow ? 'panel-hidden' : ''} ${layersOpen ? 'layers-open' : ''} ${mapActive && narrow && !sheetOpen ? 'map-active' : ''}`}>
      <MapView
        ref={mapRef}
        provider={provider}
        initial={config.defaultCenter}
        reports={reportList}
        cameras={mode === 'navigate' ? (activeRoute?.cameras ?? NO_CAMERAS) : NO_CAMERAS}
        overlays={warm ? overlays : NO_OVERLAYS}
        routes={mode === 'explore' ? NO_ROUTES : (plan?.routes ?? NO_ROUTES)}
        selectedRoute={selected}
        navigating={mode === 'navigate'}
        user={userMarker}
        follow={follow}
        from={mode === 'directions' ? fromPos : null}
        to={mode !== 'explore' ? to.pos : null}
        focusReportId={focus?.id}
        onMoveEnd={(b, z) => {
          setBbox(b);
          setZoom(z);
        }}
        onUserPan={() => setFollow(false)}
        onUserGesture={() => {
          if (mode === 'navigate') return;
          if (narrow) {
            setSheetOpen(false);
            setMapActive(true);
          } else if (mode === 'explore') setPanelHidden(true);
        }}
        onReportClick={(r) => setFocus(r)}
        transit={mode === 'navigate' ? null : transit}
        busStops={busStops}
        speedSigns={signs}
        cityCameras={showCityCams && cityCamsAllowed && mode !== 'navigate' && zoom >= 12 ? cityCams : null}
        labels={mapLabels}
        onRouteClick={(i) => setSelected(i)}
        onMapClick={() => {
          if (narrow && mode !== 'navigate') {
            setSheetOpen(false);
            setMapActive(true);
          }
          setCtxMenu(null);
          setLayersOpen(false);
        }}
        onContextMenu={(p, s) => setCtxMenu({ p, x: s.x, y: s.y })}
      />

      {mode !== 'navigate' && (
        <aside ref={panelRef} className={`panel ${sheetOpen ? 'is-open' : ''}`} onPointerDown={() => setMapActive(false)}>
          {narrow && <SheetGrip open={sheetOpen} onChange={setSheetOpen} label={t(sheetOpen ? 'hidePanel' : 'showPanel')} />}
          {mode === 'explore' ? (
            <>
              <div className="panel__search">
                <Brand compact />
                <SearchBox
                  value={query}
                  near={searchNear ?? undefined}
                  placeholder={t('searchPlaceholder')}
                  listHost={searchHost}
                  onFocus={() => narrow && setSheetOpen(true)}
                  onChange={(v) => {
                    setQuery(v);
                    // phones: the sheet grows so suggestions are never cut off
                    if (narrow) setSheetOpen(true);
                  }}
                  onPick={(p) => {
                    setQuery(p.name);
                    mapRef.current?.flyTo(p, 16);
                    openDirections({ pos: p, text: p.name });
                  }}
                />
                <button className="btn btn--primary btn--icon" onClick={() => openDirections()} aria-label={t('directions')} title={t('directions')}>
                  <IconRoute size={20} />
                </button>
                <ProfileButton />
                <AppMenu onFeedback={() => setShowFeedback(true)} onAddPlace={() => setPlaceAt(mapRef.current?.getCenter() ?? me ?? config.defaultCenter)} />
              </div>
              <div className="panel__results" ref={setSearchHost} />
              {!query && (
                <QuickPlaces
                  here={() => mapRef.current?.getCenter() ?? me ?? config.defaultCenter}
                  me={me}
                  onGo={(d) => openDirections(d)}
                  onReport={() => {
                    setReportAt(me ?? mapRef.current?.getCenter() ?? null);
                    setShowReport(true);
                  }}
                  onSaved={(m) => toast(m, 'info')}
                />
              )}
              {!narrow && (
                <button className="panel__collapse" onClick={() => setPanelHidden((h) => !h)} aria-expanded={!panelHidden}>
                  {panelHidden ? t('showPanel') : t('hidePanel')}
                </button>
              )}
              <section className="panel__section" onClick={() => narrow && !sheetOpen && setSheetOpen(true)}>
                <h3 className="section-title">
                  {t('nearbyAlerts')} <span className="count">{reportList.length}</span>
                </h3>
                {nearby.length === 0 ? (
                  <p className="empty">{t('noAlerts')}</p>
                ) : (
                  <ul className="alert-list" ref={alertListRef}>
                    {nearby.map((r) => (
                      <li key={r.id}>
                        <button
                          className="alert-row"
                          style={{ ['--c' as string]: TYPE_COLOR[r.type] }}
                          onClick={() => {
                            setFocus(r);
                            mapRef.current?.flyTo(r, 16);
                          }}
                        >
                          <span className="alert-row__icon">
                            <ReportGlyph type={r.type} size={18} />
                          </span>
                          <span className="alert-row__text">
                            <b>{reportText(r, lang).title}</b>
                            <small>
                              {lang === 'vi' ? config.reportTypes[r.type].label : config.reportTypes[r.type].labelEn} · {fmtAgo(r.createdAt, lang)}
                              {me ? ` · ${fmtDistance(haversine(me, r), lang)}` : ''}
                            </small>
                          </span>
                          {r.severity === 'high' && <span className="sev-dot" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : (
            <DirectionsPanel
              from={from}
              to={to}
              me={me}
              profile={profile}
              plan={plan}
              selected={selected}
              routing={routing}
              hazards={plan?.hazards ?? []}
              onFrom={setFrom}
              onTo={setTo}
              onProfile={setProfile}
              onSelect={(i) => {
                setSelected(i);
                if (plan?.routes[i]) mapRef.current?.fitRoute(plan.routes[i]);
              }}
              onSwap={() => {
                const f = {
                  ...from,
                  pos: from.isMe ? me : from.pos,
                  text: from.isMe ? t('myLocation') : from.text,
                };
                setFrom({ ...to, isMe: false });
                setTo({ text: f.text, pos: f.pos });
              }}
              onClose={() => {
                setMode('explore');
                setPlan(null);
              }}
              onStart={startNav}
            />
          )}
        </aside>
      )}

      {mode === 'navigate' && activeRoute && (
        <>
          {camAhead && (
            <div className={`cam-ahead cam-ahead--${camAhead.kind}`} role="alert">
              📷 {t('camAhead').replace('{kind}', camLabel(camAhead.kind)).replace('{d}', fmtDistance(camAhead.dist, lang))}
              {camAhead.maxspeed ? ` · ${t('camLimit').replace('{n}', String(camAhead.maxspeed))}` : ''}
            </div>
          )}
          <div className="nav-hud" role="status" aria-live="polite">
            <div className="nav-hud__icon">
              <ManeuverIcon maneuver={step?.maneuver ?? 'straight'} size={44} />
            </div>
            <div className="nav-hud__text">
              <span className="nav-hud__dist">{nav ? fmtDistance(nav.distToManeuver, lang) : '—'}</span>
              <span className="nav-hud__instr">{step?.instruction ?? activeRoute.steps[0]?.instruction}</span>
            </div>
            {stepAfter && (
              <div className="nav-hud__then">
                <span>{t('thenStep')}</span>
                <ManeuverIcon maneuver={stepAfter.maneuver} size={20} />
              </div>
            )}
          </div>
          <div className="nav-bar">
            <div className="nav-bar__eta">
              <b>{fmtDuration(nav?.remainingDuration ?? activeRoute.duration, lang)}</b>
              <span>
                {fmtDistance(nav?.remainingDistance ?? activeRoute.distance, lang)} · {t('arriveAt')}{' '}
                {fmtClock(Date.now() + (nav?.remainingDuration ?? activeRoute.duration) * 1000, lang)}
              </span>
            </div>
            <button className="icon-btn icon-btn--lg" onClick={() => setVoice((v) => !v)} aria-label={voice ? t('voiceOff') : t('voiceOn')}>
              <IconVolume off={!voice} />
            </button>
            <button className="btn btn--danger" onClick={stopNav}>
              {t('stopNav')}
            </button>
          </div>
        </>
      )}

      <div className="fabs">
        {mode === 'explore' && (
          <button className="fab fab--metro" onClick={() => setShowMetroInfo(true)} aria-label={t('metroProgress')} title={t('metroProgress')}>
            <IconMetroProgress />
          </button>
        )}
        <div className="fab-stack" ref={layersRef}>
          <button className="fab" onClick={() => setLayersOpen((o) => !o)} aria-label={t('layers')} title={t('layers')} aria-expanded={layersOpen}>
            <IconLayers />
          </button>
          {layersOpen && (
            <LayersPopover
              overlayIds={overlayIds}
              onOverlay={toggleOverlay}
              showMetro={showMetro}
              onShowMetro={setFlag('trt.metro', setShowMetro)}
              showBus={showBus}
              onShowBus={setFlag('trt.bus', setShowBus)}
              showSigns={showSigns}
              showCityCams={showCityCams}
              onShowCityCams={setFlag('trt.citycams', setShowCityCams)}
              onShowSigns={setFlag('trt.signs', setShowSigns)}
            />
          )}
          <button
            className={`fab ${follow ? 'is-on' : ''} ${!me && geoError ? 'fab--alert' : ''}`}
            onClick={locate}
            aria-label={t('locate')}
            title={!me && geoError ? t('geoHelpTitle') : t('locate')}
          >
            <IconLocate />
          </button>
        </div>
        {/* React Bits ClickSpark: small sparks on tap */}
        <Suspense fallback={reportButton}>
          <ReportButtonFx>{reportButton}</ReportButtonFx>
        </Suspense>
      </div>

      {(overlays.length > 0 || (showMetro && !!transitData.metro)) && <TrafficLegend traffic={overlays.length > 0} metro={showMetro && !!transitData.metro} />}
      {mode !== 'navigate' && <SiteFooter />}

      {geoError && !fix && mode === 'navigate' && (
        <button className="banner banner--warn" onClick={() => setGeoHelp(geoError)}>
          {t('geoDenied')}
        </button>
      )}
      {geoHelp && (
        <GeoHelp
          problem={geoHelp}
          onClose={() => setGeoHelp(null)}
          onFix={(f) => {
            setOnceFix({ lat: f.lat, lng: f.lng });
            setGeoKey((k) => k + 1);
            mapRef.current?.flyTo(f, 16);
          }}
        />
      )}

      {ctxMenu && (
        <div className="ctx" style={{ left: ctxMenu.x, top: ctxMenu.y }}>
          <button
            onClick={async () => {
              const p = ctxMenu.p;
              setCtxMenu(null);
              openDirections(undefined, { pos: p, text: await labelFor(p) });
            }}
          >
            {t('setAsFrom')}
          </button>
          <button
            onClick={async () => {
              const p = ctxMenu.p;
              setCtxMenu(null);
              openDirections({ pos: p, text: await labelFor(p) });
            }}
          >
            {t('setAsTo')}
          </button>
          <button
            onClick={() => {
              setReportAt(ctxMenu.p);
              setCtxMenu(null);
              setShowReport(true);
            }}
          >
            {t('reportHere')}
          </button>
          <button
            onClick={() => {
              setPlaceAt(ctxMenu.p);
              setCtxMenu(null);
            }}
          >
            {t('placeSuggestHere')}
          </button>
        </div>
      )}

      {focus && (
        <div className="float-card" ref={focusCardRef}>
          <ReportDetail
            report={reports.get(focus.id) ?? focus}
            config={config}
            myPos={me}
            onClose={() => setFocus(null)}
            onUpdated={(r) => {
              setReports((prev) => {
                const next = new Map(prev);
                if (r.status === 'active') next.set(r.id, r);
                else next.delete(r.id);
                return next;
              });
              setFocus(r.status === 'active' ? r : null);
            }}
          />
        </div>
      )}

      {showReport && (
        <Sheet title={t('reportTitle')} onClose={() => setShowReport(false)}>
          <ReportForm
            config={config}
            location={reportAt}
            line={[]}
            reporterPos={me}
            allowedTypes={['construction', 'metro_works', 'closure', 'jam', 'accident', 'flood', 'hazard', 'police', 'speed_camera']}
            stretchLink
            onDone={() => setShowReport(false)}
          />
        </Sheet>
      )}
      {showFeedback && (
        <Sheet title={t('feedbackTitle')} onClose={() => setShowFeedback(false)}>
          <FeedbackForm at={me} onDone={() => setShowFeedback(false)} />
        </Sheet>
      )}
      {showMetroInfo && (
        <Sheet title={t('metroProgress')} onClose={() => setShowMetroInfo(false)}>
          <MetroProgress onShow={showMetroLine} />
        </Sheet>
      )}
      {placeAt && (
        <Sheet title={t('placeSuggest')} onClose={() => setPlaceAt(null)}>
          <PlaceSuggestForm at={placeAt} onDone={() => setPlaceAt(null)} />
        </Sheet>
      )}
    </div>
  );
}

const PROFILES: Profile[] = ['motorbike', 'car', 'bicycle', 'foot'];

function DirectionsPanel(props: {
  from: Endpoint;
  to: Endpoint;
  me: LatLng | null;
  profile: Profile;
  plan: PlanResult | null;
  selected: number;
  routing: boolean;
  hazards: Report[];
  onFrom: (e: Endpoint) => void;
  onTo: (e: Endpoint) => void;
  onProfile: (p: Profile) => void;
  onSelect: (i: number) => void;
  onSwap: () => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const { t, lang } = useI18n();
  const { from, to, plan } = props;
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <div className="directions">
      <div className="directions__head">
        <h3>{t('directions')}</h3>
        <button className="btn btn--ghost btn--sm" onClick={props.onClose}>
          {t('close')}
        </button>
      </div>
      <div className="od">
        <div className="od__fields">
          <SearchBox
            dot="from"
            value={from.isMe ? t('myLocation') : from.text}
            near={props.me}
            placeholder={t('from')}
            listHost={host}
            onChange={(text) => props.onFrom({ text, pos: null, isMe: false })}
            onPick={(p) => props.onFrom({ text: p.name, pos: p, isMe: false })}
            onUseMyLocation={() => props.onFrom({ text: '', pos: null, isMe: true })}
          />
          <SearchBox
            dot="to"
            value={to.text}
            near={props.me}
            placeholder={t('to')}
            listHost={host}
            autoFocus={!to.pos}
            onChange={(text) => props.onTo({ text, pos: null })}
            onPick={(p) => props.onTo({ text: p.name, pos: p })}
          />
        </div>
        <button className="icon-btn" onClick={props.onSwap} aria-label={t('swap')} title={t('swap')}>
          <IconSwap />
        </button>
      </div>
      <div className="panel__results" ref={setHost} />
      {/* React Bits GooeyNav: the travel mode tabs */}
      <Suspense
        fallback={
          <Segmented size="sm" value={props.profile} onChange={props.onProfile} options={PROFILES.map((p) => ({ value: p, label: t(`profile_${p}`) }))} />
        }
      >
      <GooeyNav
        size="sm"
        theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
        colors={['#c73a22', '#f0533c']}
        activeIndex={PROFILES.indexOf(props.profile)}
        onChange={(i) => props.onProfile(PROFILES[i])}
        items={PROFILES.map((p) => ({ label: t(`profile_${p}`) }))}
      />
      </Suspense>

      {props.routing && (
        <p className="hint">
          <Spinner /> {t('computing')}
        </p>
      )}

      {plan && (
        <>
          <ul className="route-list">
            {plan.routes.map((r, i) => (
              <li key={r.id}>
                <button className={`route-card ${i === props.selected ? 'is-on' : ''}`} onClick={() => props.onSelect(i)}>
                  <div className="route-card__top">
                    <b className="route-card__time">{fmtDuration(r.duration, lang)}</b>
                    <span className="route-card__dist">
                      {fmtDistance(r.distance, lang)} · {t('arriveAt')} {fmtClock(Date.now() + r.duration * 1000, lang)}
                    </span>
                    {i === plan.recommendedIndex && <span className="tag tag--rec">{t('recommended')}</span>}
                  </div>
                  <span className="route-card__label">{r.label}</span>
                  <TrafficBar runs={r.traffic ?? []} />
                  <div className="route-card__meta">
                    {r.crowd.othersOnRoute > 0 && (
                      <span>
                        {r.crowd.othersOnRoute} {t('othersOnRoute')}
                      </span>
                    )}
                    {r.hazardReportIds.length > 0 && (
                      <span className="warn">
                        {r.hazardReportIds.length} {t('hazardsOnRoute')}
                      </span>
                    )}
                    {(r.cameras?.length ?? 0) > 0 && (
                      <span className="cams" title={t('cameras')}>
                        📷 {r.cameras!.length} {t('camerasOnRoute')}
                      </span>
                    )}
                    {r.passesClosure && <span className="danger">{t('passesClosure')}</span>}
                    {r.duration > r.durationFreeFlow * 1.15 && (
                      <span className="slow">{t('slowerBy').replace('{d}', fmtDuration(r.duration - r.durationFreeFlow, lang))}</span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {plan.recommendedIndex !== 0 && <p className="hint hint--info">{t('recommendedWhy')}</p>}
          <button className="btn btn--primary btn--block btn--lg" onClick={props.onStart}>
            <IconRoute size={20} /> {t('startNav')}
          </button>
          {plan.routes[props.selected] && (
            <ol className="steps">
              {plan.routes[props.selected].steps.map((s, i) => (
                <li key={i}>
                  <ManeuverIcon maneuver={s.maneuver} size={20} />
                  <span>{s.instruction}</span>
                  {s.distance > 0 && <small>{fmtDistance(s.distance, lang)}</small>}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

/** Share of the route that is clear / busier than usual / jammed, as a thin coloured bar. */
function TrafficBar({ runs }: { runs: NonNullable<PlanResult['routes'][number]['traffic']> }) {
  const { t } = useI18n();
  if (!runs.length) return null;
  const len = (p: [number, number][]) =>
    p.reduce((acc, pt, i) => (i ? acc + haversine({ lat: p[i - 1][0], lng: p[i - 1][1] }, { lat: pt[0], lng: pt[1] }) : 0), 0);
  const parts = runs.map((r) => ({ l: r.l, m: len(r.p) }));
  const total = parts.reduce((a, b) => a + b.m, 0) || 1;
  const live = runs.some((r) => r.live);
  const share = (l: number) => Math.round((parts.filter((p) => p.l === l).reduce((a, b) => a + b.m, 0) / total) * 100);
  return (
    <div className="tbar" title={live ? t('trafficNow') : t('flowPredictedHint')}>
      <div className="tbar__track" aria-hidden="true">
        {parts.map((p, i) => (
          <i
            key={i}
            style={{
              width: `${(p.m / total) * 100}%`,
              background: FLOW_COLORS[p.l],
            }}
          />
        ))}
      </div>
      <small>
        {share(2) > 0 && (
          <span className="tbar__red">
            {share(2)}% {t('flowRed').toLowerCase()} ·{' '}
          </span>
        )}
        {share(1) > 0 && (
          <span className="tbar__yellow">
            {share(1)}% {t('flowYellow').toLowerCase()} ·{' '}
          </span>
        )}
        {live ? t('trafficNow') : t('flowPredicted')}
      </small>
    </div>
  );
}

/** One menu for everything that is not the map: contribute, my reports, feedback, language, theme, settings. */
/** Avatar beside the search field: the signed-in contributor's picture, or a person icon that leads to signing in. */
/** About to open the profile: the page and Google's sign-in script start downloading now. */
const preloadSignIn = () => {
  void import('./Leaderboard');
  preloadGsi();
};

function ProfileButton() {
  const { t } = useI18n();
  const [me, setMe] = useState<ContributorProfile | null>(null);
  useEffect(() => {
    let alive = true;
    // after the map: the account is not needed for the first paint
    const id = window.setTimeout(() => {
      api
        .myAccount()
        .then((r) => alive && setMe(r.account))
        .catch(() => {});
    }, 1500);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, []);
  const label = me ? `${t('myProfile')} – ${me.name}` : t('myProfile');
  return (
    <Link className="icon-btn profile-btn" to="/xep-hang/toi" onPointerEnter={preloadSignIn} onPointerDown={preloadSignIn} aria-label={label} title={label}>
      {me?.picture ? <img src={me.picture} alt="" referrerPolicy="no-referrer" width={28} height={28} /> : me ? <b>{me.name.slice(0, 1).toUpperCase()}</b> : <IconUser size={20} />}
    </Link>
  );
}

function AppMenu({ onFeedback, onAddPlace }: { onFeedback: () => void; onAddPlace: () => void }) {
  const { t, lang } = useI18n();
  const { theme, setTheme } = useApp();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  }>({ right: 12 });
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('menu', open, () => setOpen(false), [btn, list]);
  const toggle = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) {
      const right = Math.max(8, window.innerWidth - r.right);
      // open downwards from a top search card, upwards from the phone bottom sheet
      setPos(r.top > window.innerHeight / 2 ? { bottom: window.innerHeight - r.top + 8, right } : { top: r.bottom + 8, right });
    }
    setOpen((o) => !o);
  };
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="menu">
      <button ref={btn} className="icon-btn menu__btn" onClick={toggle} aria-expanded={open} aria-label={t('menu')} title={t('menu')}>
        <IconMenu />
      </button>
      {open &&
        createPortal(
          <div className="menu__list" role="menu" style={pos} ref={list}>
            <a className="menu__item" href="/editor" role="menuitem">
              <IconPen size={18} /> {t('editor')}
            </a>
            <button className="menu__item" role="menuitem" onClick={pick(onFeedback)}>
              <IconChat size={18} /> {t('feedback')}
            </button>
            <Link className="menu__item" to="/xep-hang/toi" onPointerEnter={preloadSignIn} onPointerDown={preloadSignIn} role="menuitem">
              <IconUser size={18} /> {t('myProfile')}
            </Link>
            <a className="menu__item" href={PLAY_URL} target="_blank" rel="noopener noreferrer" role="menuitem">
              <IconAndroid size={18} /> {t('getAndroid')}
            </a>
            <button className="menu__item" role="menuitem" onClick={pick(onAddPlace)}>
              <IconPlus size={18} /> {t('placeSuggest')}
            </button>
            <hr />
            <button className="menu__item" role="menuitem" onClick={pick(() => setLangOpen(true))}>
              <IconLanguage size={18} /> {t('language')}
              <small className="menu__aside">{LANGUAGES.find((l) => l.value === lang)?.label}</small>
            </button>
            <button className="menu__item" role="menuitem" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />} {theme === 'dark' ? t('themeLight') : t('themeDark')}
            </button>
            <button className="menu__item" role="menuitem" onClick={pick(() => setSettings(true))}>
              <IconSliders size={18} /> {t('settings')}
            </button>
          </div>,
          document.body,
        )}
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
      {langOpen && <LanguageSheet onClose={() => setLangOpen(false)} />}
    </div>
  );
}

function LayersPopover(props: {
  overlayIds: string[];
  onOverlay: (id: string, on: boolean) => void;
  showMetro: boolean;
  onShowMetro: (on: boolean) => void;
  showBus: boolean;
  onShowBus: (on: boolean) => void;
  showSigns: boolean;
  onShowSigns: (on: boolean) => void;
  showCityCams: boolean;
  onShowCityCams: (on: boolean) => void;
}) {
  const { t, lang } = useI18n();
  const { config, provider, setProviderId, theme } = useApp();
  if (!config) return null;
  const satellites = config.providers.filter((p) => p.kind === 'satellite');
  const maps = config.providers.filter((p) => p.kind !== 'satellite');
  const isSat = provider?.kind === 'satellite';
  const defaultMap = maps.find((p) => p.id === (theme === 'dark' ? 'ofm-dark' : 'ofm-light')) ?? maps[0];
  return (
    <div className="popover popover--layers" role="dialog" aria-label={t('layers')}>
      <h4>{t('mapType')}</h4>
      <div className="maptype">
        <button
          className={`maptype__opt maptype__opt--map ${!isSat ? 'is-on' : ''}`}
          onClick={() => isSat && defaultMap && setProviderId(defaultMap.id)}
        >
          <span className="maptype__thumb" aria-hidden="true" />
          {t('mapTypeMap')}
        </button>
        {satellites.length > 0 && (
          <button
            className={`maptype__opt maptype__opt--sat ${isSat ? 'is-on' : ''}`}
            // The last satellite provider is the best one configured (Google > Mapbox > Esri).
            onClick={() => !isSat && setProviderId(satellites[satellites.length - 1].id)}
          >
            <span className="maptype__thumb" aria-hidden="true" />
            {t('mapTypeSatellite')}
          </button>
        )}
      </div>
      <select aria-label={t('mapProvider')} value={provider?.id} onChange={(e) => setProviderId(e.target.value)}>
        {config.providers.map((p) => (
          <option key={p.id} value={p.id}>
            {lang === 'en' && p.nameEn ? p.nameEn : p.name}
          </option>
        ))}
      </select>
      <h4>{t('trafficLayers')}</h4>
      {(config.trafficLayers ?? []).map((o) => (
        <label key={o.id} className="switch-row">
          <input type="checkbox" checked={props.overlayIds.includes(o.id)} onChange={(e) => props.onOverlay(o.id, e.target.checked)} />
          <span>
            <b>{o.name}</b>
            <small>{o.attribution}</small>
          </span>
        </label>
      ))}
      {(config.trafficLayers ?? []).length === 0 && <p className="hint">{t('trafficProvidersHint')}</p>}
      <h4>{t('transitTitle')}</h4>
      <label className="switch-row">
        <input type="checkbox" checked={props.showMetro} onChange={(e) => props.onShowMetro(e.target.checked)} />
        <span>
          <b>🚇 {t('transitMetro')}</b>
          <small>{t('transitMetroHint')}</small>
        </span>
      </label>
      <label className="switch-row">
        <input type="checkbox" checked={props.showBus} onChange={(e) => props.onShowBus(e.target.checked)} />
        <span>
          <b>🚌 {t('transitBus')}</b>
          <small>{t('transitBusHint')}</small>
        </span>
      </label>
      <label className="switch-row">
        <input type="checkbox" checked={props.showSigns} onChange={(e) => props.onShowSigns(e.target.checked)} />
        <span>
          <b>⛔ {t('signsLayer')}</b>
          <small>{t('signsLayerHint')}</small>
        </span>
      </label>
      {config.cityCameras === true && (
        <label className="switch-row">
          <input type="checkbox" checked={props.showCityCams} onChange={(e) => props.onShowCityCams(e.target.checked)} />
          <span>
            <b>📷 {t('cityCamLayer')}</b>
            <small>{t('cityCamLayerHint')}</small>
          </span>
        </label>
      )}
    </div>
  );
}

function TrafficLegend({ traffic, metro }: { traffic: boolean; metro: boolean }) {
  const { t } = useI18n();
  return (
    <div className="legend" aria-label={t('trafficLayers')}>
      {traffic && (
        <>
          <span>
            <i style={{ background: FLOW_COLORS[0] }} />
            {t('flowGreen')}
          </span>
          <span>
            <i style={{ background: FLOW_COLORS[1] }} />
            {t('flowYellow')}
          </span>
          <span>
            <i style={{ background: FLOW_COLORS[2] }} />
            {t('flowRed')}
          </span>
        </>
      )}
      {metro && (
        <>
          <span>
            <i className="legend__run" />
            Metro
          </span>
          <span>
            <i className="legend__build" />
            {t('metro_construction')}
          </span>
        </>
      )}
    </div>
  );
}


export function BootScreen() {
  const { configError } = useApp();
  return (
    <div className="boot">
      <Brand />
      <Spinner size={22} />
      {configError && <p className="muted">{configError}</p>}
    </div>
  );
}
