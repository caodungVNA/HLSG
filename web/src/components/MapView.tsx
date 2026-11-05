import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { forwardRef, isValidElement, memo, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react';
import type { Camera, CityCamera, SpeedSign, TransitLine, TransitStop, FlowSegment, LatLng, PlannedRoute, Report, ReportType, TileProvider, TrafficOverlay } from '../lib/api';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { ReportGlyph, TYPE_COLOR } from './Icons';

export interface HeatCell {
  lat: number;
  lng: number;
  count: number;
  avgSpeed: number;
  jam: boolean;
}

export interface MapViewHandle {
  flyTo: (p: LatLng, zoom?: number) => void;
  fitRoute: (r: PlannedRoute) => void;
  bboxString: () => string;
  getCenter: () => LatLng;
  getZoom: () => number;
  /** Frames these lines (a metro line picked in the progress panel) and lights them up for a few seconds. */
  showLines: (segs: [number, number][][], colour: string) => void;
}

interface Props {
  provider: TileProvider | null;
  initial: { lat: number; lng: number; zoom: number };
  reports?: Report[];
  pendingReports?: Report[];
  heat?: HeatCell[];
  showHeat?: boolean;
  /** road segments coloured from live GPS (green / yellow / red) */
  flow?: FlowSegment[];
  /** road shown in the road card */
  /** traffic cameras (shown from neighbourhood zoom) */
  cameras?: Camera[];
  /** metro / bus lines and metro stations to draw */
  transit?: { lines: TransitLine[]; stops: TransitStop[] } | null;
  /** bus stops in view (street zoom) */
  busStops?: TransitStop[];
  /** speed-limit signs in view (street zoom) */
  speedSigns?: SpeedSign[];
  /** the city's traffic cameras: dots on the map, a tap opens `viewer + id` (the city's own page) */
  cityCameras?: { viewer: string; cameras: CityCamera[] } | null;
  /** texts for the popups (the map has no i18n of its own) */
  labels?: {
    cityCamWait: string;
    cityCamOpen: string;
    cityCamNote: string;
    line: string;
    stop: string;
    station: string;
    limit: string;
    source: string;
    from: string;
    to: string;
    operating?: string;
    construction?: string;
    preparing?: string;
    planned?: string;
  };
  /** main roads usually busy at this hour (drawn lighter and dashed: a prediction, not a measurement) */
  predicted?: FlowSegment[];
  /** third-party live traffic overlays to draw (Google, TomTom) */
  overlays?: TrafficOverlay[];
  routes?: PlannedRoute[];
  selectedRoute?: number;
  navigating?: boolean;
  user?: { lat: number; lng: number; heading: number | null; accuracy: number } | null;
  follow?: boolean;
  from?: LatLng | null;
  to?: LatLng | null;
  draft?: { point: LatLng | null; line: [number, number][] } | null;
  focusReportId?: string | null;
  onMapClick?: (p: LatLng) => void;
  onContextMenu?: (p: LatLng, screen: { x: number; y: number }) => void;
  onMoveEnd?: (bbox: string, zoom: number) => void;
  onReportClick?: (r: Report) => void;
  onRouteClick?: (index: number) => void;
  onUserPan?: () => void;
}

/** The few MapLibre map methods used here (to switch label language). */
interface GlMap {
  getStyle(): { layers?: { id: string; type: string; layout?: Record<string, unknown> }[] } | undefined;
  setLayoutProperty(layer: string, name: string, value: unknown): void;
  isStyleLoaded(): boolean;
  once(event: string, cb: () => void): void;
}

/**
 * MapLibre GL (vector maps) is a large library kept out of the main bundle. The default map is a vector one, so
 * the download starts right at page load (preloadVectorMap) in parallel with the app instead of after the first render.
 */
export const preloadVectorMap = () => void loadVector();
/** Phones and tablets: touch screens with 2–3x pixel density, where every extra pixel drawn costs a smooth zoom. */
const COARSE = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
/** Traffic camera icons: full size from here, smaller below. */
const CITY_CAM_BIG_ZOOM = 14;
const CITY_CAM_SIZE = { big: 26, small: 17 };

/** At city zoom one camera per cell of the screen, so the icons never pile up over the metro; all of them from neighbourhood zoom. */
function thinCityCams(m: L.Map, cams: CityCamera[], z: number) {
  if (z >= CITY_CAM_BIG_ZOOM) return cams;
  const cell = z === 13 ? 32 : 40;
  const seen = new Set<string>();
  return cams.filter((c) => {
    const p = m.project([c.lat, c.lng], z);
    const k = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** A traffic camera's badge (white camera on slate, white ring), drawn once and stamped: nothing per camera in the page. */
const camSprites = new Map<number, HTMLCanvasElement>();
function cityCamSprite(size: number) {
  let c = camSprites.get(size);
  if (c) return c;
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * 2;
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(size * dpr);
  const x = c.getContext('2d')!;
  x.scale(dpr, dpr);
  const r = size / 2;
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.arc(r, r, r, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#334155';
  x.beginPath();
  x.arc(r, r, r - Math.max(1, size * 0.07), 0, Math.PI * 2);
  x.fill();
  const k = (size * 0.66) / 24;
  x.translate(r - 12 * k, r - 12.2 * k);
  x.scale(k, k);
  x.fillStyle = '#ffffff';
  x.fill(new Path2D('M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm8 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z'), 'evenodd');
  camSprites.set(size, c);
  return c;
}

/** A canvas circle marker that stamps the badge instead of drawing a circle; the renderer still handles bounds and redraws. */
const CityCamMark = L.CircleMarker.extend({
  _updatePath(this: { _point: L.Point; _radius: number; _renderer: { _ctx: CanvasRenderingContext2D } }) {
    const r = this._radius;
    this._renderer._ctx.drawImage(cityCamSprite(r * 2), this._point.x - r, this._point.y - r, r * 2, r * 2);
  },
}) as unknown as new (at: L.LatLngExpression, o: L.CircleMarkerOptions) => L.CircleMarker;

let vectorLoader: Promise<(style: string, attribution: string) => L.Layer> | null = null;
function loadVector() {
  vectorLoader ??= Promise.all([
    import('maplibre-gl'),
    // MapLibre 6 runs its tile work in a separate module worker: bundled by Vite and handed over explicitly
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
    import('@maplibre/maplibre-gl-leaflet'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ]).then(([gl, worker]) => {
    gl.setWorkerUrl(worker.default);
    smoothZoomPatch();
    return (style: string, attribution: string) =>
      (L as unknown as { maplibreGL: (o: Record<string, unknown>) => L.Layer }).maplibreGL({
        style,
        attribution,
        interactive: false,
        // keep labels crisp while the Leaflet map animates (phones: every other frame, half the GPU work while zooming)
        updateInterval: COARSE ? 32 : 16,
        padding: 0.15,
        // a 3x phone screen drew 9x the pixels of 1x on every zoom step; 1.5x still looks sharp on a moving map
        pixelRatio: Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2),
        fadeDuration: 0,
        maxTileCacheSize: COARSE ? 120 : 300,
      });
  });
  return vectorLoader;
}

/**
 * The style, the tile index and the tiles of the first view start downloading now, alongside the map library (they used to wait for
 * it, and then for each other); the library then finds them in the browser's cache. Plain fetches, the same shape as its own.
 */
let prefetched = false;
function prefetchVectorView(styleUrl: string, m: L.Map) {
  if (prefetched) return;
  prefetched = true;
  void (async () => {
    const style = (await (await fetch(styleUrl)).json()) as {
      sources?: Record<string, { type?: string; url?: string }>;
      sprite?: unknown;
      glyphs?: string;
      layers?: { layout?: { 'text-font'?: unknown } }[];
    };
    const later = (url: string) => void fetch(url).then((r) => r.arrayBuffer()).catch(() => {});
    if (typeof style.sprite === 'string') {
      const at = (window.devicePixelRatio || 1) > 1 ? '@2x' : '';
      later(`${style.sprite}${at}.png`);
      later(`${style.sprite}${at}.json`);
    }
    // the label fonts of the style: the ranges Vietnamese uses
    const fonts = new Set((style.layers ?? []).map((l) => l.layout?.['text-font']).filter((f): f is string[] => Array.isArray(f) && f.every((x) => typeof x === 'string')).map((f) => f.join(',')));
    if (style.glyphs) for (const f of fonts) for (const range of ['0-255', '256-511', '7680-7935']) later(style.glyphs.replace('{fontstack}', encodeURIComponent(f)).replace('{range}', range));
    const source = Object.values(style.sources ?? {}).find((s) => s.type === 'vector' && s.url);
    if (!source?.url) return;
    const template = ((await (await fetch(source.url)).json()) as { tiles?: string[] }).tiles?.[0];
    if (!template) return;
    // the library draws 512 px tiles at one zoom level less than Leaflet's, on a canvas 15% wider each way (padding in loadVector)
    const z = Math.floor(m.getZoom()) - 1;
    const b = m.getBounds().pad(0.15);
    const n = 2 ** z;
    const tx = (lng: number) => Math.floor(((lng + 180) / 360) * n);
    const ty = (lat: number) => {
      const s = Math.sin((lat * Math.PI) / 180);
      return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
    };
    for (let x = tx(b.getWest()); x <= tx(b.getEast()); x++) {
      for (let y = ty(b.getNorth()); y <= ty(b.getSouth()); y++) {
        later(template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)));
      }
    }
  })().catch(() => {});
}

type GLLayer = {
  _map: L.Map | null;
  _container: HTMLElement;
  _glMap: { _actualCanvas: HTMLElement; jumpTo: (o: object) => void; once: (ev: string, fn: () => void) => void };
  options: { padding: number };
  _zooming: boolean;
  _roundPoint: (p: L.Point) => L.Point;
  _z0?: number;
  _c0?: L.Point;
  _s0?: L.Point;
  _pending?: boolean;
  _anim?: { center: L.LatLng; zoom: number };
};
/**
 * The vector base map used to redraw the whole WebGL canvas on every frame of a pinch (jumpTo per touch move) and lost
 * its alignment when a pinch ended in an animated snap. Now, while zooming, the last drawn frame is only stretched with a
 * CSS transform (composited, no redraw) from the zoom and centre it was drawn at; when the zoom ends the map draws once and
 * the stretched copy is swapped for the new frame in the same animation frame, so nothing flashes.
 */
function smoothZoomPatch() {
  const proto = (L as unknown as { MaplibreGL?: { prototype: Record<string, unknown> } }).MaplibreGL?.prototype as
    | (Record<string, unknown> & { __smooth?: boolean; _transitionEnd: (e?: unknown) => void })
    | undefined;
  if (!proto || proto.__smooth) return;
  proto.__smooth = true;
  const remember = (self: GLLayer) => {
    const m = self._map!;
    self._z0 = m.getZoom();
    self._c0 = m.project(m.getCenter(), self._z0);
    self._s0 = m.getSize();
  };
  proto._transformGL = function (this: GLLayer, gl: GLLayer['_glMap']) {
    const c = this._map!.getCenter();
    gl.jumpTo({ center: [c.lng, c.lat], zoom: this._map!.getZoom() - 1 });
    remember(this);
  };
  // where the frame drawn at (_c0, _z0) must sit for the map to show `center` at `zoom`
  const placeAt = (self: GLLayer, center: L.LatLng, zoom: number) => {
    const m = self._map as L.Map & { _getNewPixelOrigin: (c: L.LatLng, z: number) => L.Point };
    if (!m || self._z0 === undefined || !self._c0 || !self._s0) return;
    const s = m.getZoomScale(zoom, self._z0);
    const origin = m._getNewPixelOrigin(center, zoom);
    const at = L.DomUtil.getPosition(self._container);
    const t = self._c0
      .multiplyBy(s)
      .subtract(origin)
      .subtract(at)
      .subtract(self._s0.multiplyBy(s * (0.5 + self.options.padding)));
    L.DomUtil.setTransform(self._glMap._actualCanvas, t, s);
  };
  // draws the current view once; the stretched old frame stays until the new one is on screen (same frame swap)
  const redraw = (self: GLLayer) => {
    const m = self._map;
    if (!m || self._pending) return;
    self._pending = true;
    const c = m.getCenter();
    const z = m.getZoom();
    const size = m.getSize();
    const topLeft = self._roundPoint(m.containerPointToLayerPoint([0, 0]).subtract(size.multiplyBy(self.options.padding)));
    self._glMap.once('render', () => {
      self._pending = false;
      const mm = self._map;
      if (!mm) return;
      L.DomUtil.setPosition(self._container, topLeft);
      self._z0 = z;
      self._c0 = mm.project(c, z);
      self._s0 = size;
      placeAt(self, self._anim?.center ?? mm.getCenter(), self._anim?.zoom ?? mm.getZoom());
    });
    self._glMap.jumpTo({ center: [c.lng, c.lat], zoom: z - 1 });
  };
  proto._pinchZoom = function (this: GLLayer) {
    const m = this._map!;
    placeAt(this, m.getCenter(), m.getZoom());
    // a long flight (search result far away) leaves the drawn area: draw again on the way, not only at the end
    if (this._z0 === undefined || !this._c0 || !this._s0) return;
    const s = m.getZoomScale(m.getZoom(), this._z0);
    const drift = m.project(m.getCenter(), this._z0).subtract(this._c0);
    const room = this._s0.multiplyBy(this.options.padding * 0.8);
    if (s > 3 || s < 1 / 3 || Math.abs(drift.x) > room.x || Math.abs(drift.y) > room.y) redraw(this);
  };
  proto._animateZoom = function (this: GLLayer, e: { center: L.LatLng; zoom: number }) {
    this._anim = { center: e.center, zoom: e.zoom };
    placeAt(this, e.center, e.zoom);
  };
  proto._zoomEnd = function (this: GLLayer) {
    this._zooming = false;
    this._anim = undefined;
    if (!this._map) return;
    this._pending = false;
    redraw(this);
  };
  // the zoom transition end is handled by zoomend above; a container resize still needs the full re-layout
  const relayout = proto._transitionEnd;
  proto._transitionEnd = function () {};
  proto._resize = function (this: unknown, e: unknown) {
    relayout.call(this, e);
  };
}

const glyphCache = new Map<string, string>();
const glyph = (type: ReportType, size = 16) => {
  const key = `${type}:${size}`;
  let s = glyphCache.get(key);
  if (!s) glyphCache.set(key, (s = svgMarkup(<ReportGlyph type={type} size={size} />)));
  return s;
};

/** SVG attributes that keep their capital letters (all others become strokeWidth → stroke-width). */
const CAMEL_ATTRS = new Set(['viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform', 'patternUnits']);
/**
 * Markup of a small static SVG icon (plain elements and function components, no state or effects). Replaces
 * react-dom/server, which was ~70 kB of extra script on every start just for the map pins.
 */
function svgMarkup(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return esc(String(node));
  if (Array.isArray(node)) return node.map(svgMarkup).join('');
  if (!isValidElement(node)) return '';
  const { children, ...props } = node.props as Record<string, unknown> & { children?: ReactNode };
  if (typeof node.type === 'function') return svgMarkup((node.type as (p: unknown) => ReactNode)(node.props));
  if (typeof node.type !== 'string') return svgMarkup(children);
  const attrs = Object.entries(props)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k === 'className' ? 'class' : CAMEL_ATTRS.has(k) ? k : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${esc(String(v))}"`)
    .join('');
  return `<${node.type}${attrs}>${svgMarkup(children)}</${node.type}>`;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const signCache = new Map<number, L.DivIcon>();
/** Speed-limit sign: white disc, red ring, the number. */
function signIcon(limit: number) {
  let icon = signCache.get(limit);
  if (!icon) signCache.set(limit, (icon = L.divIcon({ className: '', html: `<span class="sign"><b>${limit}</b></span>`, iconSize: [24, 24], iconAnchor: [12, 12] })));
  return icon;
}

const BUS_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3h12a2 2 0 0 1 2 2v11a2 2 0 0 1-1 1.7V20a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H8v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-2.3A2 2 0 0 1 4 16V5a2 2 0 0 1 2-2Zm0 3v5h12V6H6Zm1.5 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm9 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/></svg>';
const METRO_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 2h8a4 4 0 0 1 4 4v9a3 3 0 0 1-2.4 2.9L19 20h-2.2l-1.3-2h-7l-1.3 2H5l1.4-2.1A3 3 0 0 1 4 15V6a4 4 0 0 1 4-4Zm-2 5v4h12V7H6Zm2 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/></svg>';
const stopIcons = new Map<string, L.DivIcon>();
/** Bus stop: small blue badge with a bus; metro station: larger red badge with a train (one shared icon each). */
function stopIcon(mode: TransitStop['mode']) {
  let icon = stopIcons.get(mode);
  if (!icon) {
    const metro = mode !== 'bus';
    const size = metro ? 26 : 20;
    icon = L.divIcon({
      className: '',
      html: `<span class="stop stop--${metro ? 'metro' : 'bus'}">${metro ? METRO_SVG : BUS_SVG}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
    stopIcons.set(mode, icon);
  }
  return icon;
}

function stopPopup(st: TransitStop, title: string) {
  const lines = st.lines.slice(0, 24).map((l) => `<i class="mpop__chip">${esc(l)}</i>`).join('');
  return `<div class="mpop"><small class="muted">${esc(title)}</small><b>${esc(st.name || '—')}</b>${lines ? `<span class="mpop__chips">${lines}</span>` : ''}</div>`;
}

/** Camera marker: a small round badge; speed cameras show the limit like a road sign. */
function cameraIcon(c: Camera) {
  const inner = c.kind === 'speed' && c.maxspeed ? `<b>${c.maxspeed}</b>` : c.kind === 'red_light' ? '<i class="cam__light"></i>' : '';
  return L.divIcon({
    className: '',
    html: `<div class="cam cam--${c.kind}" title="${(c.name ?? '').replace(/"/g, '')}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm8 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/></svg>${inner}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function reportIcon(r: Report, pending = false, focused = false) {
  const color = TYPE_COLOR[r.type] ?? '#64748b';
  return L.divIcon({
    className: '',
    html: `<div class="pin ${pending ? 'pin--pending' : ''} ${focused ? 'pin--focus' : ''} pin--${r.severity}" style="--pin:${color}">
      <span class="pin__body">${glyph(r.type)}</span><span class="pin__tip"></span></div>`,
    iconSize: [34, 42],
    iconAnchor: [17, 40],
  });
}

const endpointIcon = (kind: 'from' | 'to') =>
  L.divIcon({ className: '', html: `<div class="endpoint endpoint--${kind}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

const userIcon = (heading: number | null) =>
  L.divIcon({
    className: '',
    html: `<div class="me">${heading !== null && !Number.isNaN(heading) ? `<div class="me__cone" style="transform:rotate(${heading}deg)"></div>` : ''}<div class="me__dot"></div></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

export const FLOW_COLORS = ['#16a34a', '#f59e0b', '#dc2626'] as const;
const MAX_ZOOM = 21;

const heatColor = (c: HeatCell) => (c.jam ? '#ef4444' : c.avgSpeed < 12 ? '#f97316' : c.avgSpeed < 25 ? '#eab308' : '#22c55e');

// memo: a parent re-rendering for unrelated state (typing, live stats) does not redraw the map layers
export const MapView = memo(forwardRef<MapViewHandle, Props>(function MapView(props, ref) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const base = useRef<L.Layer[]>([]);
  // Vector map labels follow the UI language: Vietnamese names (with diacritics) or English ones.
  const { lang } = useI18n();
  const glMap = useRef<GlMap | null>(null);
  const langRef = useRef(lang);
  langRef.current = lang;
  const applyLabelLang = () => {
    const gm = glMap.current;
    if (!gm) return;
    const set = () => {
      const field =
        langRef.current === 'en'
          ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]
          : ['coalesce', ['get', 'name:vi'], ['get', 'name']];
      for (const l of gm.getStyle()?.layers ?? []) {
        const tf = l.layout?.['text-field'];
        if (l.type === 'symbol' && tf && JSON.stringify(tf).includes('name')) gm.setLayoutProperty(l.id, 'text-field', field);
      }
    };
    if (gm.isStyleLoaded()) set();
    else gm.once('styledata', set);
  };
  useEffect(applyLabelLang, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const overlayLayers = useRef<L.TileLayer[]>([]);
  const layers = useRef({
    reports: L.layerGroup(),
    pending: L.layerGroup(),
    heat: L.layerGroup(),
    flow: L.layerGroup(),
    routes: L.layerGroup(),
    user: L.layerGroup(),
    endpoints: L.layerGroup(),
    cameras: L.layerGroup(),
    transit: L.layerGroup(),
    stops: L.layerGroup(),
    signs: L.layerGroup(),
    cityCams: L.layerGroup(),
    predicted: L.layerGroup(),
    draft: L.layerGroup(),
  });
  const cb = useRef(props);
  cb.current = props;
  // the traffic cameras on screen at this zoom: what a tap can reach
  const shownCams = useRef<CityCamera[]>([]);
  const region = useApp().config?.region;

  useImperativeHandle(ref, () => ({
    flyTo: (p, zoom) => map.current?.flyTo([p.lat, p.lng], zoom ?? Math.max(map.current.getZoom(), 16), { duration: 0.6 }),
    fitRoute: (r) => {
      if (!map.current || r.geometry.length < 2) return;
      const isNarrow = window.innerWidth < 900;
      map.current.fitBounds(L.latLngBounds(r.geometry), {
        paddingTopLeft: isNarrow ? [24, 90] : [440, 60],
        paddingBottomRight: isNarrow ? [24, window.innerHeight * 0.45] : [60, 60],
        maxZoom: 17,
      });
    },
    bboxString: () => {
      const b = map.current!.getBounds();
      return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((v) => v.toFixed(5)).join(',');
    },
    getZoom: () => map.current?.getZoom() ?? 0,
    showLines: (segs, colour) => {
      const m = map.current;
      if (!m || !segs.length) return;
      const isNarrow = window.innerWidth < 900;
      m.flyToBounds(L.latLngBounds(segs.flat()), {
        // wide screens: clear of the 520 px side panel
        paddingTopLeft: isNarrow ? [24, 90] : [560, 60],
        paddingBottomRight: isNarrow ? [24, window.innerHeight * 0.3] : [80, 110],
        maxZoom: 15,
        duration: 0.8,
      });
      // a soft glow along the line that fades out (one SVG path; removed afterwards)
      const glow = L.polyline(segs, { color: colour, weight: 18, opacity: 0.35, interactive: false, pane: 'transit', className: 'line-glow' }).addTo(m);
      window.setTimeout(() => glow.remove(), 3600);
    },
    getCenter: () => {
      const c = map.current!.getCenter();
      return { lat: c.lat, lng: c.lng };
    },
  }));

  // Create the map once.
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, {
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
      // Whole zoom levels when the map comes to rest: map tiles are drawn 1:1, so text is never blurred by scaling.
      // Still snappy: one wheel notch = one level, short animation.
      zoomSnap: 1,
      zoomDelta: 1,
      wheelPxPerZoomLevel: 60,
      wheelDebounceTime: 15,
      // phones: report pins hide during the zoom animation instead of each being moved frame by frame
      markerZoomAnimation: !COARSE,
      maxZoom: MAX_ZOOM,
      worldCopyJump: true,
    }).setView([props.initial.lat, props.initial.lng], props.initial.zoom);
    L.control.zoom({ position: 'topright', zoomInTitle: '+', zoomOutTitle: '−' }).addTo(m);
    // Traffic colours sit above the base map and its labels, below markers and routes.
    m.createPane('overlay').style.zIndex = '350';
    // Bus / metro lines just under the traffic colours.
    m.createPane('transit').style.zIndex = '345';
    // Street names sit above the traffic colours (overlayPane = 400) so they stay readable; below markers.
    const labelsPane = m.createPane('labels');
    labelsPane.style.zIndex = '450';
    labelsPane.style.pointerEvents = 'none';
    // The city's traffic cameras over the street names; no pointer events, so this canvas never covers what lies under it
    // (a tap is matched to the nearest icon in the map's click handler).
    const camsPane = m.createPane('cityCams');
    camsPane.style.zIndex = '460';
    camsPane.style.pointerEvents = 'none';
    Object.values(layers.current).forEach((l) => l.addTo(m));
    let alive = true;
    const emitMove = () => {
      if (!alive) return; // the map was removed (route change, or React StrictMode re-mounting it in dev)
      const b = m.getBounds();
      cb.current.onMoveEnd?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((v) => v.toFixed(5)).join(','), m.getZoom());
    };
    m.on('moveend', emitMove);
    m.on('click', (e: L.LeafletMouseEvent) => {
      cb.current.onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      // a tap near a traffic camera opens it (a finger's reach; the icons' canvas takes no pointer events)
      const city = cb.current.cityCameras;
      if (!city) return;
      let best: CityCamera | null = null;
      const big = m.getZoom() >= CITY_CAM_BIG_ZOOM;
      let bestD = (COARSE ? (big ? 24 : 16) : big ? 14 : 8) ** 2;
      for (const c of shownCams.current) {
        const q = m.latLngToContainerPoint([c.lat, c.lng]);
        const d = (q.x - e.containerPoint.x) ** 2 + (q.y - e.containerPoint.y) ** 2;
        if (d < bestD) (bestD = d), (best = c);
      }
      if (!best) return;
      const lb = cb.current.labels;
      const url = esc(city.viewer + best.id);
      const w = Math.min(m.getSize().x - 40, 400);
      // the city's own page in a frame, loaded by this browser and gone when the popup closes; it shows once it has loaded
      const hint = document.querySelector('.install-hint')?.getBoundingClientRect().bottom ?? 0;
      const popup = L.popup({ className: 'mpop-wrap', minWidth: w, maxWidth: w, offset: [0, -2], autoPanPaddingTopLeft: [10, Math.max(70, hint + 8)], autoPanPaddingBottomRight: [10, 70] })
        .setLatLng([best.lat, best.lng])
        .setContent(
          `<div class="mpop"><b>${esc(best.name)}</b><div class="mpop__view"><span class="mpop__wait">${esc(lb?.cityCamWait ?? '')}</span><iframe src="${url}" title="${esc(best.name)}" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe></div><small class="muted">${esc(lb?.cityCamNote ?? '')} <a href="${url}" target="_blank" rel="noopener noreferrer">${esc(lb?.cityCamOpen ?? '')} ↗</a></small></div>`,
        )
        .openOn(m);
      const frame = popup.getElement()?.querySelector('iframe');
      frame?.addEventListener('load', () => frame.classList.add('is-on'), { once: true });
    });
    m.on('contextmenu', (e: L.LeafletMouseEvent) =>
      cb.current.onContextMenu?.({ lat: e.latlng.lat, lng: e.latlng.lng }, { x: e.containerPoint.x, y: e.containerPoint.y }),
    );
    m.on('dragstart', () => cb.current.onUserPan?.());
    // touch screens: pins and popups step aside while two fingers zoom (each one was moved on every frame)
    if (COARSE) {
      m.on('zoomstart', () => el.current?.classList.add('is-zooming'));
      m.on('zoomend', () => el.current?.classList.remove('is-zooming'));
    }
    map.current = m;
    // local zoom tests drive the map directly (stripped from production builds)
    if (import.meta.env.DEV) (window as unknown as { __map?: L.Map }).__map = m;
    // Keep tiles sharp when the container resizes (side panels, rotation, split view on iPad).
    const ro = new ResizeObserver(() => m.invalidateSize({ debounceMoveend: true }));
    ro.observe(el.current);
    const first = window.setTimeout(emitMove, 0);
    return () => {
      alive = false;
      window.clearTimeout(first);
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Service area: keep the camera on Ho Chi Minh City, dim everything outside and draw the city boundary.
  useEffect(() => {
    const m = map.current;
    if (!m || !region) return;
    const b = region.bbox;
    m.setMaxBounds(L.latLngBounds([b.s - 0.35, b.w - 0.35], [b.n + 0.35, b.e + 0.35]));
    m.setMinZoom(8);
    const world: [number, number][] = [
      [-85, -180],
      [-85, 180],
      [85, 180],
      [85, -180],
    ];
    const mask = L.polygon([world, ...region.outline], {
      stroke: false,
      fillColor: '#0b1220',
      fillOpacity: 0.28,
      interactive: false,
    }).addTo(m);
    const edge = L.polyline(region.outline, { color: '#ffb020', weight: 2, opacity: 0.8, dashArray: '6 6', interactive: false }).addTo(m);
    return () => {
      mask.remove();
      edge.remove();
    };
    // (the same area in each config refresh: nothing to redraw)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region?.bbox.s, region?.bbox.w, region?.bbox.n, region?.bbox.e]);

  // Base tiles
  useEffect(() => {
    const m = map.current;
    const p = props.provider;
    if (!m || !p) return;
    base.current.forEach((l) => l.remove());
    base.current = [];
    if (p.vectorStyle) {
      prefetchVectorView(p.vectorStyle, m);
      let cancelled = false;
      void loadVector().then((make) => {
        if (cancelled || !map.current) return;
        const gl = make(p.vectorStyle!, p.attribution).addTo(m);
        base.current = [gl];
        glMap.current = (gl as unknown as { getMaplibreMap?: () => GlMap }).getMaplibreMap?.() ?? null;
        applyLabelLang();
      });
      return () => {
        cancelled = true;
      };
    }
    // Zoom past the provider's last level by scaling its sharpest tiles (no grey squares when zoomed in close).
    const main = L.tileLayer(p.url, {
      attribution: p.attribution,
      maxNativeZoom: p.maxZoom,
      maxZoom: MAX_ZOOM,
      subdomains: p.subdomains ?? 'abc',
      tileSize: p.tileSize ?? 256,
      zoomOffset: p.zoomOffset ?? 0,
      // Retina doubling loads 4x the tiles on phones for little visible gain on a moving map.
      detectRetina: false,
      updateWhenZooming: false,
      keepBuffer: 2,
      crossOrigin: true,
      className: p.dark ? 'tiles-dark' : '',
    }).addTo(m);
    main.bringToBack();
    // Street names and road lines over satellite imagery.
    const labels = (p.labels ?? []).map((url) =>
      L.tileLayer(url, {
        pane: 'labels',
        // grey-on-dark street names are hard to read: brighten them (CSS) on dark maps
        className: p.kind === 'satellite' ? '' : 'tiles-labels--bright',
        subdomains: p.subdomains ?? 'abc',
        maxNativeZoom: Math.min(p.maxZoom, 20),
        maxZoom: MAX_ZOOM,
        crossOrigin: true,
        updateWhenZooming: false,
        keepBuffer: 2,
      }).addTo(m),
    );
    base.current = [main, ...labels];
    // only a real change of map rebuilds it: each config refresh (every 10 minutes) brings a new provider object with the same map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.provider?.id, props.provider?.url, props.provider?.vectorStyle]);

  // Reports: keyed diff instead of clear-and-redraw, so realtime updates only touch what changed
  // (no flicker, no layout thrash with hundreds of markers).
  const drawn = useRef(new Map<string, { sig: string; layers: L.Layer[] }>());
  useEffect(() => {
    const items: [Report, boolean][] = [
      ...(props.reports ?? []).map((r): [Report, boolean] => [r, false]),
      ...(props.pendingReports ?? []).map((r): [Report, boolean] => [r, true]),
    ];
    const seen = new Set<string>();
    for (const [r, pending] of items) {
      const focused = r.id === props.focusReportId;
      const sig = `${r.updatedAt}|${r.status}|${pending}|${focused}|${r.lat},${r.lng}`;
      seen.add(r.id);
      const prev = drawn.current.get(r.id);
      if (prev?.sig === sig) continue;
      prev?.layers.forEach((l) => l.remove());
      const group = pending ? layers.current.pending : layers.current.reports;
      const out: L.Layer[] = [];
      if (r.line && r.line.length >= 2) {
        const color = pending ? '#94a3b8' : TYPE_COLOR[r.type];
        // the whole stretch is tappable (not only the pin): opens the report instead of the road card underneath
        const open = (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          cb.current.onReportClick?.(r);
        };
        if (!pending)
          out.push(L.polyline(r.line, { color, weight: 14, opacity: 0.35, lineCap: 'round', bubblingMouseEvents: false }).on('click', open).addTo(group));
        out.push(L.polyline(r.line, { color, weight: 3, opacity: 0.95, dashArray: pending ? '2 6' : '6 7', bubblingMouseEvents: false }).on('click', open).addTo(group));
      }
      out.push(
        L.marker([r.lat, r.lng], { icon: reportIcon(r, pending, focused), riseOnHover: true, keyboard: true, title: r.title })
          .on('click', () => cb.current.onReportClick?.(r))
          .addTo(group),
      );
      drawn.current.set(r.id, { sig, layers: out });
    }
    for (const [id, v] of drawn.current) {
      if (seen.has(id)) continue;
      v.layers.forEach((l) => l.remove());
      drawn.current.delete(id);
    }
  }, [props.reports, props.pendingReports, props.focusReportId]);
  useEffect(() => {
    const g = layers.current.cameras;
    g.clearLayers();
    for (const c of props.cameras ?? [])
      L.marker([c.lat, c.lng], { icon: cameraIcon(c), keyboard: false, interactive: false })
        .addTo(g);
  }, [props.cameras]);

  // Public transport: bus routes thin and light (many overlap), metro thick with a white casing, stations as rings.
  // Click (not hover) opens a popup: hover hit-testing 170 canvas lines on every mouse move was a source of lag.
  const picked = useRef<L.Polyline | null>(null);
  useEffect(() => {
    const g = layers.current.transit;
    g.clearLayers();
    picked.current = null;
    const tr = props.transit;
    if (!tr) return;
    const lb = cb.current.labels;
    const info = (l: TransitLine) =>
      `<div class="mpop"><b class="mpop__ref" style="--c:${esc(l.colour || (l.mode === 'bus' ? '#0284c7' : '#c026d3'))}">${esc(l.ref || '•')}</b>` +
      `<b>${esc(l.name)}</b>` +
      (l.status && lb?.[l.status] ? `<small class="mpop__status mpop__status--${l.status}">${esc(lb[l.status]!)}</small>` : '') +
      (l.from || l.to ? `<small>${esc(l.from ?? '?')} → ${esc(l.to ?? '?')}</small>` : '') +
      `<small class="muted">${esc(lb?.line ?? '')}</small></div>`;
    const select = (line: L.Polyline, l: TransitLine, at: L.LatLng) => {
      picked.current?.setStyle({ weight: 2.5, opacity: 0.45 });
      if (l.mode === 'bus') {
        line.setStyle({ weight: 5, opacity: 0.95 });
        line.bringToFront();
        picked.current = line;
      }
      L.popup({ autoPanPadding: [24, 24], className: 'mpop-wrap' })
        .setLatLng(at)
        .setContent(info(l))
        .on('remove', () => {
          if (picked.current !== line) return;
          line.setStyle({ weight: 2.5, opacity: 0.45 });
          picked.current = null;
        })
        .openOn(map.current!);
    };
    for (const l of tr.lines.filter((x) => x.mode === 'bus')) {
      const line = L.polyline(l.segs, { color: '#0284c7', weight: 2.5, opacity: 0.45, smoothFactor: 1.5, pane: 'transit', bubblingMouseEvents: false });
      line.on('click', (e) => select(line, l, (e as L.LeafletMouseEvent).latlng)).addTo(g);
    }
    // metro by the status of its project, in the colours of the progress panel (clear of the traffic colours):
    // running = solid with a white casing; being built = dashes over a pale band of the same colour; planned = dots
    for (const l of tr.lines.filter((x) => x.mode !== 'bus')) {
      const colour = l.colour || (l.mode === 'rail' ? '#64748b' : '#c026d3');
      let line: L.Polyline;
      if (l.status === 'planned' || l.status === 'preparing') {
        line = L.polyline(l.segs, { color: colour, weight: 3.5, opacity: 0.85, dashArray: '1 8', lineCap: 'round', pane: 'transit', bubblingMouseEvents: false });
      } else if (l.status === 'construction') {
        L.polyline(l.segs, { color: '#ffffff', weight: 10, opacity: 0.9, interactive: false, pane: 'transit' }).addTo(g);
        L.polyline(l.segs, { color: colour, weight: 6, opacity: 0.3, interactive: false, pane: 'transit' }).addTo(g);
        line = L.polyline(l.segs, { color: colour, weight: 6, opacity: 1, dashArray: '10 8', lineCap: 'butt', pane: 'transit', bubblingMouseEvents: false });
      } else {
        L.polyline(l.segs, { color: '#ffffff', weight: 9, opacity: 0.9, interactive: false, pane: 'transit' }).addTo(g);
        line = L.polyline(l.segs, { color: colour, weight: 5, opacity: 1, pane: 'transit', bubblingMouseEvents: false });
      }
      line.on('click', (e) => select(line, l, (e as L.LeafletMouseEvent).latlng)).addTo(g);
    }
    for (const st of tr.stops) {
      L.marker([st.lat, st.lng], { icon: stopIcon(st.mode), keyboard: false, title: st.name, bubblingMouseEvents: false })
        .bindPopup(() => stopPopup(st, cb.current.labels?.station ?? ''), { className: 'mpop-wrap' })
        .addTo(g);
    }
  }, [props.transit]);

  // Bus stops in view: small blue discs (canvas, cheap), popup with the routes calling there.
  useEffect(() => {
    const g = layers.current.stops;
    g.clearLayers();
    for (const st of props.busStops ?? []) {
      if (st.mode !== 'bus') continue; // stations come with the metro layer
      L.marker([st.lat, st.lng], { icon: stopIcon('bus'), keyboard: false, title: st.name, bubblingMouseEvents: false })
        .bindPopup(() => stopPopup(st, cb.current.labels?.stop ?? ''), { className: 'mpop-wrap' })
        .addTo(g);
    }
  }, [props.busStops]);

  // The city's traffic cameras: one canvas of stamped icons, so hundreds in view stay cheap; smaller while a whole district is in
  // view, full size from neighbourhood zoom.
  useEffect(() => {
    const g = layers.current.cityCams;
    const m = map.current;
    const cams = props.cityCameras?.cameras;
    if (!cams || !m) return;
    const renderer = L.canvas({ pane: 'cityCams' });
    let z = -1;
    const draw = () => {
      const now = Math.round(m.getZoom());
      if (now === z) return;
      z = now;
      g.clearLayers();
      shownCams.current = thinCityCams(m, cams, z);
      const radius = (z >= CITY_CAM_BIG_ZOOM ? CITY_CAM_SIZE.big : CITY_CAM_SIZE.small) / 2;
      for (const c of shownCams.current) new CityCamMark([c.lat, c.lng], { renderer, interactive: false, radius }).addTo(g);
    };
    draw();
    m.on('zoomend', draw);
    return () => {
      m.off('zoomend', draw);
      shownCams.current = [];
      g.clearLayers();
      m.removeLayer(renderer);
    };
  }, [props.cityCameras]);

  // Speed-limit signs (street zoom): a red-ringed sign with the number, popup with the road.
  useEffect(() => {
    const g = layers.current.signs;
    g.clearLayers();
    for (const s of props.speedSigns ?? []) {
      L.marker([s.lat, s.lng], { icon: signIcon(s.limit), keyboard: false, bubblingMouseEvents: false })
        .bindPopup(() => {
          const lb = cb.current.labels;
          return `<div class="mpop"><span class="sign sign--lg"><b>${s.limit}</b></span><b>${esc((lb?.limit ?? '{n} km/h').replace('{n}', String(s.limit)))}</b>${s.road ? `<span>${esc(s.road)}</span>` : ''}<small class="muted">${esc(lb?.source ?? '')}</small></div>`;
        }, { className: 'mpop-wrap' })
        .addTo(g);
    }
  }, [props.speedSigns]);

    // Live traffic density
  useEffect(() => {
    const g = layers.current.heat;
    g.clearLayers();
    if (props.showHeat === false) return;
    for (const c of props.heat ?? []) {
      L.circle([c.lat, c.lng], {
        radius: 90 + Math.min(c.count, 20) * 6,
        stroke: false,
        fillColor: heatColor(c),
        fillOpacity: 0.28,
        interactive: false,
      }).addTo(g);
    }
  }, [props.heat, props.showHeat]);

  // Third-party live traffic overlays (Google / TomTom), transparent tiles above the base map.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    overlayLayers.current.forEach((l) => l.remove());
    overlayLayers.current = (props.overlays ?? []).map((o) =>
      L.tileLayer(o.url, {
        pane: 'overlay',
        attribution: o.attribution,
        maxNativeZoom: Math.min(o.maxZoom, 20),
        maxZoom: MAX_ZOOM,
        opacity: o.opacity ?? 1,
        crossOrigin: true,
        // phones load these tiles once the map stops, not in the middle of a pinch
        updateWhenIdle: COARSE,
        updateWhenZooming: false,
        keepBuffer: COARSE ? 1 : 2,
      }).addTo(m),
    );
  }, [props.overlays]);

  // Usual colours for this hour: one multi-line per colour (thousands of roads = 3 canvas paths, not thousands of
  // layers), redrawn only when the prediction changes – never on every live update.
  useEffect(() => {
    const g = layers.current.predicted;
    g.clearLayers();
    const byLevel: [number, number][][][] = [[], [], []];
    for (const f of props.predicted ?? []) byLevel[f.l]?.push(f.p);
    byLevel.forEach((lines, l) => {
      if (lines.length)
        L.polyline(lines, { color: FLOW_COLORS[l], weight: l ? 3.5 : 2.5, opacity: l ? 0.7 : 0.5, lineCap: 'round', lineJoin: 'round', smoothFactor: 1.5, interactive: false, pane: 'overlay' }).addTo(g);
    });
    // live measurements stay on top of the usual colours
    layers.current.flow.eachLayer((l) => (l as L.Path).bringToFront());
  }, [props.predicted]);

  // Roads coloured from live GPS: a light casing keeps green/yellow/red readable on any base map.
  // Live frames arrive every few seconds: a frame equal to the one on screen is skipped, and a new one waits until the
  // user stops zooming or panning (redrawing thousands of roads mid-gesture was the zoom stutter on phones).
  const flowShown = useRef('');
  useEffect(() => {
    const m = map.current;
    const segs = props.flow ?? [];
    // levels of every road + where a sample of them start: same picture = same signature
    let sig = String(segs.length);
    for (let i = 0; i < segs.length; i += 1) sig += i % 64 === 0 ? `${segs[i].l}${segs[i].p[0]?.[0]},${segs[i].p[0]?.[1]};` : segs[i].l;
    if (sig === flowShown.current) return;
    const draw = () => {
      flowShown.current = sig;
      const g = layers.current.flow;
      g.clearLayers();
      if (!segs.length) return;
      // casing first, then the colours, so neighbouring segments join into one continuous line
      L.polyline(segs.map((f) => f.p), { color: '#ffffff', weight: 9, opacity: 0.8, lineCap: 'round', lineJoin: 'round', smoothFactor: 2, interactive: false, pane: 'overlay' }).addTo(g);
      const byLevel: [number, number][][][] = [[], [], []];
      for (const f of segs) byLevel[f.l]?.push(f.p);
      byLevel.forEach((lines, l) => {
        if (lines.length) L.polyline(lines, { color: FLOW_COLORS[l], weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', smoothFactor: 2, interactive: false, pane: 'overlay' }).addTo(g);
      });
    };
    const moving = m && ((m as unknown as { _animatingZoom?: boolean })._animatingZoom || (m as unknown as { dragging?: { moving: () => boolean } }).dragging?.moving());
    if (!m || !moving) return draw();
    m.once('moveend', draw);
    return () => void m.off('moveend', draw);
  }, [props.flow]);

  // Routes: unselected alternatives first, selected on top with a casing for contrast on any basemap.
  useEffect(() => {
    const g = layers.current.routes;
    g.clearLayers();
    const routes = props.routes ?? [];
    const sel = props.selectedRoute ?? 0;
    routes.forEach((r, i) => {
      if (i === sel) return;
      L.polyline(r.geometry, { color: '#64748b', weight: 9, opacity: 0.25, lineCap: 'round', lineJoin: 'round' })
        .on('click', () => cb.current.onRouteClick?.(i))
        .addTo(g);
      L.polyline(r.geometry, { color: '#94a3b8', weight: 5, opacity: 0.9, lineCap: 'round', lineJoin: 'round' })
        .on('click', () => cb.current.onRouteClick?.(i))
        .addTo(g);
    });
    const r = routes[sel];
    if (r) {
      const w = props.navigating ? 9 : 7;
      L.polyline(r.geometry, { color: '#0f172a', weight: w + 5, opacity: 0.5, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(g);
      L.polyline(r.geometry, { color: '#1a56db', weight: w, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(g);
      // Traffic along the selected route: yellow / red stretches drawn over the blue line (green stays blue = clear).
      for (const run of r.traffic ?? []) {
        if (run.l === 0 || run.p.length < 2) continue;
        L.polyline(run.p, { color: FLOW_COLORS[run.l], weight: w, opacity: run.live ? 1 : 0.9, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(g);
      }
    }
  }, [props.routes, props.selectedRoute, props.navigating]);

  // Endpoints
  useEffect(() => {
    const g = layers.current.endpoints;
    g.clearLayers();
    if (props.from) L.marker([props.from.lat, props.from.lng], { icon: endpointIcon('from'), interactive: false }).addTo(g);
    if (props.to) L.marker([props.to.lat, props.to.lng], { icon: endpointIcon('to'), interactive: false }).addTo(g);
  }, [props.from, props.to]);

  // User position
  useEffect(() => {
    const g = layers.current.user;
    g.clearLayers();
    const u = props.user;
    if (!u) return;
    if (u.accuracy > 15 && u.accuracy < 500)
      L.circle([u.lat, u.lng], { radius: u.accuracy, color: '#2563eb', weight: 1, opacity: 0.4, fillOpacity: 0.08, interactive: false }).addTo(g);
    L.marker([u.lat, u.lng], { icon: userIcon(u.heading), interactive: false, zIndexOffset: 1000 }).addTo(g);
    if (props.follow && map.current) {
      map.current.panTo([u.lat, u.lng], { animate: true, duration: 0.5, noMoveStart: true });
      if (props.navigating && map.current.getZoom() < 17) map.current.setZoom(17.5);
    }
  }, [props.user, props.follow, props.navigating]);

  // Draft geometry (report location / drawn line in the editor)
  useEffect(() => {
    const g = layers.current.draft;
    g.clearLayers();
    const d = props.draft;
    if (!d) return;
    if (d.line.length >= 2) {
      L.polyline(d.line, { color: '#f59e0b', weight: 8, opacity: 0.3, lineCap: 'round', interactive: false }).addTo(g);
      L.polyline(d.line, { color: '#f59e0b', weight: 3, dashArray: '8 6', interactive: false }).addTo(g);
    }
    d.line.forEach((p) => L.circleMarker(p, { radius: 5, color: '#fff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1, interactive: false }).addTo(g));
    if (d.point) L.marker([d.point.lat, d.point.lng], { icon: L.divIcon({ className: '', html: '<div class="draft-pin"></div>', iconSize: [28, 28], iconAnchor: [14, 26] }) }).addTo(g);
  }, [props.draft]);

  return <div ref={el} className="map" role="application" aria-label="Map" />;
}));
