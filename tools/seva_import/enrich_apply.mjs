// Applies crawl findings, written descriptions, researched records and licensed images onto directory rows.
// Rule: a value is applied only if a source stated it; every applied field gets a field-level source reference.
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { cleanEmail, cleanPhone, cleanWebsite, dedupeKey } from './normalize.mjs';
import { geoFromText } from './geo.mjs';

export const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, '').toLowerCase(); } catch { return null; } };
const today = () => new Date().toISOString().slice(0, 10);
const setField = (row, field, value, url, retrieved) => {
  row[field] = value;
  row.field_sources = { ...(row.field_sources ?? {}), [field]: { url, retrieved } };
};
const readJsonl = async (file) => (await readFile(file, 'utf8')).split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);

/** Crawl findings -> row fields (only when the row has none). */
export async function applyWebFindings(rows, dir) {
  const bySource = new Map(rows.map((r) => [r.source_key, r]));
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.json')); } catch { return { applied: 0 }; }
  let applied = 0;
  for (const f of files) {
    const e = JSON.parse(await readFile(path.join(dir, f), 'utf8'));
    const row = bySource.get(e.source_key);
    if (!row || !e.findings) continue;
    const fd = e.findings, when = e.retrieved ?? today();
    const domain = hostOf(e.website);
    let touched = false;
    const phone = fd.phones.find((p) => !p.weak) ?? fd.phones.find((p) => /contact|reach/i.test(p.url));
    if (!row.phone && phone && cleanPhone(phone.value)) { setField(row, 'phone', cleanPhone(phone.value), phone.url, when); touched = true; }
    const mail = fd.emails.find((m) => hostOf('http://' + m.value.split('@')[1]) === domain) ?? fd.emails.find((m) => !/(gmail|yahoo|hotmail|outlook|rediff)\./i.test(m.value)) ?? fd.emails[0];
    if (!row.email && mail && cleanEmail(mail.value)) { setField(row, 'email', cleanEmail(mail.value), mail.url, when); touched = true; }
    const wa = fd.whatsapp[0];
    if (!row.whatsapp && wa) { setField(row, 'whatsapp', '+' + (wa.value.length === 10 ? '91' : '') + wa.value, wa.url, when); touched = true; }
    if (!row.reg_number && fd.reg && /\d/.test(fd.reg.value)) { setField(row, 'reg_number', fd.reg.value.split(' ')[0].replace(/[.,;]+$/, ''), fd.reg.url, when); touched = true; }
    if (!row.darpan_id && fd.darpan) { setField(row, 'darpan_id', fd.darpan.value, fd.darpan.url, when); touched = true; }
    if (fd.certs.length && !(row.certifications?.length)) { row.certifications = fd.certs.map((c) => c.value); row.field_sources = { ...(row.field_sources ?? {}), certifications: { url: fd.certs[0].url, retrieved: when } }; touched = true; }
    if (!row.address && fd.address && !fd.address.weak) { setField(row, 'address', fd.address.value.slice(0, 300), fd.address.url, when); touched = true; }
    if (!row.pincode && fd.pins.length === 1) { row.pincode = fd.pins[0]; touched = true; }
    if (!row.founded_year && fd.foundingYear) { setField(row, 'founded_year', fd.foundingYear.value, fd.foundingYear.url, when); touched = true; }
    if (Object.keys(fd.social).length && !Object.keys(row.social ?? {}).length) { row.social = fd.social; touched = true; }
    const help = (row.help_options ?? []).slice();
    const ev = { ...(row.help_evidence ?? {}) };
    for (const [k, url] of Object.entries(fd.help)) if (url && !help.includes(k)) { help.push(k); ev[k] = url; }
    if (help.length !== (row.help_options ?? []).length) { row.help_options = help; row.help_evidence = ev; touched = true; }
    if (touched) {
      row.last_checked = null; // our own team has not checked it; `web_checked` records the automated read
      row.web_checked = when;
      row.sources = [...(row.sources ?? []).filter((s) => s.name !== 'Organisation website'), { name: 'Organisation website', url: e.website, licence: 'facts read from the organisation\'s own pages', retrieved: when }];
      applied++;
    }
  }
  return { applied };
}

