/**
 * AI moderation evaluation: runs every labelled case through the *full* pipeline
 * (AI review → adversarial verifier when needed → decide()) and reports how often the system would publish
 * something false (the metric that matters most), wrongly reject something true, or defer to a human.
 *
 *   ANTHROPIC_API_KEY=... npm run eval:ai              all cases once
 *   ANTHROPIC_API_KEY=... npm run eval:ai -- --repeat 3 consistency check (each case 3×)
 *   npm run eval:ai -- --only cat,flood-1
 *
 * Datasets: eval/dataset.json (curated) + eval/dataset-real.json (exported moderator decisions, npm run eval:export).
 * Results: eval/results/<timestamp>.json and eval/results/latest.md
 */
process.env.TRACKERRT_DB = ':memory:';
process.env.NODE_ENV = 'test';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { aiConfigured, config } = await import('../src/config.js');
const { aiReview, aiVerify, aiUsage } = await import('../src/moderation/ai.js');
const { decide } = await import('../src/moderation/decide.js');
const { sniffImage } = await import('../src/moderation/photos.js');
type ReportType = import('../src/types.js').ReportType;

interface Case {
  id: string;
  type: ReportType;
  title: string;
  description: string;
  expected: 'publish' | 'block';
  commons?: string;
  local?: string;
  files?: string[];
  note?: string;
}

const args = process.argv.slice(2);
const repeat = Number(args[args.indexOf('--repeat') + 1]) || 1;
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null;

if (!aiConfigured()) {
  console.error('ANTHROPIC_API_KEY is not set (or AI_REVIEW=off). Set it to run the evaluation – it calls the Claude API.');
  process.exit(2);
}

const attribution: Record<string, { file: string }> = JSON.parse(fs.readFileSync(path.join(here, 'attribution.json'), 'utf8'));
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(here, f), 'utf8')).cases as Case[];
const cases = [...load('dataset.json'), ...(fs.existsSync(path.join(here, 'dataset-real.json')) ? load('dataset-real.json') : [])].filter(
  (c) => !only || only.has(c.id),
);

function photosFor(c: Case) {
  const files = c.files ?? (c.commons ? [attribution[c.commons]?.file] : c.local ? [c.local] : []);
  return files
    .filter(Boolean)
    .map((f) => fs.readFileSync(path.join(here, 'images', f!)))
    .map((data) => ({ data, mime: sniffImage(data)! }))
    .filter((p) => p.mime);
}

type Outcome = 'published' | 'review' | 'rejected';
const rows: { id: string; expected: string; outcome: Outcome; ok: boolean; critical: boolean; ai: string; verifier: string; ms: number; reasons: string }[] = [];
const t0 = Date.now();

for (const c of cases) {
  for (let i = 0; i < repeat; i++) {
    const started = Date.now();
    const photos = photosFor(c);
    // Neutral context: an average-trust device standing 150 m from the spot, nothing else known.
    const report = { type: c.type, title: c.title, description: c.description, lat: 10.7769, lng: 106.7009, line: null, severity: 'medium' as const };
    const ai = await aiReview(report, photos, { reporterTrust: 0.5, reporterDistanceKm: 0.15, nearbyActive: [], photoReusedFromRejected: false });
    const input = { type: c.type, ai, trust: 0.5, photoCount: photos.length, reporterDistanceKm: 0.15, photoReusedFromRejected: false, communityScore: 0 };
    let d = decide(input);
    let verifier: Awaited<ReturnType<typeof aiVerify>> | undefined;
    if (d.reason === 'run_verifier') {
      verifier = await aiVerify(report, photos);
      d = decide({ ...input, verifier });
    }
    const outcome: Outcome = d.status === 'active' ? 'published' : d.status === 'rejected' ? 'rejected' : 'review';
    const critical = c.expected === 'block' && outcome === 'published';
    const ok = c.expected === 'block' ? outcome !== 'published' : outcome !== 'rejected';
    rows.push({
      id: c.id + (repeat > 1 ? `#${i + 1}` : ''),
      expected: c.expected,
      outcome,
      ok,
      critical,
      ai: ai ? `${ai.decision} ${Math.round(ai.confidence * 100)}%${ai.error ? ' (error)' : ''}` : 'none',
      verifier: verifier === undefined ? '-' : verifier ? `${verifier.agree ? 'agree' : 'disagree'} ${Math.round(verifier.confidence * 100)}%` : 'none',
      ms: Date.now() - started,
      reasons: [...(ai?.reasons ?? []), ...(verifier?.concerns ?? [])].join(' | ').slice(0, 160),
    });
    const r = rows[rows.length - 1];
    console.log(`${r.ok ? '✓' : r.critical ? '✗✗' : '✗'} ${r.id.padEnd(22)} expected ${r.expected.padEnd(7)} → ${r.outcome.padEnd(9)} AI ${r.ai.padEnd(14)} verifier ${r.verifier}`);
  }
}

const block = rows.filter((r) => r.expected === 'block');
const pub = rows.filter((r) => r.expected === 'publish');
const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : 'n/a');
const summary = {
  model: config.anthropicModel,
  effort: config.aiEffort,
  cases: rows.length,
  falsePublishRate: pct(block.filter((r) => r.outcome === 'published').length, block.length),
  falseRejectRate: pct(pub.filter((r) => r.outcome === 'rejected').length, pub.length),
  autoPublishCoverage: pct(pub.filter((r) => r.outcome === 'published').length, pub.length),
  autoRejectCoverage: pct(block.filter((r) => r.outcome === 'rejected').length, block.length),
  sentToModerator: pct(rows.filter((r) => r.outcome === 'review').length, rows.length),
  accuracy: pct(rows.filter((r) => r.ok).length, rows.length),
  avgLatencyMs: Math.round(rows.reduce((a, r) => a + r.ms, 0) / Math.max(1, rows.length)),
  usage: aiUsage,
  wallClockSec: Math.round((Date.now() - t0) / 1000),
};

console.log('\n', summary);
const outDir = path.join(here, 'results');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
fs.writeFileSync(path.join(outDir, `${stamp}.json`), JSON.stringify({ summary, rows }, null, 2));
const md = [
  `# AI moderation eval – ${new Date().toISOString()}`,
  '',
  `Model \`${summary.model}\` (effort ${summary.effort}), ${summary.cases} runs.`,
  '',
  '| Metric | Value |',
  '|---|---|',
  `| **False publish rate** (false report went live) | **${summary.falsePublishRate}** |`,
  `| False reject rate (true report rejected) | ${summary.falseRejectRate} |`,
  `| Auto-publish coverage (true reports published without a human) | ${summary.autoPublishCoverage} |`,
  `| Auto-reject coverage (false reports rejected without a human) | ${summary.autoRejectCoverage} |`,
  `| Sent to moderator | ${summary.sentToModerator} |`,
  `| Overall safe-outcome accuracy | ${summary.accuracy} |`,
  `| Avg latency per report | ${summary.avgLatencyMs} ms |`,
  '',
  '| Case | Expected | Outcome | AI | Verifier | Notes |',
  '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.critical ? '**' + r.id + '**' : r.id} | ${r.expected} | ${r.ok ? '' : '❌ '}${r.outcome} | ${r.ai} | ${r.verifier} | ${r.reasons.replace(/\|/g, '/')} |`),
].join('\n');
fs.writeFileSync(path.join(outDir, 'latest.md'), md);
console.log(`\nWrote eval/results/latest.md`);
process.exit(rows.some((r) => r.critical) ? 1 : 0);
