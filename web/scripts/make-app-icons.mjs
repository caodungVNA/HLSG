// Renders the PNG icons and iPhone launch screens of the installable web app (iOS needs PNGs: no SVG home-screen icons,
// and without launch images a home-screen app opens on a white screen). Uses the installed Chrome in headless mode.
// usage: node web/scripts/make-app-icons.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(WEB, 'public', 'ios');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const BG = '#0b1220';
// the TrackerRT mark (same as icon.svg) without its own rounded corners: iOS and Android round the icon themselves
const mark = (size, viewBox = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">
  <path d="M18 46 C 24 30, 40 34, 46 18" fill="none" stroke="#ffb020" stroke-width="6" stroke-linecap="round"/>
  <path d="M18 46 C 24 30, 40 34, 46 18" fill="none" stroke="${BG}" stroke-width="1.6" stroke-dasharray="3 4" stroke-linecap="round"/>
  <circle cx="46" cy="18" r="6" fill="#2ee6a6"/>
  <circle cx="18" cy="46" r="4" fill="#fff"/>
</svg>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trt-icons-'));
function render(name, w, h, body, dir = OUT) {
  const html = path.join(tmp, `${name}.html`);
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${BG}}
    .c{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(h * 0.02)}px;
    font-family:"Segoe UI",Arial,sans-serif;color:#fff}</style></head><body><div class="c">${body}</div></body></html>`,
  );
  const png = path.join(dir, `${name}.png`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${png}`, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
  console.log(name, `${w}x${h}`, `${Math.round(fs.statSync(png).size / 1024)} KB`);
}

// icons: the mark fills ~80% (Apple), maskable keeps it inside the 80% safe zone with a little extra margin
// home-screen icons: zoom in on the mark (it only spans the middle of the 64 x 64 artwork)
const ICON = '10 8 44 48';
render('apple-touch-icon', 180, 180, mark(150, ICON));
render('icon-192', 192, 192, mark(160, ICON));
render('icon-512', 512, 512, mark(430, ICON));
render('icon-maskable-512', 512, 512, mark(330));

// iPhone launch screens (portrait, device pixels): logo + name on the app background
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
  render(name, w, h, `${mark(Math.round(w * 0.28))}<div style="font-size:${Math.round(w * 0.075)}px;font-weight:700;letter-spacing:.5px">TrackerRT</div>`);
  links.push(
    `    <link rel="apple-touch-startup-image" href="/ios/${name}.png" media="(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`,
  );
}
// link preview (Zalo, Messenger, Facebook, iMessage, Telegram…): 1200 x 630, the logo and name kept inside the middle
// 520 x 520 so apps that crop to a square or a small thumbnail still show the whole logo
render(
  'og-image',
  1200,
  630,
  `${mark(300, ICON)}<div style="font-size:64px;font-weight:700;letter-spacing:.5px">TrackerRT</div>`,
  path.join(WEB, 'public'),
);

// the <link> tags index.html needs (already there; printed in case the list of sizes changes)
console.log('\n' + links.join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
