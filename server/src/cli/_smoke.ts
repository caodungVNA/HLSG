import { graphStore } from '../routing/store.js';
import { traffic } from '../routing/traffic.js';
import { planRoutes, bboxForTrip } from '../routing/router.js';
for (const [a, b] of [[{ lat: 10.85, lng: 106.77 }, { lat: 10.86, lng: 106.78 }], [{ lat: 10.83, lng: 106.76 }, { lat: 10.85, lng: 106.77 }]]) {
  const g = await graphStore.ensure(bboxForTrip(a, b, 60));
  traffic.attach(g);
  try { const r = planRoutes(g, traffic, a, b, { profile: 'motorbike' }); console.log('ok', r.routes.length, g.segCount); } catch (e) { console.log('ERR', (e as Error).message, g.segCount); }
}
process.exit(0);
