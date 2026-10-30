// Renders the link-preview image (web/public/og-image.png, 1200 × 630) in the /info style with the installed Chrome in
// headless mode: the first pre-rendered view of the /info 3D map of Saigon at night (web/info/public/scenes/ben-thanh-land.webp), darkened on the left,
// with the logo, the slogan in Barlow Condensed, the three features and the address. Fonts and the frame load over the network (the render
// waits for them). usage: node web/scripts/make-og-image.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markSvg } from './hlsg-mark.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(WEB, 'public', 'og-image.png');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const mark = (size) => markSvg({ size, ink: '#f7f5ef' });
const CITY = `file:///${path.join(WEB, 'info', 'public', 'scenes', 'ben-thanh-land.webp').split(path.sep).join('/')}`;
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Barlow:wght@500;700&display=block" rel="stylesheet">
<style>
  *{box-sizing:border-box} html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0a0b0c}
  body{position:relative;font-family:'Barlow',sans-serif;color:#f7f5ef;-webkit-font-smoothing:antialiased}
  .bg{position:absolute;inset:0;background:url('${CITY}') 60% 50% / cover}
  .shade{position:absolute;inset:0;background:
    linear-gradient(90deg,rgba(10,11,12,.92) 0%,rgba(10,11,12,.7) 46%,rgba(10,11,12,.15) 78%,rgba(10,11,12,.35) 100%),
    linear-gradient(0deg,rgba(10,11,12,.6) 0%,rgba(10,11,12,0) 40%)}
  .wrap{position:absolute;left:72px;top:64px;bottom:60px;width:900px;display:flex;flex-direction:column}
  .brand{display:flex;align-items:center;gap:14px;font-family:'Barlow Condensed';font-weight:800;font-size:30px;letter-spacing:.04em}
  .brand span{font-family:'Barlow';font-weight:500;font-size:20px;letter-spacing:.02em;color:rgba(247,245,239,.7)}
  h1{margin:auto 0 0;font-family:'Barlow Condensed';font-weight:800;text-transform:uppercase;font-size:76px;line-height:1.1;letter-spacing:.005em;
    text-shadow:0 12px 32px rgba(0,0,0,.5)}
  h1 em{font-style:normal;color:#ff6a52}
  p{margin:22px 0 0;font-size:22px;color:rgba(247,245,239,.86);letter-spacing:.01em}
  .row{margin-top:30px;display:flex;align-items:center;gap:18px;font-size:15px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:rgba(247,245,239,.8)}
  .row i{width:6px;height:6px;border-radius:50%;background:#f0533c}
  .url{position:absolute;right:56px;bottom:52px;font-family:'Barlow Condensed';font-weight:800;font-size:22px;letter-spacing:.06em;color:#f7f5ef}
</style></head><body>
<div class="bg"></div><div class="shade"></div>
<div class="wrap">
  <div class="brand">${mark(64)} HLSG <span>· Hết Lạc Sài Gòn</span></div>
  <h1>Bỏ qua sự phức tạp –<br><em>đơn giản hoá.</em></h1>
  <p>Bản đồ giao thông TP. HCM cho mùa thi công metro.</p>
  <div class="row">Né rào chắn <i></i> Dự đoán kẹt xe <i></i> Cảnh báo kiểm chứng</div>
</div>
<div class="url">incident404.com</div>
<script>document.fonts.ready.then(()=>document.body.dataset.ready='1')</script></body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-og-'));
const file = path.join(tmp, 'og.html');
fs.writeFileSync(file, html);
execFileSync(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    '--virtual-time-budget=15000',
    `--screenshot=${OUT}`,
    `file:///${file.replace(/\\/g, '/')}`,
  ],
  { stdio: 'ignore' },
);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('web/public/og-image.png', '1200x630', `${Math.round(fs.statSync(OUT).size / 1024)} KB`);
