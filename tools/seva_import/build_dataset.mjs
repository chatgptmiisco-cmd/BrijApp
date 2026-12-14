// Builds the directory dataset from every collected source and writes data/seva-ngo/out/.
//   seva_orgs.jsonl         one organisation per line (interchange format)
//   seva_orgs_import.sql    idempotent upsert keyed on source_key (NOT applied anywhere automatically)
//   stats.json              coverage / completeness statistics
// Order: OSM tiles + Wikidata + extra/*.jsonl -> researched records -> website findings -> written descriptions -> licensed images
//        -> geography from addresses -> de-duplication.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { normalizeOsm, dedupe } from './normalize.mjs';
import { loadLocator, loadGazetteer } from './geo.mjs';
import { wikidataRows } from './wikidata.mjs';
import { applyWebFindings, applyDescriptions, mergeResearch, applyCommons, deriveGeography } from './enrich_apply.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo');
const OUT = path.join(ROOT, 'out');
await mkdir(OUT, { recursive: true });
const locate = loadLocator(path.join(ROOT, 'boundaries'));
const gaz = loadGazetteer(path.join(ROOT, 'boundaries'));
const report = {};
let outsideIndia = 0, rawCount = 0;
const seenKeys = new Set();
const sourcesUsed = new Set();
let rows = [];

for (const f of (await readdir(path.join(ROOT, 'raw'))).filter((x) => /^osm_.*\.json$/.test(x))) {
  const j = JSON.parse(await readFile(path.join(ROOT, 'raw', f), 'utf8'));
  rawCount += j.elements.length;
  for (const el of j.elements) {
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
    const geo = locate(lat, lng);
    if (!geo) { outsideIndia++; continue; }
    const r = normalizeOsm(el, geo, (j.__fetched_at ?? '').slice(0, 10));
    if (r && !seenKeys.has(r.source_key)) { seenKeys.add(r.source_key); rows.push(r); sourcesUsed.add('OpenStreetMap (Overpass API), ODbL'); }
  }
}
try {
  const wd = JSON.parse(await readFile(path.join(ROOT, 'raw', 'wikidata.json'), 'utf8'));
  rawCount += wd.bindings.length;
  rows.push(...wikidataRows(wd.bindings, locate, (wd.__fetched_at ?? '').slice(0, 10)));
  sourcesUsed.add('Wikidata (SPARQL), CC0');
} catch { /* wikidata not fetched */ }
try {
  for (const f of await readdir(path.join(ROOT, 'extra'))) for (const line of (await readFile(path.join(ROOT, 'extra', f), 'utf8')).split('\n').filter(Boolean)) rows.push(JSON.parse(line));
} catch { /* no extra sources */ }

for (const r of rows) { r.field_sources ??= {}; r.help_evidence ??= {}; r.services ??= []; r.activities ??= []; r.help_options ??= []; r.certifications ??= []; r.photos ??= []; }
report.research = await mergeResearch(rows, path.join(ROOT, 'research'));
report.web = await applyWebFindings(rows, path.join(ROOT, 'enrich', 'web'));
report.descriptions = await applyDescriptions(rows, path.join(ROOT, 'enrich', 'descriptions'));
try { report.commons = applyCommons(rows, JSON.parse(await readFile(path.join(ROOT, 'raw', 'commons.json'), 'utf8'))); sourcesUsed.add('Wikimedia Commons (images, licence kept per file)'); } catch { /* none */ }
report.geography = deriveGeography(rows, gaz);
if (report.web.applied) sourcesUsed.add("Organisations' own websites (facts read from their pages)");
if (report.research.added || report.research.merged) sourcesUsed.add('Manual web research (official pages cited per record)');

