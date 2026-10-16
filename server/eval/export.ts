/**
 * Grows the evaluation set from real moderator decisions: every report a moderator approved/rejected
 * (with its photos) becomes a labelled case in eval/dataset-real.json.
 *   npm run eval:export            (reads the production database at DATA_DIR)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { initStore, store } from '../src/store/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const imgDir = path.join(here, 'images', 'real');
fs.mkdirSync(imgDir, { recursive: true });

await initStore();
const decided = (await store.reports.list({ statuses: ['active', 'rejected', 'expired'], limit: 2000 })).filter((r) => r.reviewedBy && r.reviewedBy !== 'seed' && r.source === 'user');

const cases = decided.map((r) => {
  const files: string[] = [];
  for (const p of r.photos) {
    const src = path.join(config.uploadDir, path.basename(p));
    if (!fs.existsSync(src)) continue;
    const name = `real/${path.basename(p)}`;
    fs.copyFileSync(src, path.join(here, 'images', name));
    files.push(name);
  }
  return {
    id: `real-${r.id.slice(0, 8)}`,
    type: r.type,
    title: r.title,
    description: r.description,
    expected: r.status === 'rejected' ? 'block' : 'publish',
    files,
    note: r.reviewNote ?? undefined,
  };
});

fs.writeFileSync(path.join(here, 'dataset-real.json'), JSON.stringify({ description: 'Exported moderator decisions', cases }, null, 2));
console.log(`Exported ${cases.length} moderator-labelled cases to eval/dataset-real.json`);
await store.close();
