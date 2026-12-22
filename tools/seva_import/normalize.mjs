// Pure normalisation of a raw OpenStreetMap element into a seva_orgs row. No network, no invention:
// a field is filled only when the source tag says so. Reusable: other sources add their own mapper that returns the same row shape.
export const STATE_NAMES = {
  'IN-UP': 'Uttar Pradesh', 'IN-DL': 'Delhi', 'IN-RJ': 'Rajasthan', 'IN-HR': 'Haryana', 'IN-MP': 'Madhya Pradesh', 'IN-GJ': 'Gujarat',
  'IN-MH': 'Maharashtra', 'IN-UT': 'Uttarakhand', 'IN-BR': 'Bihar', 'IN-PB': 'Punjab', 'IN-WB': 'West Bengal', 'IN-OR': 'Odisha',
  'IN-KA': 'Karnataka', 'IN-TN': 'Tamil Nadu', 'IN-KL': 'Kerala', 'IN-AP': 'Andhra Pradesh', 'IN-TG': 'Telangana', 'IN-AS': 'Assam',
  'IN-JH': 'Jharkhand', 'IN-CT': 'Chhattisgarh', 'IN-HP': 'Himachal Pradesh', 'IN-JK': 'Jammu and Kashmir', 'IN-CH': 'Chandigarh',
  'IN-GA': 'Goa', 'IN-PY': 'Puducherry', 'IN-ML': 'Meghalaya', 'IN-MN': 'Manipur', 'IN-MZ': 'Mizoram', 'IN-NL': 'Nagaland',
  'IN-SK': 'Sikkim', 'IN-TR': 'Tripura', 'IN-AR': 'Arunachal Pradesh', 'IN-AN': 'Andaman and Nicobar Islands',
  'IN-DH': 'Dadra and Nagar Haveli and Daman and Diu', 'IN-LA': 'Ladakh', 'IN-LD': 'Lakshadweep',
};

const clean = (v) => {
  if (v == null) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s === '' ? null : s;
};
const first = (v) => clean(String(v ?? '').split(';')[0]);
const pick = (t, ...keys) => { for (const k of keys) { const v = clean(t[k]); if (v) return v; } return null; };

export function cleanPhone(raw) {
  // the first phone-like run only ("9258109264 (hospital); 9258109265" -> "9258109264", "a / b" -> "a")
  const m = /\+?\d[\d\s\-()]{6,}\d/.exec(String(raw ?? ''));
  const v = m ? clean(m[0]) : null;
  if (!v) return null;
  const digits = v.replace(/[^\d+]/g, '');
  const n = digits.replace(/\D/g, '');
  return n.length >= 8 && n.length <= 15 ? v : null; // keep the source's own formatting, drop obvious junk
}
export function cleanEmail(raw) {
  const v = first(raw);
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v.toLowerCase() : null;
}
export function cleanWebsite(raw) {
  const v = first(raw);
  if (!v) return null;
  const u = /^https?:\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(v) ? 'http://' + v : null;
  if (!u) return null;
  try { return new URL(u).toString(); } catch { return null; }
}
export function descLang(s) {
  if (/[઀-૿]/.test(s)) return 'gu';
  if (/[ऀ-ॿ]/.test(s)) return 'hi';
  return 'en';
}
export const dedupeKey = (name, city) =>
  (name + '|' + (city ?? '')).toLowerCase().replace(/\b(the|shri|sri|shree|trust|society|foundation|sansthan|ngo)\b/g, '').replace(/[^a-z0-9ऀ-ॿ઀-૿]+/g, '');

export function classify(t, name) {
  const n = name.toLowerCase();
  const cats = new Set();
  const gau = /gau|gaushala|goshala|gosala|gaushaala|cow|go ?seva|gomata/i.test(name);
  if (gau) cats.add('gau_seva');
  if (t.amenity === 'animal_shelter' && !gau) cats.add('animal_welfare');
  if (t.amenity === 'animal_shelter' && gau) cats.add('animal_welfare');
  const sf = (t.social_facility ?? '') + ' ' + (t['social_facility:for'] ?? '');
  if (/senior|elder|nursing|old.?age|vriddh/i.test(sf + n)) cats.add('elderly');
  if (/child|orphan|juvenile|balika|bal /i.test(sf + n)) cats.add('child');
  if (/disab|blind|deaf|divyang|handicap/i.test(sf + n)) cats.add('disability');
  if (/homeless|shelter|rain ?basera|night ?shelter/i.test(sf + n) && t.amenity !== 'animal_shelter') cats.add('homeless');
  if (t.amenity === 'food_bank' || /soup_kitchen|food|langar|annakshetra|annakshetra|bhandara/i.test(sf + n)) cats.add('food');
  if (/women|mahila|nari|girl/i.test(n)) cats.add('women');
  if (/school|education|vidya|shiksha|library|literacy/i.test(n)) cats.add('education');
  if (/health|hospital|medical|clinic|eye|blood|cancer|ayurved/i.test(n)) cats.add('healthcare');
  if (/environment|tree|paryavaran|green|ganga|river|clean/i.test(n)) cats.add('environment');
  if (/ashram|mandir|temple|math\b|dharm/i.test(n)) cats.add('religious');
  if (/rural|gram|village|kisan|farmer/i.test(n)) cats.add('rural');
  if (cats.size === 0) cats.add('other');
  return [...cats];
}

