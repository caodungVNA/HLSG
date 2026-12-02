// The /info page as one self-contained HTML file: exports/hlsg-info.html.
//
// Run `npm run export:info` (web/): it builds dist/info-export with vite.info-export.config.ts, then this script folds
// everything into the page – the script and the stylesheet (fonts already inside it), the 3D views of Saigon, the app
// screenshots and the icons as data: addresses – and bakes in the live data the page would ask the API for (the group's
// content and the metro projects, from incident404.com), because a page opened from a file cannot call the API.
// Links to the map, Google Play and the privacy page stay absolute, so they work from anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(WEB, '..');
const DIST = path.join(WEB, 'dist', 'info-export');
const OUT = path.join(ROOT, 'exports', 'hlsg-info.html');
const LIVE = process.env.HLSG_LIVE || 'https://trackerrt.n1.tinhgon.xyz';

const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const dataUri = (rel) => `data:${MIME[path.extname(rel)]};base64,${fs.readFileSync(path.join(DIST, rel)).toString('base64')}`;

// every public file the page names by a relative path: './scenes/…', './app/…', './team/…', './favicon.svg', './favicon-32.png'
const files = [
  ...fs.readdirSync(path.join(DIST, 'scenes')).map((f) => `scenes/${f}`),
  ...fs.readdirSync(path.join(DIST, 'team')).map((f) => `team/${f}`),
  ...fs.readdirSync(path.join(DIST, 'app')).map((f) => `app/${f}`),
  'favicon.svg',
  'favicon-32.png',
].filter((f) => MIME[path.extname(f)]);
const uris = new Map(files.map((f) => [`./${f}`, dataUri(f)]));
const inlineFiles = (text) => {
  for (const [rel, uri] of uris) text = text.split(rel).join(uri);
  return text;
};

let html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
// cache-busting queries (?v=…) mean nothing on a data: address
html = html.replace(/(\.\/favicon[^"?]*)\?v=\w+/g, '$1');
// the preloads of the first view point at files that are now inside the page
html = html.replace(/\s*<!--[^>]*pre-rendered[^>]*-->/g, '').replace(/\s*<link rel="preload" as="image"[^>]*>/g, '');

// the stylesheet and the script, inline (a closing script tag inside the code would end the element early)
const take = (re, what) => {
  const m = html.match(re);
  if (!m) throw new Error(`export: no ${what} in dist/info-export/index.html`);
  return m;
};
const css = take(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/, 'stylesheet');
html = html.replace(css[0], () => `<style>${inlineFiles(fs.readFileSync(path.join(DIST, css[1]), 'utf8'))}</style>`);
const js = take(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/, 'script');
const code = inlineFiles(fs.readFileSync(path.join(DIST, js[1]), 'utf8')).replace(/<\/script/gi, '<\\/script');
html = html.replace(js[0], () => `<script type="module">${code}</script>`);
const theme = take(/<script src="\.\/theme\.js"><\/script>/, 'theme script');
html = html.replace(theme[0], () => `<script>${fs.readFileSync(path.join(DIST, 'theme.js'), 'utf8')}</script>`);
html = inlineFiles(html);

// the live data, taken now
const get = async (p) => {
  try {
    const r = await fetch(LIVE + p, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
// --template: for the server, which bakes in the saved content when a moderator downloads the page (no network here)
const TEMPLATE = process.argv.includes('--template');
const [group, metro] = TEMPLATE ? [null, null] : await Promise.all([get('/api/group'), get('/api/metro/projects')]);
if (!TEMPLATE && (!group || !metro)) console.warn(`export: ${LIVE} did not answer – the file shows the built-in group text and no metro list`);
const snapshot = { at: new Date().toISOString(), group: group?.content ?? null, metro: metro?.projects ?? [] };
// the photos in the saved content, inside the file: the group's own (./team/…) and those uploaded through /mod
let snapJson = inlineFiles(JSON.stringify(snapshot));
for (const url of new Set(snapJson.match(/\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp)/g) ?? [])) {
  try {
    const r = await fetch(LIVE + url, { signal: AbortSignal.timeout(15000) });
    if (r.ok) snapJson = snapJson.split(url).join(`data:${r.headers.get('content-type') || 'image/jpeg'};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`);
  } catch {
    console.warn(`export: ${url} could not be fetched`);
  }
}
const snap = `<script>window.__HLSG_SNAPSHOT__=${snapJson.replace(/</g, '\\u003c')};</script>`;
html = html.replace('<script type="module">', () => `${TEMPLATE ? '<!--HLSG_SNAPSHOT-->' : snap}\n    <script type="module">`);

const left = html.match(/(?:src|href)="\.\/[^"]+"/g);
if (left) throw new Error(`export: still pointing at local files: ${left.join(', ')}`);
if (TEMPLATE) {
  const tpl = path.join(WEB, 'dist', 'info-export.tpl.html');
  fs.writeFileSync(tpl, html);
  fs.rmSync(DIST, { recursive: true, force: true }); // the loose pieces are inside the file now; none of it needs deploying
  console.log(`${path.relative(ROOT, tpl)}: ${(html.length / 1048576).toFixed(2)} MB (template)`);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log(`${path.relative(ROOT, OUT)}: ${(html.length / 1048576).toFixed(2)} MB, data of ${snapshot.at}`);
}
