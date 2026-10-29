// Renders the link-preview image (web/public/og-image.png, 1200 × 630) in the /info style with the installed Chrome in
// headless mode: the aerial train frame of the /info scene turned to run across, darkened on the left, with the logo,
// the slogan in Exo 2, the three features and the address. Fonts and the frame load over the network (the render
// waits for them). usage: node web/scripts/make-og-image.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(WEB, 'public', 'og-image.png');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const mark = (size) =>
  `<svg viewBox="0 0 64 64" width="${size}" height="${size}"><path d="M44 17 C 27 14 26 30 33 32 C 40 34 39 50 20 47" fill="none" stroke="#f0533c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="17" r="3.8" fill="none" stroke="#f0533c" stroke-width="3"/><circle cx="20" cy="47" r="4.6" fill="#f0533c"/></svg>`;
const POSTER = 'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/5e018553-cb8a-420a-819f-fcdfa08e5df0.jpg';
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@800&family=Public+Sans:wght@500;700&display=block" rel="stylesheet">
<style>
  *{box-sizing:border-box} html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0a0b0c}
  body{position:relative;font-family:'Public Sans',sans-serif;color:#f7f5ef;-webkit-font-smoothing:antialiased}
  .bg{position:absolute;inset:0;background:url('${POSTER}') 50% 38% / cover;transform:rotate(-90deg) scale(1.95);transform-origin:50% 50%}
  .shade{position:absolute;inset:0;background:
    linear-gradient(90deg,rgba(10,11,12,.92) 0%,rgba(10,11,12,.7) 46%,rgba(10,11,12,.15) 78%,rgba(10,11,12,.35) 100%),
    linear-gradient(0deg,rgba(10,11,12,.6) 0%,rgba(10,11,12,0) 40%)}
  .wrap{position:absolute;left:72px;top:64px;bottom:60px;width:900px;display:flex;flex-direction:column}
  .brand{display:flex;align-items:center;gap:14px;font-family:'Exo 2';font-weight:800;font-size:30px;letter-spacing:.04em}
  .brand span{font-family:'Public Sans';font-weight:500;font-size:20px;letter-spacing:.02em;color:rgba(247,245,239,.7)}
  h1{margin:auto 0 0;font-family:'Exo 2';font-weight:800;text-transform:uppercase;font-size:66px;line-height:1.05;letter-spacing:.005em;
    text-shadow:0 12px 32px rgba(0,0,0,.5)}
  h1 em{font-style:normal;color:#ff6a52}
  p{margin:22px 0 0;font-size:22px;color:rgba(247,245,239,.86);letter-spacing:.01em}
  .row{margin-top:30px;display:flex;align-items:center;gap:18px;font-size:15px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:rgba(247,245,239,.8)}
  .row i{width:6px;height:6px;border-radius:50%;background:#f0533c}
  .url{position:absolute;right:56px;bottom:52px;font-family:'Exo 2';font-weight:800;font-size:22px;letter-spacing:.06em;color:#f7f5ef}
</style></head><body>
<div class="bg"></div><div class="shade"></div>
<div class="wrap">
  <div class="brand">${mark(46)} HLSG <span>· Hết Lạc Sài Gòn</span></div>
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
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=15000', `--screenshot=${OUT}`, `file:///${file.replace(/\\/g, '/')}`],
  { stdio: 'ignore' },
);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('web/public/og-image.png', '1200x630', `${Math.round(fs.statSync(OUT).size / 1024)} KB`);
