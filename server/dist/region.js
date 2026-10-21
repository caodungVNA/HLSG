import regionJson from './region/hcmc.json' with { type: 'json' };
export const REGION = regionJson;
const polygons = REGION.geojson.type === 'Polygon' ? [REGION.geojson.coordinates] : REGION.geojson.coordinates;
function inRing(lng, lat, ring) {
    let c = false;
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [xi, yi] = ring[i];
        const [xk, yk] = ring[k];
        if (yi > lat !== yk > lat && lng < ((xk - xi) * (lat - yi)) / (yk - yi) + xi)
            c = !c;
    }
    return c;
}
/** Point-in-polygon test against the city boundary (with holes). */
export function inRegion(lat, lng) {
    const b = REGION.bbox;
    if (lat < b.s || lat > b.n || lng < b.w || lng > b.e)
        return false;
    return polygons.some((poly) => inRing(lng, lat, poly[0]) && !poly.slice(1).some((h) => inRing(lng, lat, h)));
}
/** Does this lat/lng box overlap the city? (sampled grid + boundary vertices; used to trim the road-graph seed) */
export function boxTouchesRegion(b) {
    for (let i = 0; i <= 6; i++)
        for (let k = 0; k <= 6; k++)
            if (inRegion(b.s + ((b.n - b.s) * i) / 6, b.w + ((b.e - b.w) * k) / 6))
                return true;
    return polygons.some((poly) => poly[0].some(([lng, lat]) => lat >= b.s && lat <= b.n && lng >= b.w && lng <= b.e));
}
/** Smaller payload for clients: outer rings only, every other vertex. */
export function regionForClients() {
    return {
        name: REGION.name,
        nameEn: REGION.nameEn,
        bbox: REGION.bbox,
        outline: polygons.map((p) => p[0].filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map(([lng, lat]) => [lat, lng])),
    };
}
//# sourceMappingURL=region.js.map