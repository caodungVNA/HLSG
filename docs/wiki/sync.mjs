// Publishes the GitLab wiki pages of TrackerRT from the repository docs (kept in the repo so it survives).
// usage: node docs/wiki/sync.mjs            (needs the glab CLI signed in to gitlab.com)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GLAB = process.env.GLAB ?? 'C:/Users/cd72/AppData/Local/Programs/glab/glab.exe';
const PROJECT = 'cttdung2620%2FTrackerRT';
const BLOB = 'https://gitlab.com/cttdung2620/TrackerRT/-/blob/main';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** Relative links of a repo file -> wiki pages (for the docs that have one) or blob links. */
const PAGE_OF = {
  'ARCHITECTURE.md': 'Kiến-trúc-và-thuật-toán',
  'BUILD.md': 'Build-và-chạy-local',
  'DEPLOY.md': 'Triển-khai',
  'SECURITY.md': 'Bảo-mật',
  'COMPATIBILITY.md': 'Cài-đặt-ứng-dụng',
  'PUBLISHING.md': 'Phát-hành',
};
function fixLinks(md, from) {
  return md.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, link) => {
    const [p, hash] = link.split('#');
    const page = PAGE_OF[path.basename(p)];
    if (page) return `](${encodeURI(page)}${hash ? '#' + hash : ''})`;
    return `](${BLOB}/${path.posix.normalize(path.posix.join(path.posix.dirname(from), p))}${hash ? '#' + hash : ''})`;
  });
}
const section = (md, start, end) => md.slice(md.indexOf(start) + start.length, end ? md.indexOf(end) : undefined).trim();

const readme = read('README.md');
const pages = [
  { title: 'Tính năng', content: `# Tính năng\n\n${fixLinks(section(readme, '## Tính năng chính', '## Thành phần'), 'README.md')}\n\n## Thành phần\n\n${fixLinks(section(readme, '## Thành phần', '## Chạy nhanh'), 'README.md')}\n` },
  { title: 'Kiến trúc và thuật toán', content: fixLinks(read('docs/ARCHITECTURE.md'), 'docs/ARCHITECTURE.md') },
  { title: 'Triển khai', content: fixLinks(read('docs/DEPLOY.md'), 'docs/DEPLOY.md') },
  { title: 'Cài đặt ứng dụng', content: fixLinks(read('docs/COMPATIBILITY.md'), 'docs/COMPATIBILITY.md') },
  { title: 'Phát hành', content: fixLinks(read('docs/PUBLISHING.md'), 'docs/PUBLISHING.md') },
  { title: 'Nguồn dữ liệu', content: fixLinks(read('source.md'), 'source.md') },
  { title: 'Camera và dữ liệu giao thông', content: read('docs/wiki/camera-va-du-lieu-giao-thong.md') },
  { title: 'Hướng dẫn moderator', content: read('docs/wiki/huong-dan-moderator.md') },
  { title: 'Quyền riêng tư và Google Play', content: read('docs/wiki/quyen-rieng-tu-va-google-play.md') },
];

const existing = new Set(JSON.parse(execFileSync(GLAB, ['api', `projects/${PROJECT}/wikis`], { encoding: 'utf8' })).map((p) => p.slug));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-'));
for (const p of pages) {
  const slug = p.title.replace(/ /g, '-');
  const file = path.join(tmp, `${slug}.md`);
  fs.writeFileSync(file, p.content);
  const args = existing.has(slug)
    ? ['api', '-X', 'PUT', `projects/${PROJECT}/wikis/${encodeURIComponent(slug)}`, '-f', `title=${p.title}`, '-F', `content=@${file}`]
    : ['api', '-X', 'POST', `projects/${PROJECT}/wikis`, '-f', `title=${p.title}`, '-F', `content=@${file}`];
  execFileSync(GLAB, args, { encoding: 'utf8' });
  console.log(existing.has(slug) ? 'updated' : 'created', slug);
}