const { kept: allKept, dropped } = dedupe(rows);
// Records the owner removed from the directory (kept in the archive) are never re-imported.
let excluded = new Set();
try { excluded = new Set(JSON.parse(await readFile(path.join(ROOT, 'excluded_source_keys.json'), 'utf8')).keys); } catch { /* none */ }
// Publication gate (owner rule, 2026-12-11): only records with a contact channel, a location a source states (coordinates or a street
// address) and, for Wikidata records, a description confirming a service organisation. Everything else is held back in out/held_back.jsonl.
const gateReasons = (r) => [
  ...(r.source_key.startsWith('wikidata:') && !r.description ? ['not_confirmed_service_org'] : []),
  ...(r.lat == null && !r.address ? ['approximate_or_missing_location'] : []),
  ...(!(r.phone || r.whatsapp || r.email || r.website) ? ['no_contact_information'] : []),
];
const heldBack = [];
const kept = allKept.filter((r) => {
  if (excluded.has(r.source_key)) return false;
  const why = gateReasons(r);
  if (why.length) { heldBack.push({ ...r, removal_reasons: why }); return false; }
  return true;
});
report.excluded = allKept.length - kept.length;
await writeFile(path.join(OUT, 'held_back.jsonl'), heldBack.map((r) => JSON.stringify(r)).join('\n') + '\n');
kept.sort((a, b) => (a.state ?? '').localeCompare(b.state ?? '') || a.name.localeCompare(b.name));
await writeFile(path.join(OUT, 'seva_orgs.jsonl'), kept.map((r) => JSON.stringify(r)).join('\n') + '\n');
await writeFile(path.join(OUT, 'duplicates_dropped.json'), JSON.stringify(dropped, null, 1));

