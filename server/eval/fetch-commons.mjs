// Downloads the openly licensed Wikimedia Commons photos used by the AI evaluation set and records attribution.
// Usage: node eval/fetch-commons.mjs        (re-run safe: skips files that already exist)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const imgDir = path.join(here, 'images');
fs.mkdirSync(imgDir, { recursive: true });
const UA = 'TrackerRT-eval/1.0 (AI moderation evaluation dataset)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dataset = JSON.parse(fs.readFileSync(path.join(here, 'dataset.json'), 'utf8'));
const titles = [...new Set(dataset.cases.filter((c) => c.commons).map((c) => c.commons))];
const attributionFile = path.join(here, 'attribution.json');
const attribution = fs.existsSync(attributionFile) ? JSON.parse(fs.readFileSync(attributionFile, 'utf8')) : {};

const strip = (s) => (s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

for (const title of titles) {
  const file = path.join(imgDir, slug(title));
  if (fs.existsSync(file) && attribution[title]) continue;
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', titles: title, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '1280' }).forEach(([k, v]) =>
    url.searchParams.set(k, v),
  );
  let meta;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const text = await res.text();
    if (text.startsWith('{')) {
      meta = JSON.parse(text);
      break;
    }
    if (attempt >= 5) throw new Error('Wikimedia API keeps rate-limiting; try again later');
    console.log('rate limited, waiting 30 s...');
    await sleep(30_000);
  }
  const ii = Object.values(meta.query.pages)[0].imageinfo[0];
  await sleep(1500);
  const img = await fetch(ii.thumburl ?? ii.url, { headers: { 'User-Agent': UA } });
  if (!img.ok) throw new Error(`${title}: HTTP ${img.status}`);
  fs.writeFileSync(file, Buffer.from(await img.arrayBuffer()));
  attribution[title] = {
    file: path.basename(file),
    source: ii.descriptionurl,
    license: strip(ii.extmetadata?.LicenseShortName?.value),
    author: strip(ii.extmetadata?.Artist?.value),
  };
  fs.writeFileSync(attributionFile, JSON.stringify(attribution, null, 2));
  console.log('saved', title);
  await sleep(1500);
}
fs.writeFileSync(attributionFile, JSON.stringify(attribution, null, 2));
console.log(`${titles.length} images ready in eval/images`);

function slug(t) {
  return (
    t
      .replace(/^File:/, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9.]+/g, '-')
      .replace(/\.(jpe?g|png)$/i, '')
      .slice(0, 60) + '.jpg'
  );
}
