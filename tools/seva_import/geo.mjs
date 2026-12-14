// Offline state / district lookup by point-in-polygon, using geoBoundaries India ADM1/ADM2 (ODbL) downloaded to data/seva-ngo/boundaries.
import { readFileSync } from 'node:fs';

function prep(file) {
  const g = JSON.parse(readFileSync(file, 'utf8'));
  return g.features.map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let w = 180, s = 90, e = -180, n = -90;
    for (const p of polys) for (const [x, y] of p[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    return { name: f.properties.shapeName, iso: f.properties.shapeISO, polys, bbox: [w, s, e, n] };
  });
}
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function find(list, lng, lat) {
  for (const f of list) {
    const [w, s, e, n] = f.bbox;
    if (lng < w || lng > e || lat < s || lat > n) continue;
    for (const p of f.polys) if (inRing(lng, lat, p[0]) && !p.slice(1).some((h) => inRing(lng, lat, h))) return f;
  }
  return null;
}

/** Returns a locator: (lat, lng) => { state, stateIso, district } | null (null = outside India's simplified boundary). */
export function loadLocator(dir) {
  const states = prep(`${dir}/IND_ADM1.geojson`);
  const districts = prep(`${dir}/IND_ADM2.geojson`);
  return (lat, lng) => {
    if (lat == null || lng == null) return null;
    const s = find(states, lng, lat);
    if (!s) return null;
    const d = find(districts, lng, lat);
    return { state: s.name, stateIso: s.iso, district: d ? d.name : null };
  };
}

/** Gazetteer for deriving state/district from written addresses when there are no coordinates. */
export function loadGazetteer(dir) {
  const states = prep(`${dir}/IND_ADM1.geojson`);
  const districts = prep(`${dir}/IND_ADM2.geojson`);
  const byName = new Map();
  for (const d of districts) {
    const pts = d.polys[0][0];
    let sx = 0, sy = 0;
    for (const [x, y] of pts) { sx += x; sy += y; }
    const cx = sx / pts.length, cy = sy / pts.length;
    const s = find(states, cx, cy) ?? find(states, pts[0][0], pts[0][1]);
    if (!s) continue;
    const k = d.name.toLowerCase().trim();
    byName.set(k, [...(byName.get(k) ?? []), { district: d.name, state: s.name }]);
  }
  return { stateNames: states.map((s) => s.name), districtsByName: byName };
}

const norm = (s) => ` ${String(s ?? '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').trim()} `;
const STATE_ALIASES = { 'delhi': 'Delhi', 'nct of delhi': 'Delhi', 'new delhi': 'Delhi', 'orissa': 'Odisha', 'uttaranchal': 'Uttarakhand', 'pondicherry': 'Puducherry' };

/** Looks for a state and district named in the address / city text. Returns only what is unambiguous. */
export function geoFromText(gaz, text) {
  const t = norm(text);
  let state = null;
  for (const s of gaz.stateNames) if (t.includes(norm(s))) { state = s; break; }
  if (!state) for (const [a, s] of Object.entries(STATE_ALIASES)) if (t.includes(norm(a))) { state = s; break; }
  if (!state && /\bu p\b|\bup\b/.test(t) && /\b(uttar|lucknow|mathura|agra|noida|ghaziabad)\b/.test(t)) state = 'Uttar Pradesh';
  let district = null;
  for (const [name, list] of gaz.districtsByName) {
    if (name.length < 4 || !t.includes(norm(name))) continue;
    const pick = state ? list.find((x) => x.state === state) : list.length === 1 ? list[0] : null;
    if (pick) { district = pick.district; state ??= pick.state; break; }
  }
  return { state, district };
}
