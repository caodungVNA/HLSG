// Renders the PNG forms of the HLSG mark with the installed Chrome (headless): the transparent 1024 px mark and the
// 512 px paper tile in web/public/brand, and the 32 px favicons of the map and /info.
// usage: node web/scripts/make-brand-png.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markSvg } from './hlsg-mark.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hlsg-brand-'));

function render(rel, size, svg, transparent) {
  const html = path.join(tmp, `${path.basename(rel)}.html`);
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`,
  );
  const out = path.join(WEB, rel);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${size},${size}`,
    `--screenshot=${out}`,
  ];
  if (transparent) args.push('--default-background-color=00000000');
  execFileSync(CHROME, [...args, `file:///${html.replace(/\\/g, '/')}`], {
    stdio: 'ignore',
  });
  console.log(rel, `${size}px`, `${Math.round(fs.statSync(out).size / 1024)} KB`);
}

render('public/brand/hlsg-mark.png', 1024, markSvg(), true);
render('public/brand/hlsg-tile-512.png', 512, markSvg({ tile: true }), true);
render('public/favicon-32.png', 32, markSvg({ tile: true, inset: 3, radius: 12 }), true);
render('info/public/favicon-32.png', 32, markSvg({ tile: true, inset: 3, radius: 12 }), true);
fs.rmSync(tmp, { recursive: true, force: true });
