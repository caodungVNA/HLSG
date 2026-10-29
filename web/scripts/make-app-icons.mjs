// Renders every raster form of the HLSG (Hết Lạc Sài Gòn) logo with the installed Chrome in headless mode:
// iPhone home-screen icons and launch screens (iOS needs PNGs) and the Android app icon sources.
// usage: node web/scripts/make-app-icons.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markBody } from './hlsg-mark.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(WEB, '..');
const OUT = path.join(WEB, 'public', 'ios');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const PAPER = '#faf4ec'; // warm paper tile
const CORAL = '#f0533c'; // the one accent
const INK = '#1c1c1e'; // text on the paper launch screens
const MUTED = '#6e6e73';

// The mark (web/scripts/hlsg-mark.mjs): a hand-drawn S lifted by five sketched people.
const mark = () => markBody();
/** Square tile; `radius` 0 for icons the OS rounds itself (iOS, Android launchers). */
const tile = (size, radius = 0, viewBox = '-7 -7 78 78') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${radius ? '' : `<rect x="-20" y="-20" width="104" height="104" fill="${PAPER}"/>`}<rect x="-7" y="-7" width="78" height="78" rx="${radius}" fill="${PAPER}"/>${mark(PAPER)}</svg>`;
/** The route alone on a transparent canvas (Android adaptive-icon foreground); the start ring stays hollow. */
const markOnly = (size, viewBox = '-7 -7 78 78') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${mark('none')}</svg>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-icons-'));
function render(file, w, h, body, bg = PAPER) {
  const html = path.join(tmp, `${path.basename(file)}.html`);
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg}}
    .c{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(h * 0.022)}px;
    font-family:"Segoe UI",Arial,sans-serif;color:${INK};text-align:center}</style></head><body><div class="c">${body}</div></body></html>`,
  );
  const args = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${file}`];
  if (bg === 'transparent') args.push('--default-background-color=00000000');
  execFileSync(CHROME, [...args, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
  console.log(path.relative(ROOT, file), `${w}x${h}`, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}

// home-screen icons: full-bleed tile (iOS and Android round the corners themselves); maskable keeps the mark in the
// central 80% safe zone
render(path.join(OUT, 'apple-touch-icon.png'), 180, 180, tile(180), PAPER);
render(path.join(OUT, 'icon-192.png'), 192, 192, tile(192), PAPER);
render(path.join(OUT, 'icon-512.png'), 512, 512, tile(512), PAPER);
render(path.join(OUT, 'icon-maskable-512.png'), 512, 512, tile(512, 0, '-14 -14 92 92'), PAPER);

// Android app (flutter_launcher_icons): full icon + adaptive foreground with the mark inside the 66% safe circle
const APP_ASSETS = path.join(ROOT, 'app', 'assets');
render(path.join(APP_ASSETS, 'icon.png'), 1024, 1024, tile(1024), PAPER);
render(path.join(APP_ASSETS, 'icon-foreground.png'), 1024, 1024, markOnly(1024, '-20 -20 104 104'), 'transparent');

const word = (px, sub) =>
  `<div style="font-size:${px}px;font-weight:900;letter-spacing:.02em;line-height:1.05;color:${INK}">HLSG</div>` +
  `<div style="font-size:${Math.round(px * 0.36)}px;font-weight:600;color:${MUTED};letter-spacing:.01em">${sub}</div>`;

// iPhone launch screens (portrait, device pixels): logo tile + name on the app background
const SCREENS = [
  [750, 1334, 375, 667, 2], // iPhone SE / 8
  [828, 1792, 414, 896, 2], // iPhone 11 / XR
  [1125, 2436, 375, 812, 3], // iPhone X / XS / 11 Pro / 12-13 mini
  [1242, 2688, 414, 896, 3], // iPhone XS Max / 11 Pro Max
  [1170, 2532, 390, 844, 3], // iPhone 12 / 13 / 14
  [1284, 2778, 428, 926, 3], // iPhone 12-13 Pro Max / 14 Plus
  [1179, 2556, 393, 852, 3], // iPhone 14 Pro / 15 / 16
  [1290, 2796, 430, 932, 3], // iPhone 14 Pro Max / 15 Plus / 16 Plus
  [1206, 2622, 402, 874, 3], // iPhone 16 Pro
  [1320, 2868, 440, 956, 3], // iPhone 16 Pro Max
];
const links = [];
for (const [w, h, cw, ch, dpr] of SCREENS) {
  const name = `launch-${w}x${h}`;
  render(path.join(OUT, `${name}.png`), w, h, `${tile(Math.round(w * 0.3), 14)}<div style="height:${Math.round(h * 0.01)}px"></div>${word(Math.round(w * 0.085), 'Hết Lạc Sài Gòn')}`);
  links.push(
    `    <link rel="apple-touch-startup-image" href="/ios/${name}.png" media="(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`,
  );
}

// the link-preview image (og-image.png) has its own script: web/scripts/make-og-image.mjs

// the <link> tags index.html needs (already there; printed in case the list of sizes changes)
console.log('\n' + links.join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
