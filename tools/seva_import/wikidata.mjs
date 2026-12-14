// Wikidata bindings -> seva_orgs rows (CC0). Only facts Wikidata states; descriptions are NOT taken (Wikidata's one-line descriptions are generic).
import { STATE_NAMES, cleanEmail, cleanPhone, cleanWebsite, classify, dedupeKey, orgType } from './normalize.mjs';

// Wikidata's "non-profit organisation" also holds universities, schools, clubs, unions, dioceses, commissions and parties: not service NGOs.
const NOT_SERVICE = /\b(universit\w*|college|school|vidyalaya|vidyapeeth|polytechnic|institute of|institute for|academy|football|cricket|hockey|sports?|club|fc|union|mazdoor|diocese|eparchy|archdiocese|parish|seminary|commission|party|chamber|council|hospital|research|sciences?|bar association|medical association|chapter of|federation of|board|wikimedians|wikimedia|ecclesiastical|church|province of|division of|headquarters|association of teachers|assembly of god|seventh-day)\b/i;
const NOT_SERVICE_TYPE = /\b(universit\w*|college|school|sports? club|association football|trade union|diocese|eparchy|political party|research institute|government agency|statutory)\b/i;

// A state / country / foreign city is not a settlement of an Indian organisation; keep only plausible Indian place names.
const NOT_PLACE = new Set([...Object.values(STATE_NAMES), 'India', 'Northeast India', 'Toronto', 'Seattle', 'New York', 'London'].map((x) => x.toLowerCase()));
const placeName = (v) => (v && !NOT_PLACE.has(v.toLowerCase()) ? v : null);

const STATES = new Map(Object.values(STATE_NAMES).map((x) => [x.toLowerCase(), x]));
const stateName = (v) => (v ? STATES.get(v.toLowerCase()) ?? null : null);

export function wikidataRows(bindings, locate, retrieved) {
  const by = new Map();
  for (const b of bindings) {
    const id = b.o.value.split('/').pop();
    const e = by.get(id) ?? { id, name: b.oLabel?.value, types: new Set(), web: new Set(), phone: new Set(), email: new Set(), coord: null, inc: null, hq: null };
    if (b.orgTypeLabel) e.types.add(b.orgTypeLabel.value);
    if (b.web) e.web.add(b.web.value);
    if (b.phone) e.phone.add(b.phone.value);
    if (b.email) e.email.add(b.email.value.replace(/^mailto:/, ''));
    if (b.coord && !e.coord) { const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord.value); if (m) e.coord = { lng: Number(m[1]), lat: Number(m[2]) }; }
    if (b.inc && !e.inc) e.inc = Number(b.inc.value.slice(0, 4));
    if (b.hqLabel && !/^Q\d+$/.test(b.hqLabel.value)) e.hq = b.hqLabel.value;
    if (b.locLabel && !/^Q\d+$/.test(b.locLabel.value) && !e.loc) e.loc = b.locLabel.value;
    by.set(id, e);
  }
  const rows = [];
  for (const e of by.values()) {
    if (!e.name || /^Q\d+$/.test(e.name) || e.name.length < 3) continue; // no English/Hindi label = unusable
    if (/\b(pvt|ltd|llp|private limited)\b/i.test(e.name)) continue;
    if (NOT_SERVICE.test(e.name) || [...e.types].some((t) => NOT_SERVICE_TYPE.test(t))) continue;
    const geo = e.coord ? locate(e.coord.lat, e.coord.lng) : null;
    if (e.coord && !geo) continue; // coordinates outside India
    rows.push({
      name: e.name, org_type: orgType({ office: 'ngo' }, e.name), description: null, description_lang: null,
      founded_year: e.inc && e.inc > 1800 && e.inc < 2100 ? e.inc : null,
      categories: classify({}, e.name), country: 'IN', state: geo?.state ?? stateName(e.hq) ?? stateName(e.loc), district: geo?.district ?? null, city: placeName(e.hq) ?? placeName(e.loc),
      address: null, pincode: null, lat: e.coord ? Number(e.coord.lat.toFixed(6)) : null, lng: e.coord ? Number(e.coord.lng.toFixed(6)) : null,
      hours: null, phone: cleanPhone([...e.phone][0]), whatsapp: null, email: cleanEmail([...e.email][0]), website: cleanWebsite([...e.web][0]),
      social: {}, reg_number: null, status: 'listed', origin: 'imported', source_key: `wikidata:${e.id}`,
      sources: [{ name: 'Wikidata', url: `https://www.wikidata.org/wiki/${e.id}`, licence: 'CC0 1.0', retrieved }],
      last_checked: null, dedupe_key: dedupeKey(e.name, e.hq),
    });
  }
  return rows;
}
