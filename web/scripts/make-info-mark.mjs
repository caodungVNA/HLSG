// Bakes the picture beside the /info numbers: the first 3D view of Saigon (scenes/ben-thanh-land.webp) brightened, cut in
// the silhouette of the HLSG mark (Bến Thành clock tower and gates) with a coral glow along its edge, on a transparent
// ground. Pre-rendered so the page shows one image instead of a CSS mask and two blur filters (expensive to draw while
// scrolling); the page also uses a 720 px copy (scenes/mark-720.webp) on screens that do not need the full size.
// usage: node web/scripts/make-info-mark.mjs   (after render-info-scenes.mjs)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(WEB, 'info', 'public', 'scenes', 'mark.webp');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SRC = `file:///${path.join(WEB, 'info', 'public', 'scenes', 'ben-thanh-land.webp').split(path.sep).join('/')}`;
// the silhouette (64-grid HLSG mark): clock ring, gate and windows cut out
const D =
  'M5 52V35.5H3.5V32.5H21V19H19V14.5H26.5V9H30.5V5H33.5V9H37.5V14.5H45V19H43V32.5H60.5V35.5H59V52Z M37.6 26.2a5.6 5.6 0 1 1-11.2 0a5.6 5.6 0 1 1 11.2 0Z M36.2 26.2a4.2 4.2 0 1 1-8.4 0a4.2 4.2 0 1 1 8.4 0Z M26.5 52V47A5.5 5.5 0 0 1 37.5 47V52Z M9.5 47V43.25A2.75 2.75 0 0 1 15 43.25V47Z M49 47V43.25A2.75 2.75 0 0 1 54.5 43.25V47Z';
const mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='2 4 60 52'><path fill-rule='evenodd' d='${D}'/></svg>`)}")`;
const W = 1200;
const H = 1040; // 60:52, the silhouette's box
const PAD = 80; // room for the glow
const html = `<!doctype html><html><head><style>
html,body{margin:0;width:${W + 2 * PAD}px;height:${H + 2 * PAD}px;background:transparent;overflow:hidden}
.art{position:absolute;left:${PAD}px;top:${PAD}px;width:${W}px;height:${H}px;filter:drop-shadow(0 0 2px #ff6a52) drop-shadow(0 0 46px rgba(240,83,60,.42))}
.m{width:100%;height:100%;-webkit-mask:${mask} center/contain no-repeat;mask:${mask} center/contain no-repeat}
.m img{width:100%;height:100%;object-fit:cover;transform:scale(1.15);filter:brightness(1.9) contrast(1.15) saturate(1.2)}
</style></head><body><div class="art"><div class="m"><img src="${SRC}"></div></div></body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-mark-'));
const file = path.join(tmp, 'mark.html');
const png = path.join(tmp, 'mark.png');
fs.writeFileSync(file, html);
execFileSync(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    '--force-device-scale-factor=1',
    `--window-size=${W + 2 * PAD},${H + 2 * PAD}`,
    '--allow-file-access-from-files',
    '--virtual-time-budget=4000',
    `--screenshot=${png}`,
    `file:///${file.split(path.sep).join('/')}`,
  ],
  { stdio: 'ignore' },
);
// PNG → WebP with alpha via the same Chrome (canvas.toDataURL)
const conv = path.join(tmp, 'conv.html');
fs.writeFileSync(
  conv,
  `<!doctype html><body><script>const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);document.title='OK';document.body.textContent=c.toDataURL('image/webp',0.82)};i.src='file:///${png.split(path.sep).join('/')}';</script></body>`,
);
const dump = execFileSync(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--allow-file-access-from-files',
    '--virtual-time-budget=4000',
    '--dump-dom',
    `file:///${conv.split(path.sep).join('/')}`,
  ],
  {
    maxBuffer: 64 * 1024 * 1024,
  },
).toString();
const b64 = dump.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
if (!b64) throw new Error('WebP conversion failed');
fs.writeFileSync(OUT, Buffer.from(b64, 'base64'));
// the 720 px copy, scaled by the same Chrome
const small = path.join(tmp, 'small.html');
fs.writeFileSync(
  small,
  `<!doctype html><body><script>const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=720;c.height=Math.round(720*i.height/i.width);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);document.body.textContent=c.toDataURL('image/webp',0.82)};i.src='file:///${OUT.split(path.sep).join('/')}';</script></body>`,
);
const dump2 = execFileSync(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--allow-file-access-from-files',
    '--virtual-time-budget=4000',
    '--dump-dom',
    `file:///${small.split(path.sep).join('/')}`,
  ],
  {
    maxBuffer: 64 * 1024 * 1024,
  },
).toString();
const b64s = dump2.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
if (b64s) fs.writeFileSync(path.join(path.dirname(OUT), 'mark-720.webp'), Buffer.from(b64s, 'base64'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(path.relative(WEB, OUT), `${W + 2 * PAD}x${H + 2 * PAD}`, `${Math.round(fs.statSync(OUT).size / 1024)} KB`);
