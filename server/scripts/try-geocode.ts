/**
 * Manual check of place search on the real city data: `npx tsx scripts/try-geocode.ts "query" ["query"…]`.
 * Prints the offline answer and the merged answer (offline + online geocoder).
 */
import { geocode } from '../src/maps.js';
import { searchPlacesInfo } from '../src/search.js';

const near = { lat: 10.7626, lng: 106.6822 };
for (const q of process.argv.slice(2)) {
  const t0 = Date.now();
  const info = searchPlacesInfo(q, near);
  const merged = await geocode(q, near.lat, near.lng);
  console.log(`\n== ${q}   (solid ${info.solid}, house ${info.house}, ${Date.now() - t0} ms)`);
  for (const p of merged.slice(0, 5)) console.log(`  [${p.source}] ${p.name} — ${p.address}`);
}
process.exit(0);