/** Descriptions written by us (original wording) from crawl text: enrich/descriptions/*.jsonl {source_key, description, mission?, services?, activities?, categories?} */
export async function applyDescriptions(rows, dir) {
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.jsonl')); } catch { return { applied: 0 }; }
  const bySource = new Map(rows.map((r) => [r.source_key, r]));
  let applied = 0;
  for (const f of files) for (const d of await readJsonl(path.join(dir, f))) {
    const row = bySource.get(d.source_key);
    if (!row || !d.description || d.description.length < 40) continue;
    const url = row.website ?? row.sources?.[0]?.url;
    row.description = d.description.slice(0, 600); row.description_lang = 'en';
    row.field_sources = { ...(row.field_sources ?? {}), description: { url, retrieved: d.retrieved ?? today(), note: 'written by Brij from the organisation\'s own pages' } };
    for (const k of ['mission']) if (d[k] && !row[k]) row[k] = d[k].slice(0, 600);
    for (const k of ['services', 'activities']) if (Array.isArray(d[k]) && d[k].length && !(row[k]?.length)) row[k] = d[k].slice(0, 12).map((x) => String(x).slice(0, 120));
    if (Array.isArray(d.categories) && d.categories.length && row.categories.length === 1 && row.categories[0] === 'other') row.categories = d.categories;
    applied++;
  }
  return { applied };
}

/** Researched records (confidence "confirmed" only are published; "lead" records are kept out of the directory). */
export async function mergeResearch(rows, dir) {
  let files = [];
  try { files = (await readdir(dir)).filter((f) => /^brij_.*\.jsonl$/.test(f) || /^research_.*\.jsonl$/.test(f)); } catch { return { added: 0, merged: 0, leads: 0 }; }
  const byHost = new Map(), byKey = new Map();
  for (const r of rows) { const h = hostOf(r.website); if (h) byHost.set(h, r); byKey.set(r.dedupe_key, r); }
  let added = 0, merged = 0, leads = 0;
  for (const f of files) for (const x of await readJsonl(path.join(dir, f))) {
    if (x.confidence !== 'confirmed' || !x.name) { leads++; continue; }
    const when = (x.sources?.[0]?.retrieved) ?? today();
    const fsrc = {};
    for (const s of x.sources ?? []) for (const fld of s.fields ?? []) fsrc[fld] = { url: s.url, retrieved: s.retrieved ?? when };
    const row = {
      name: x.name, org_type: x.org_type ?? 'other', description: x.description ?? null, description_lang: x.description ? 'en' : null, mission: x.mission ?? null,
      founded_year: x.founded_year ?? null, categories: x.categories?.length ? x.categories : ['other'], services: x.services ?? [], activities: x.activities ?? [],
      help_options: (x.help_options ?? []).filter((h) => ['volunteer', 'services', 'goods', 'donate'].includes(h)), help_note: x.help_note ?? null,
      requirements: x.requirements ?? null, requirements_confirmed_on: x.requirements && x.requirements_date ? x.requirements_date : null,
      country: 'IN', state: x.state ?? null, district: x.district ?? null, city: x.city ?? null, address: x.address ?? null, pincode: x.pincode ?? null,
      lat: x.lat ?? null, lng: x.lng ?? null, hours: x.hours ?? null, phone: cleanPhone(x.phone), whatsapp: cleanPhone(x.whatsapp), email: cleanEmail(x.email), website: cleanWebsite(x.website),
      social: x.social ?? {}, reg_number: x.reg_number ?? null, reg_authority: x.reg_authority ?? null, darpan_id: x.darpan_id ?? null, certifications: x.certifications ?? [],
      status: 'listed', origin: 'imported', source_key: 'research:' + createHash('sha1').update(x.name.toLowerCase() + '|' + (x.city ?? '')).digest('hex').slice(0, 12),
      sources: (x.sources ?? []).map((s) => ({ name: s.name, url: s.url, licence: 'facts read from the cited public page', retrieved: s.retrieved ?? when })),
      field_sources: fsrc, last_checked: null, web_checked: when, dedupe_key: dedupeKey(x.name, x.city), help_evidence: {},
    };
    for (const h of row.help_options) { const s = (x.sources ?? []).find((s) => (s.fields ?? []).includes('help_options')); if (s) row.help_evidence[h] = s.url; }
    const hit = (row.website && byHost.get(hostOf(row.website))) || byKey.get(row.dedupe_key);
    if (hit) {
      for (const [k, v] of Object.entries(row)) {
        if (['source_key', 'status', 'origin', 'dedupe_key', 'sources', 'field_sources'].includes(k)) continue;
        const empty = v == null || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
        if (!empty && (hit[k] == null || (Array.isArray(hit[k]) && hit[k].length === 0) || k === 'categories' && hit[k].length === 1 && hit[k][0] === 'other' || k === 'description' || k === 'description_lang')) hit[k] = v;
      }
      hit.sources = [...(hit.sources ?? []), ...row.sources]; hit.field_sources = { ...(hit.field_sources ?? {}), ...fsrc }; hit.web_checked = when;
      hit.help_evidence = { ...(row.help_evidence ?? {}), ...(hit.help_evidence ?? {}) };
      for (const h of hit.help_options ?? []) if (!hit.help_evidence[h]) hit.help_options = hit.help_options.filter((x) => x !== h); // an option without recorded evidence is not published
      merged++;
    } else { rows.push(row); byKey.set(row.dedupe_key, row); const h = hostOf(row.website); if (h) byHost.set(h, row); added++; }
  }
  return { added, merged, leads };
}

