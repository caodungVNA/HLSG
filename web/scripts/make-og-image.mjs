// Renders the link-preview image (web/public/og-image.png, 1200 × 630) in the /info "Bento" style with the installed
// Chrome in headless mode: a peach card with the logo, the slogan and three feature chips, and a lavender card with a
// phone whose route bends around a metro barrier and a verified-alert toast. Plus Jakarta Sans from Google Fonts (the
// render waits for it). usage: node web/scripts/make-og-image.mjs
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
const check = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

// the same little map as the phones on /info
let grid = '';
for (const x of [20, 62, 104, 146, 188]) grid += `<path d="M${x} -10 L${x - 40} 310"/>`;
for (const y of [30, 90, 150, 210, 270]) grid += `<path d="M-10 ${y} L210 ${y + 24}"/>`;
const phoneMap = `<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
  <rect width="200" height="300" fill="#f3f1ec"/>
  <path d="M150 -10 C 130 80, 190 150, 160 310" fill="none" stroke="#c9d8dc" stroke-width="26"/>
  <g stroke="#fff" stroke-width="3">${grid}</g>
  <path d="M-10 250 C 60 220, 90 170, 120 130 S 170 60, 220 30" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" style="filter:drop-shadow(0 0 1px #ddd6ca)"/>
  <path d="M40 -10 C 50 100, 30 200, 50 310" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
  <path d="M30 240 C 70 215, 95 170, 120 130 S 160 70, 175 50" fill="none" stroke="rgba(20,20,20,.35)" stroke-width="4" stroke-dasharray="5 6" stroke-linecap="round"/>
  <path d="M30 240 C 60 222, 70 200, 74 180 C 78 140, 100 110, 132 100 S 165 70, 175 50" fill="none" stroke="#f0533c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="108" cy="148" r="15" fill="#f0533c" opacity=".18"/>
  <g transform="translate(108 148) rotate(-40)"><rect x="-12" y="-5" width="24" height="10" rx="3" fill="#141414" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/></g>
  <circle cx="30" cy="240" r="6" fill="#fff" stroke="#f0533c" stroke-width="3.5"/>
  <circle cx="175" cy="50" r="7" fill="#f0533c" stroke="#fff" stroke-width="3"/>
</svg>`;

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=block" rel="stylesheet">
<style>
  *{box-sizing:border-box} html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#efeee9}
  body{font-family:'Plus Jakarta Sans',sans-serif;color:#141414;-webkit-font-smoothing:antialiased}
  .card{position:absolute;border-radius:34px;border:2px solid rgba(255,255,255,.92);box-shadow:0 2px 18px rgba(24,30,45,.06);overflow:hidden}
  .main{left:36px;top:36px;width:742px;height:558px;padding:50px 54px;
    background:radial-gradient(90% 70% at 6% 0%,rgba(255,214,196,.95) 0%,rgba(255,214,196,0) 70%),linear-gradient(168deg,#ffe1d4 0%,#ffe9dd 48%,#fff4e4 100%)}
  .brand{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:800;letter-spacing:-.02em}
  .brand span{font-weight:600;color:rgba(20,20,20,.55);font-size:24px;letter-spacing:-.01em}
  h1{margin:52px 0 0;font-size:66px;line-height:1.12;font-weight:800;letter-spacing:-.04em}
  .hl{color:#c4381f;background:linear-gradient(transparent 62%,rgba(240,83,60,.22) 62%)}
  p{margin:20px 0 0;font-size:24px;color:rgba(20,20,20,.66);letter-spacing:-.01em}
  .chips{position:absolute;left:54px;bottom:48px;display:flex;gap:10px}
  .chip{height:44px;padding:0 18px;border-radius:999px;background:rgba(255,255,255,.9);box-shadow:0 0 0 3px rgba(0,0,0,.04);
    display:flex;align-items:center;gap:9px;font-size:18px;font-weight:700;letter-spacing:-.01em}
  .chip i{width:10px;height:10px;border-radius:50%;background:#f0533c}
  .side{left:794px;top:36px;width:370px;height:558px;background:linear-gradient(160deg,#eae9f5 0%,#d9d7f0 60%,#c8c6ea 100%)}
  .phone{position:absolute;left:78px;top:92px;width:226px;aspect-ratio:2/3;border:7px solid #fff;border-radius:34px;overflow:hidden;
    box-shadow:0 22px 44px rgba(60,50,110,.24);transform:rotate(5deg)}
  .phone:before{content:'';position:absolute;z-index:2;left:50%;top:8px;width:62px;height:13px;margin-left:-31px;border-radius:99px;background:#141414}
  .toast{position:absolute;left:24px;top:30px;width:322px;height:78px;border-radius:20px;background:#fff;box-shadow:0 10px 26px rgba(60,50,110,.16);
    display:flex;align-items:center;gap:14px;padding:0 16px;transform:rotate(-2deg);z-index:3}
  .dot{width:34px;height:34px;border-radius:50%;background:#f97316;box-shadow:inset 0 0 0 9px rgba(255,255,255,.55);flex:none}
  .toast b{display:flex;align-items:center;gap:8px;font-size:19px;font-weight:800;letter-spacing:-.015em}
  .toast b em{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#2f9e5b}
  .toast span{display:block;margin-top:3px;font-size:14.5px;color:rgba(20,20,20,.6)}
  .url{position:absolute;right:26px;bottom:24px;font-size:18px;font-weight:700;color:rgba(20,20,20,.6);letter-spacing:-.01em}
</style></head><body>
<div class="card main">
  <div class="brand">${mark(48)} HLSG <span>· Hết Lạc Sài Gòn</span></div>
  <h1>Bỏ qua sự phức tạp –<br><span class="hl">Đơn giản hoá.</span></h1>
  <p>Bản đồ giao thông TP. HCM cho mùa thi công metro.</p>
  <div class="chips"><span class="chip"><i></i>Né rào chắn metro</span><span class="chip"><i></i>Dự đoán kẹt xe</span><span class="chip"><i></i>Cảnh báo kiểm chứng</span></div>
</div>
<div class="card side">
  <div class="toast"><span class="dot"></span><div><b>Rào chắn metro <em>${check}</em></b><span>Thu hẹp 1 làn · 3 người đã xác nhận</span></div></div>
  <div class="phone">${phoneMap}</div>
  <div class="url">incident404.com</div>
</div>
</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-og-'));
const file = path.join(tmp, 'og.html');
fs.writeFileSync(file, html);
execFileSync(
  CHROME,
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=8000', `--screenshot=${OUT}`, `file:///${file.replace(/\\/g, '/')}`],
  { stdio: 'ignore' },
);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('web/public/og-image.png', '1200x630', `${Math.round(fs.statSync(OUT).size / 1024)} KB`);
