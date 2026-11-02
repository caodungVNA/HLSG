// Pre-renders the /info opening: four views of Saigon at night as a 3D map (MapLibre on OpenFreeMap tiles, buildings
// extruded, metro lines baked in), each for a landscape and a portrait screen, waiting until every tile is drawn. Writes
// web/info/public/scenes/<scene>-<land|port>.webp and web/src/info/scenes.json with what the page animates on top, in the
// pixels of each image: the HLSG route and its two alternatives, metro line 1 (trains run along it) and its stations,
// the stretch of line 2 being built and its works, and the place labels. The page then only scales and fades images
// (60 fps on any phone) – no map at run time.
// usage: node web/scripts/render-info-scenes.mjs   (needs Chrome; tiles load over the network)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_IMG = path.join(WEB, 'info', 'public', 'scenes');
const OUT_JSON = path.join(WEB, 'src', 'info', 'scenes.json');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CDP_PORT ?? 9871);
const city = JSON.parse(fs.readFileSync(path.join(WEB, 'src', 'info', 'city.json'), 'utf8'));

// the colours of the metro progress panel and the maps (server/src/metro-projects.ts)
const L1 = '#c026d3';
const L2 = '#8b5cf6'; // line 2's violet (#6d28d9), lightened to read on the night map
const SIZES = { land: [1600, 1000], port: [900, 1600] };
// camera per scene; portrait views pull back a little so the same streets fit the narrow frame
const SCENES = [
  { id: 'ben-thanh', c: [106.6985, 10.7722], z: 15.7, p: 62, b: -28, labels: [['bt', [106.698, 10.7725]]] },
  {
    id: 'route',
    c: [106.7085, 10.7835],
    z: 14.5,
    p: 56,
    b: 18,
    labels: [
      ['bt', [106.698, 10.7725]],
      ['lm', [106.7218, 10.795]],
    ],
  },
  { id: 'works', c: [106.652, 10.7935], z: 14.3, p: 56, b: -35, labels: [['works', [106.64143, 10.79928]]] },
  {
    id: 'city',
    c: [106.7, 10.8],
    z: 12.2,
    p: 44,
    b: 5,
    labels: [
      ['bt', [106.698, 10.7725]],
      ['lm', [106.7218, 10.795]],
      ['st', [106.8141, 10.8796]],
    ],
  },
];
const WORKS = [
  [106.63217, 10.81549],
  [106.64143, 10.79928],
  [106.66668, 10.78577],
];

const STYLE = {
  version: 8,
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    metro: {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: city.metro.map((m) => ({
          type: 'Feature',
          properties: { ref: m.ref },
          geometry: { type: 'LineString', coordinates: m.g },
        })),
      },
    },
    stations: {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: city.stops.map((s) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: s.p } })),
      },
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#080a0d' } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0c1c2a' } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#0b1511' } },
    {
      id: 'minor',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary', 'street']]],
      paint: { 'line-color': '#171d25', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.3, 16, 3] },
    },
    {
      id: 'major',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'trunk', 'motorway']]],
      paint: { 'line-color': '#27303c', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 16, 7] },
    },
    {
      id: 'bld',
      type: 'fill-extrusion',
      source: 'omt',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 8],
          0,
          '#131820',
          40,
          '#1b2230',
          150,
          '#2c3a4e',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.94,
      },
    },
    {
      id: 'metro-glow',
      type: 'line',
      source: 'metro',
      paint: { 'line-color': ['match', ['get', 'ref'], 'L1', L1, L2], 'line-width': 9, 'line-blur': 6, 'line-opacity': 0.4 },
    },
    // line 1 runs (solid); line 2 is being built (dashes over a pale band, as on the maps)
    {
      id: 'metro',
      type: 'line',
      source: 'metro',
      filter: ['==', ['get', 'ref'], 'L1'],
      paint: { 'line-color': L1, 'line-width': 2.6 },
      layout: { 'line-cap': 'round', 'line-join': 'round' },
    },
    {
      id: 'metro-2-band',
      type: 'line',
      source: 'metro',
      filter: ['==', ['get', 'ref'], 'L2'],
      paint: { 'line-color': L2, 'line-width': 4, 'line-opacity': 0.35 },
    },
    {
      id: 'metro-2',
      type: 'line',
      source: 'metro',
      filter: ['==', ['get', 'ref'], 'L2'],
      paint: { 'line-color': L2, 'line-width': 3, 'line-dasharray': [2.2, 1.6] },
    },
    {
      id: 'stations',
      type: 'circle',
      source: 'stations',
      paint: { 'circle-radius': 3.4, 'circle-color': '#0b0d10', 'circle-stroke-color': '#f4f1ea', 'circle-stroke-width': 1.6 },
    },
  ],
};

