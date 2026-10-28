// Renders every raster form of the HLSG (Hết Lạc Sài Gòn) logo with the installed Chrome in headless mode:
// iPhone home-screen icons and launch screens (iOS needs PNGs), the link-preview image, and the Android app icon sources.
// usage: node web/scripts/make-app-icons.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(WEB, '..');
const OUT = path.join(WEB, 'public', 'ios');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const INK = '#0a0e1a'; // Saigon night
const AMBER = '#141836'; // night sky behind the glowing road
const MINT = '#2ee6a6';

// The mark: the "S" of Sài Gòn as a glowing road (neon pink → orange → gold) with white lane marks, on a night sky.
const ROAD = 'M44 15 H27 A9 9 0 0 0 27 33 H37 A9 9 0 0 1 37 51 H20';
const defs = (bg = true) =>
  `<defs>${bg ? '<linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1f4b"/><stop offset="1" stop-color="#0a0e1a"/></linearGradient>' : ''}<linearGradient id="road" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ff2e7e"/><stop offset=".5" stop-color="#ff6a2b"/><stop offset="1" stop-color="#ffc23d"/></linearGradient></defs>`;
const pin = `<path d="${ROAD}" fill="none" stroke="url(#road)" stroke-width="9" stroke-linecap="round"/><path d="${ROAD}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.5 3.5" stroke-linecap="round" opacity=".9"/>`;
/** Square tile; `radius` 0 for icons the OS rounds itself (iOS, Android launchers). */
const tile = (size, radius = 0, viewBox = '0 0 64 64') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${defs()}${radius ? '' : '<rect x="-20" y="-20" width="104" height="104" fill="url(#sky)"/>'}<rect width="64" height="64" rx="${radius}" fill="url(#sky)"/>${pin}</svg>`;
/** The road alone on a transparent canvas (Android adaptive-icon foreground). */
const pinOnly = (size, viewBox = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${defs(false)}${pin}</svg>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-icons-'));
function render(file, w, h, body, bg = INK) {
  const html = path.join(tmp, `${path.basename(file)}.html`);
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg}}
    .c{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(h * 0.022)}px;
    font-family:"Segoe UI",Arial,sans-serif;color:#fff;text-align:center}</style></head><body><div class="c">${body}</div></body></html>`,
  );
  const args = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${file}`];
  if (bg === 'transparent') args.push('--default-background-color=00000000');
  execFileSync(CHROME, [...args, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
  console.log(path.relative(ROOT, file), `${w}x${h}`, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}

// home-screen icons: full-bleed tile (iOS and Android round the corners themselves); maskable keeps the pin in the
// central 80% safe zone
render(path.join(OUT, 'apple-touch-icon.png'), 180, 180, tile(180), AMBER);
render(path.join(OUT, 'icon-192.png'), 192, 192, tile(192), AMBER);
render(path.join(OUT, 'icon-512.png'), 512, 512, tile(512), AMBER);
render(path.join(OUT, 'icon-maskable-512.png'), 512, 512, tile(512, 0, '-6 -6 76 76'), AMBER);

// Android app (flutter_launcher_icons): full icon + adaptive foreground with the pin inside the 66% safe circle
const APP_ASSETS = path.join(ROOT, 'app', 'assets');
render(path.join(APP_ASSETS, 'icon.png'), 1024, 1024, tile(1024), AMBER);
render(path.join(APP_ASSETS, 'icon-foreground.png'), 1024, 1024, pinOnly(1024, '-20 -20 104 104'), 'transparent');

const word = (px, sub) =>
  `<div style="font-size:${px}px;font-weight:900;letter-spacing:.02em;line-height:1.05;color:#ffffff">HLSG</div>` +
  `<div style="font-size:${Math.round(px * 0.36)}px;font-weight:600;color:#c9d3e3;letter-spacing:.01em">${sub}</div>`;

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

// link preview (Zalo, Messenger, Facebook, iMessage, Telegram…): 1200 x 630, logo and name inside the middle 520 x 520
// so apps that crop to a square or a small thumbnail still show the whole logo
render(path.join(WEB, 'public', 'og-image.png'), 1200, 630, `${tile(260, 14)}<div style="height:8px"></div>${word(72, 'Hết Lạc Sài Gòn · Bản đồ số TP. HCM')}`);

// the <link> tags index.html needs (already there; printed in case the list of sizes changes)
console.log('\n' + links.join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