export function orgType(t, name) {
  if (/gaushala|goshala|gaushaala|gosala/i.test(name)) return 'gaushala';
  if (/ashram|ashrama/i.test(name)) return 'ashram';
  if (t.office === 'foundation' || /foundation/i.test(name)) return 'foundation';
  if (/\btrust\b/i.test(name)) return 'trust';
  if (/\bsociety\b|samiti|samity|sabha/i.test(name)) return 'society';
  if (t.office === 'ngo' || t.office === 'charity') return 'ngo';
  if (t.amenity === 'social_facility' || t.amenity === 'food_bank') return 'welfare';
  return 'other';
}

const PRIVATE = /^(private|commercial|business|company|for_profit)$/i;
// Names that mark a commercial business rather than a charitable body are not directory entries.
const COMMERCIAL = /\b(pvt|ltd|llp|private limited|nursing home|insemination|hospital|clinic|diagnostic|pharmacy)\b/i;

/** Returns a seva_orgs row (snake_case), or null when the element is not usable. */
export function normalizeOsm(el, geo, retrieved) {
  const t = el.tags ?? {};
  const name = pick(t, 'name:en', 'name', 'official_name', 'name:hi');
  if (!name || name.length < 3) return null;
  if (COMMERCIAL.test(name)) return null;
  if (PRIVATE.test(t['operator:type'] ?? '') || t['fee'] === 'yes' && t.amenity === 'social_facility') return null;
  const lat = el.lat ?? el.center?.lat ?? null;
  const lng = el.lon ?? el.center?.lon ?? null;
  const desc = pick(t, 'description:en', 'description', 'description:hi');
  const street = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] ?? t['addr:place'] ?? t['addr:neighbourhood']].map(clean).filter(Boolean).join(', ');
  const city = pick(t, 'addr:city', 'addr:town', 'addr:village');
  const district = geo?.district ?? pick(t, 'addr:district', 'is_in:district', 'addr:county');
  const pin = clean(t['addr:postcode']);
  const fullAddress = pick(t, 'addr:full') ?? (street ? [street, city, district, geo?.state ?? null, pin].filter(Boolean).join(', ') : null);
  const website = cleanWebsite(pick(t, 'website', 'contact:website', 'url'));
  const social = {};
  for (const [k, key] of [['facebook', 'contact:facebook'], ['instagram', 'contact:instagram'], ['twitter', 'contact:twitter'], ['youtube', 'contact:youtube']]) {
    const v = pick(t, key, k);
    if (v) social[k] = v;
  }
  const type = el.type ?? 'node';
  const row = {
    name,
    org_type: orgType(t, name),
    description: desc,
    description_lang: desc ? descLang(desc) : null,
    founded_year: /^\d{4}/.test(t.start_date ?? '') ? Number(t.start_date.slice(0, 4)) : null,
    categories: classify(t, name),
    country: 'IN',
    state: geo?.state ?? null,
    district,
    city,
    address: fullAddress,
    pincode: pin && /^[0-9A-Za-z -]{3,10}$/.test(pin) ? pin : null,
    lat: lat != null ? Number(Number(lat).toFixed(6)) : null,
    lng: lng != null ? Number(Number(lng).toFixed(6)) : null,
    hours: pick(t, 'opening_hours'),
    phone: cleanPhone(pick(t, 'phone', 'contact:phone', 'contact:mobile', 'mobile')),
    whatsapp: cleanPhone(pick(t, 'contact:whatsapp', 'whatsapp')),
    email: cleanEmail(pick(t, 'email', 'contact:email')),
    website,
    social,
    reg_number: pick(t, 'ref:registration', 'registration'),
    status: 'listed',
    origin: 'imported',
    source_key: `osm:${type}/${el.id}`,
    sources: [{ name: 'OpenStreetMap', url: `https://www.openstreetmap.org/${type}/${el.id}`, licence: 'ODbL 1.0 © OpenStreetMap contributors', retrieved }],
    last_checked: null, // we have not independently checked this record; it stays null until our team does
    dedupe_key: dedupeKey(name, city),
  };
  return row;
}

/** Completeness score used to keep the richer of two duplicates. */
export const richness = (r) =>
  ['description', 'phone', 'email', 'website', 'address', 'whatsapp', 'district', 'city', 'hours'].filter((k) => r[k]).length + (r.lat != null ? 1 : 0);

const rad = (d) => (d * Math.PI) / 180;
export function distM(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

/** Drops duplicates: same dedupe_key and either within 300 m or (one lacks coordinates and same state). Keeps the richer record. */
export function dedupe(rows) {
  const groups = new Map();
  const kept = [];
  const dropped = [];
  for (const r of [...rows].sort((a, b) => richness(b) - richness(a))) {
    const list = groups.get(r.dedupe_key) ?? [];
    const dup = list.find((o) =>
      (o.state == null || r.state == null || o.state === r.state) &&
      (o.lat != null && r.lat != null ? distM(o, r) < 300 : true));
    if (dup) { dropped.push({ dropped: r.source_key, kept: dup.source_key }); continue; }
    list.push(r); groups.set(r.dedupe_key, list); kept.push(r);
  }
  return { kept, dropped };
}