const page = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/ml/maplibre-gl.css">
<style>html,body,#m{margin:0;width:100%;height:100%;background:#080a0d;overflow:hidden}</style></head><body><div id="m"></div>
<script type="module">
import * as ml from '/ml/maplibre-gl.mjs';
ml.setWorkerUrl('/ml/maplibre-gl-worker.mjs');
const style = ${JSON.stringify(STYLE)};
const map = new ml.Map({ container: 'm', style, center: [106.7, 10.78], zoom: 13, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: 1 });
window.ready = new Promise((r) => map.once('load', r));
const proj = (c) => { const p = map.project(c); return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; };
const d = (g) => g.map((c, i) => (i ? 'L' : 'M') + proj(c).join(' ')).join('');
window.scene = (s) => new Promise((res) => {
  map.jumpTo({ center: s.c, zoom: s.z, pitch: s.p, bearing: s.b });
  map.once('idle', () => setTimeout(() => res({
    routes: ${JSON.stringify(city.routes.map((r) => r.g))}.map(d),
    l1: d(${JSON.stringify(city.metro[0].g)}),
    // line 2's stretch being built (Tham Lương – Bến Thành; the Thủ Thiêm extension east of Bến Thành is a later phase)
    l2: d(${JSON.stringify(city.metro[1].g.filter(([lng]) => lng <= 106.699))}),
    stations: ${JSON.stringify(city.stops.map((st) => st.p))}.map(proj),
    works: ${JSON.stringify(WORKS)}.map(proj),
    labels: s.labels.map(([k, c]) => [k, proj(c)]),
  }), 400));
});
</script></body></html>`;

// a tiny local server: the page and MapLibre's files (module worker needs http, not file://)
const ML = path.join(WEB, 'node_modules', 'maplibre-gl', 'dist');
const server = http
  .createServer((req, res) => {
    if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(page);
    const f = path.join(ML, decodeURIComponent(req.url.replace(/^\/ml\//, '')));
    if (!f.startsWith(ML) || !fs.existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : 'text/javascript' }).end(fs.readFileSync(f));
  })
  .listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'scenes-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${prof}`,
    '--enable-webgl',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 60; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const j = JSON.parse(m.data);
  if (j.method === 'Runtime.exceptionThrown') console.error('page:', j.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (j.method === 'Runtime.consoleAPICalled' && j.params.type === 'error')
    console.error(
      'page:',
      j.params.args
        .map((a) => a.value ?? a.description)
        .join(' ')
        .slice(0, 300),
    );
  if (j.id && pending.has(j.id)) {
    pending.get(j.id)(j);
    pending.delete(j.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = ++seq;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (!r.result || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error ?? r.result.exceptionDetails).slice(0, 600));
  return r.result.result.value;
};

await send('Runtime.enable');
fs.mkdirSync(OUT_IMG, { recursive: true });
const out = { sizes: SIZES, scenes: [] };
for (const [kind, [w, h]] of Object.entries(SIZES)) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(1500);
  await evaluate('window.ready.then(() => 1)');
  for (const s of SCENES) {
    const cam = kind === 'port' ? { ...s, z: s.z - 0.55 } : s;
    const o = await evaluate(`window.scene(${JSON.stringify(cam)})`);
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 72 });
    const file = `${s.id}-${kind}.webp`;
    fs.writeFileSync(path.join(OUT_IMG, file), Buffer.from(shot.result.data, 'base64'));
    let sc = out.scenes.find((x) => x.id === s.id);
    if (!sc) out.scenes.push((sc = { id: s.id }));
    sc[kind] = { img: `./scenes/${file}`, ...o };
    console.log(file, `${Math.round(fs.statSync(path.join(OUT_IMG, file)).size / 1024)} KB`);
  }
}
fs.writeFileSync(OUT_JSON, JSON.stringify(out) + '\n');
console.log(path.relative(WEB, OUT_JSON), `${Math.round(fs.statSync(OUT_JSON).size / 1024)} KB`);
ws.close();
chrome.kill();
server.close();
process.exit(0);