// ---- SQL
const q = (v) => (v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'");
const arr = (a) => (a?.length ? `array[${a.map(q).join(',')}]::text[]` : "'{}'::text[]");
const ARRAYS = new Set(['categories', 'services', 'activities', 'help_options', 'photos', 'certifications']);
const JSONB = new Set(['social', 'sources', 'field_sources', 'help_evidence', 'photo_credits']);
const DATES = new Set(['last_checked', 'web_checked', 'requirements_confirmed_on']);
const NUMS = new Set(['founded_year', 'lat', 'lng']);
const COLS = ['name', 'org_type', 'description', 'description_lang', 'mission', 'founded_year', 'categories', 'services', 'activities', 'help_options', 'help_note', 'requirements', 'requirements_confirmed_on',
  'country', 'state', 'district', 'city', 'address', 'pincode', 'lat', 'lng', 'geo_basis', 'hours', 'phone', 'whatsapp', 'email', 'website', 'social', 'reg_number', 'reg_authority', 'darpan_id', 'certifications',
  'logo_url', 'logo_credit', 'photos', 'photo_credits', 'status', 'origin', 'source_key', 'sources', 'field_sources', 'help_evidence', 'last_checked', 'web_checked', 'dedupe_key'];
const val = (r, c) => {
  const v = r[c];
  if (ARRAYS.has(c)) return arr(v);
  if (JSONB.has(c)) return q(JSON.stringify(v ?? (c === 'sources' || c === 'photo_credits' ? [] : {}))) + '::jsonb';
  if (NUMS.has(c)) return v == null ? 'null' : String(v);
  if (DATES.has(c)) return v == null ? 'null' : q(v) + '::date';
  return q(v);
};
const KEEP = new Set(['status', 'origin', 'source_key', 'last_checked']); // never refreshed by a re-import
const REFRESH = COLS.filter((c) => !KEEP.has(c));
let sql = `-- Generated by tools/seva_import/build_dataset.mjs. Idempotent. Run with the service role only, after the owner approves the seva_directory migration.\n-- Imported rows are 'listed' (Publicly Listed). Nothing here marks an organisation verified.\nbegin;\n`;
for (let i = 0; i < kept.length; i += 100) {
  const chunk = kept.slice(i, i + 100);
  sql += `insert into public.seva_orgs (${COLS.join(',')}) values\n` + chunk.map((r) => '(' + COLS.map((c) => val(r, c)).join(',') + ')').join(',\n') +
    `\non conflict (source_key) where source_key is not null do update set ${REFRESH.map((c) => `${c}=excluded.${c}`).join(', ')}\n where public.seva_orgs.origin = 'imported' and public.seva_orgs.status = 'listed';\n`;
}
sql += 'commit;\n';
await writeFile(path.join(OUT, 'seva_orgs_import.sql'), sql);

// ---- stats
const BRIJ_TOWNS = /\b(mathura|vrindavan|vrindaban|brindavan|govardhan|goverdhan|barsana|nandgaon|gokul|mahavan|baldeo|radha ?kund|chhata|kosi|farah|raya|bharatpur|deeg|kaman|palwal|hodal|braj|brij)\b/i;
const isBrij = (r) => (r.lat != null && Math.hypot((r.lat - 27.4924) * 111, (r.lng - 77.6737) * 98) <= 60) || BRIJ_TOWNS.test([r.city, r.district, r.address].filter(Boolean).join(' ')) || (r.state === 'Uttar Pradesh' && r.district === 'Mathura');
const count = (fn) => kept.filter(fn).length;
const by = (fn, list = kept) => { const m = {}; for (const r of list) for (const k of [].concat(fn(r) ?? [])) m[k] = (m[k] ?? 0) + 1; return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1])); };
const meaningful = (r) => r.description && r.description.length >= 60;
const located = (r) => !!(r.state && (r.city || r.district)); // coordinates are not required
const direct = (r) => r.phone || r.email || r.whatsapp;
const brij = kept.filter(isBrij), up = kept.filter((r) => r.state === 'Uttar Pradesh');
const block = (list) => ({
  organisations: list.length, meaningful_description: list.filter(meaningful).length, phone: list.filter((r) => r.phone).length, whatsapp: list.filter((r) => r.whatsapp).length,
  email: list.filter((r) => r.email).length, website: list.filter((r) => r.website).length, complete_address: list.filter((r) => r.address && r.city && r.pincode).length,
  any_address: list.filter((r) => r.address).length, state_assigned: list.filter((r) => r.state).length, district_assigned: list.filter((r) => r.district).length,
  confirmed_coordinates: list.filter((r) => r.lat != null).length, registration_number: list.filter((r) => r.reg_number || r.darpan_id).length,
  photographs_or_logos_permitted: list.filter((r) => r.logo_url || r.photos?.length).length, confirmed_volunteering: list.filter((r) => r.help_options?.includes('volunteer')).length,
  confirmed_contribution_options: list.filter((r) => r.help_options?.length).length, current_requirements: list.filter((r) => r.requirements).length, source_reference: list.filter((r) => r.sources?.length).length,
  field_level_sources: list.filter((r) => Object.keys(r.field_sources ?? {}).length).length,
  useful_profile_any_contact: list.filter((r) => meaningful(r) && located(r) && (direct(r) || r.website)).length,
  useful_profile_direct_contact: list.filter((r) => meaningful(r) && located(r) && direct(r)).length,
  useful_profile_website_only: list.filter((r) => meaningful(r) && located(r) && !direct(r) && r.website).length,
});
const stats = {
  generated: new Date().toISOString().slice(0, 10), raw_records: rawCount, skipped_outside_india_boundary: outsideIndia, duplicates_dropped: dropped.length, pipeline_report: report,
  all: block(kept), brij_region: block(brij), uttar_pradesh: block(up),
  by_status: by((r) => r.status), by_origin: by((r) => r.origin), by_state: by((r) => r.state ?? '(unassigned)'), by_district_top: Object.fromEntries(Object.entries(by((r) => r.district ?? '(unassigned)')).slice(0, 40)),
  by_category: by((r) => r.categories), by_type: by((r) => r.org_type), geo_basis: by((r) => r.geo_basis ?? '(none)'), brij_by_district: by((r) => r.district ?? '(unassigned)', brij),
  states_covered: new Set(kept.map((r) => r.state).filter(Boolean)).size, data_sources: [...sourcesUsed, 'geoBoundaries India ADM1/ADM2 (ODbL) - used only to assign state and district'],
};
await writeFile(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 2));
console.log(JSON.stringify({ all: stats.all, brij: stats.brij_region, up: stats.uttar_pradesh, report, states: stats.states_covered }, null, 1));