/** Wikimedia Commons logos / photos with a reuse-permitting licence. */
export function applyCommons(rows, commons) {
  const OK = /^(CC0|Public domain|PD|CC BY(-SA)? [\d.]+|CC BY(-SA)?|CC-BY(-SA)?)/i;
  const byQid = new Map(rows.filter((r) => r.source_key.startsWith('wikidata:')).map((r) => [r.source_key.slice(9), r]));
  let logos = 0, photos = 0;
  for (const [qid, f] of Object.entries(commons.files)) {
    const row = byQid.get(qid);
    if (!row) continue;
    const usable = (name) => { const i = name && commons.info[name.replace(/ /g, '_')]; return i && i.licence && OK.test(i.licence) && !/(nonfree|fair use|logo.*trademark)/i.test(i.restrictions) ? i : null; };
    const url = (n) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(n.replace(/ /g, '_')) + '?width=600';
    const who = (i) => { const w = (i.artist || i.credit || 'Wikimedia Commons contributor').trim(); const h = w.length / 2; return w.length % 2 === 0 && w.slice(0, h) === w.slice(h) ? w.slice(0, h) : w; };
    const credit = (n, i) => `${who(i)} / ${i.licence} / Wikimedia Commons (File:${n})`;
    const li = usable(f.logo);
    if (li) { row.logo_url = url(f.logo); row.logo_credit = credit(f.logo, li); logos++; }
    const pi = usable(f.img);
    if (pi) { row.photos = [url(f.img)]; row.photo_credits = [{ url: url(f.img), credit: credit(f.img, pi), licence: pi.licence, licence_url: pi.licenceUrl ?? null }]; photos++; }
  }
  return { logos, photos };
}

/** Derive state/district from the written address / city when coordinates did not provide them. */
export function deriveGeography(rows, gaz) {
  let n = 0;
  for (const r of rows) {
    if (r.lat != null) { r.geo_basis = 'coordinates'; continue; }
    if (r.state && r.district) { r.geo_basis = 'address'; continue; }
    const g = geoFromText(gaz, [r.address, r.city, r.state, r.district].filter(Boolean).join(', '));
    let changed = false;
    if (!r.state && g.state) { r.state = g.state; changed = true; }
    if (!r.district && g.district && (!r.state || g.state === r.state || !g.state)) { r.district = g.district; changed = true; }
    if (r.state || r.district) r.geo_basis = 'address';
    if (changed) n++;
  }
  return { derived: n };
}
