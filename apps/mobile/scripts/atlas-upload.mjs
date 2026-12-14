// Uploads the PUBLIC-tier Braj Atlas read model to Supabase (project dptvnpbwbmyjwydqevyh, shared by dev/staging/production).
//   node scripts/atlas-upload.mjs                 write the SQL chunks only (data/braj-atlas/out/public_upload/), nothing is sent
//   node scripts/atlas-upload.mjs --migrate       apply supabase/migrations/20261215000000_braj_atlas_read_model.sql (additive) and record it
//   node scripts/atlas-upload.mjs --apply         upsert the public rows, delete rows that left the public set, then verify counts
// Credentials: the Supabase CLI login in ~/.supabase/access-token (never printed). Restricted-tier rows are refused here and by table constraints.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildIndex } from '../src/features/atlas/search.ts';
import { createAtlasService, evidenceIds, slimItem } from '../src/features/atlas/atlas-service.ts';
import { latinLabel } from '../src/features/atlas/text.ts';
import { curate, scorePlace, thumbFile } from '../src/features/atlas/curation.ts';
import { BRIJ_TOWNS } from '../src/core/presence/braj-towns.ts';

const REF = 'dptvnpbwbmyjwydqevyh';
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const publicBundle = JSON.parse(readFileSync(here('../src/features/atlas/atlas-public.generated.json'), 'utf8'));
const MIGRATIONS = ['20261215000000_braj_atlas_read_model', '20261216000000_braj_atlas_famous_by_town'];

// ---- hard guards: only the public tier, nothing restricted, withheld claim text stays withheld
const bundle0 = publicBundle;
if (bundle0.schema !== 2 || bundle0.tier !== 'public_candidate') throw new Error('not a schema-2 public-tier bundle');
for (const p of bundle0.places) if (p.tier !== 'public_candidate') throw new Error(`restricted record in public bundle: ${p.id}`);
for (const p of bundle0.places) if (!['L', 'S', 'F'].includes(p.k)) throw new Error(`unsupported kind ${p.k} for ${p.id}`);
for (const [id, c] of Object.entries(bundle0.claims)) if (c.w && c.t) throw new Error(`claim ${id} should have its text withheld`);

// ---- curation: only famous places, each bound to a town; everything else is archived and removed from Supabase
const curated = curate(bundle0.places);
const keep = new Map(curated.map((c) => [c.id, c]));
const keptPlaces = bundle0.places.filter((p) => keep.has(p.id));
const keptClaimIds = new Set(keptPlaces.flatMap((p) => evidenceIds(p)));
const bundle = {
  ...bundle0,
  places: keptPlaces,
  claims: Object.fromEntries(Object.entries(bundle0.claims).filter(([id]) => keptClaimIds.has(id))),
};
const svc = createAtlasService(bundle);
const townCounts = BRIJ_TOWNS.map((t) => ({ id: t.id, total: curated.filter((c) => c.town === t.id).length })).filter((t) => t.total > 0);
const meta = { ...svc.meta(), attribution: bundle.attribution, towns: townCounts };
const idx = new Map(buildIndex(bundle.places).map((x) => [x.place.id, x]));
const dest = new Set(bundle.groups.filter((g) => g.dest).map((g) => g.id));

const q = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]::text[]` : "'{}'::text[]");
const jb = (o) => {
  const t = JSON.stringify(o);
  if (t.includes('$j$')) throw new Error('json contains the dollar-quote tag');
  return `$j$${t}$j$::jsonb`;
};
const num = (v) => (v === null || v === undefined ? 'null' : String(v));

const placeRows = bundle.places.map((p) => {
  const ix = idx.get(p.id);
  return `(${q(p.id)},'public_candidate',${q(p.k)},${q(p.g)},${dest.has(p.g)},${q(p.cat)},${q(p.st)},${q(p.di)},${q(p.set)},${q(p.gp)},${num(p.lat)},${num(p.lon)},${q(keep.get(p.id).town)},${keep.get(p.id).rank},${q(thumbFile(p))},${q(latinLabel(p.n.en, p.n.raw))},${q((p.n.en ?? p.n.raw ?? p.id).toLowerCase())},${arr(ix.texts)},${arr(ix.keys)},${q(ix.area)},${arr(evidenceIds(p))},${jb({ ...slimItem(p), town: keep.get(p.id).town, ...(thumbFile(p) ? { img: thumbFile(p) } : {}) })},${jb(p)})`;
});
const PLACE_COLS = 'id,tier,kind,grp,dest,cat,state,district,settlement,geo_precision,lat,lon,town,rank,img,label,sort_name,texts,keys,area,evidence_ids,item,doc';
const PLACE_UPSERT = `on conflict (id) do update set ${PLACE_COLS.split(',').filter((c) => c !== 'id').map((c) => `${c}=excluded.${c}`).join(',')}`;

const stmts = [];
const MAX = 350_000;
let cur = [];
let size = 0;
const flush = () => {
  if (cur.length) stmts.push(`insert into public.atlas_places (${PLACE_COLS}) values ${cur.join(',')} ${PLACE_UPSERT};`);
  cur = [];
  size = 0;
};
for (const r of placeRows) {
  if (size + r.length > MAX) flush();
  cur.push(r);
  size += r.length;
}
flush();
const claimRows = Object.entries(bundle.claims).map(([id, c]) => `(${q(id)},${jb(c)})`);
for (let i = 0; i < claimRows.length; i += 300) stmts.push(`insert into public.atlas_claims (id,doc) values ${claimRows.slice(i, i + 300).join(',')} on conflict (id) do update set doc=excluded.doc;`);
for (const r of bundle.routes) stmts.push(`insert into public.atlas_routes (code,doc) values (${q(r.code)},${jb(r)}) on conflict (code) do update set doc=excluded.doc;`);
stmts.push(`insert into public.atlas_meta (id,doc,loaded_at) values (1,${jb(meta)},now()) on conflict (id) do update set doc=excluded.doc, loaded_at=now();`);
// full sync: whatever is not in the public set any longer is removed
stmts.push(`delete from public.atlas_places where id <> all (${arr(bundle.places.map((p) => p.id))});`);
stmts.push(`delete from public.atlas_claims where id <> all (${arr(Object.keys(bundle.claims))});`);
stmts.push(`delete from public.atlas_routes where code <> all (${arr(bundle.routes.map((r) => r.code))});`);

const outDir = here('../../../data/braj-atlas/out/public_upload/');
mkdirSync(outDir, { recursive: true });
stmts.forEach((s, i) => writeFileSync(`${outDir}${String(i + 1).padStart(3, '0')}.sql`, s));
const digest = createHash('sha256').update(stmts.join('\n')).digest('hex');
writeFileSync(`${outDir}_summary.json`, JSON.stringify({ places: bundle.places.length, claims: claimRows.length, routes: bundle.routes.length, statements: stmts.length, sha256: digest, project: REF }, null, 1));
console.log(`prepared ${stmts.length} statements: ${bundle.places.length} places, ${claimRows.length} claims, ${bundle.routes.length} routes -> ${outDir}`);


// ---- archive: every public-tier record NOT used in the app is written to BrijApp/braj-atlas-restricted-archive/07_not_used_in_app
// (full records, claims, a CSV index with the reason, a manifest) BEFORE it is removed from Supabase.
function archiveUnused() {
  const root = here('../../../../braj-atlas-restricted-archive/07_not_used_in_app/');
  mkdirSync(`${root}by_group/`, { recursive: true });
  const unused = bundle0.places.filter((p) => !keep.has(p.id));
  const groups = {};
  const csv = ['id,name_en,name_hi,group,kind,state,district,lat,lon,fame_score,reason'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  for (const p of unused) {
    (groups[p.g] ??= []).push(p);
    const { score } = scorePlace(p);
    const reason = p.k !== 'L' ? 'settlement point (not a destination)' : !['temple','water','ghat','forest','leela','ashram','baithak','samadhi','hill','monument','stop','seva'].includes(p.g) ? `group ${p.g} (visitor facility / village), not a famous destination` : !p.n.en ? 'no English name' : score < 5 ? `low fame score ${score}` : 'no town assignable or town cap reached';
    csv.push([p.id, p.n.en ?? p.n.raw, p.n.hi, p.g, p.k, p.st, p.di, p.lat, p.lon, score, reason].map(esc).join(','));
  }
  const files = [];
  for (const [g, list] of Object.entries(groups)) {
    const ids = new Set(list.flatMap((p) => evidenceIds(p)));
    writeFileSync(`${root}by_group/${g}.json`, JSON.stringify({ group: g, count: list.length, places: list, claims: Object.fromEntries(Object.entries(bundle0.claims).filter(([id]) => ids.has(id))) }));
    files.push({ file: `by_group/${g}.json`, count: list.length });
  }
  writeFileSync(`${root}unused_places_index.csv`, '﻿' + csv.join('\n'));
  writeFileSync(`${root}MANIFEST.json`, JSON.stringify({ created: new Date().toISOString(), publicTierPlaces: bundle0.places.length, keptInApp: keep.size, archived: unused.length, files }, null, 1));
  writeFileSync(`${root}README.md`, `# Public-tier records not used in the app\n\nThese ${unused.length} records passed the public-candidate gate but are not famous destinations, so they were removed from the Supabase read model (kept: ${keep.size}, the curated places shown per town).\n\n* \`unused_places_index.csv\`: one row per record with the reason it is not used.\n* \`by_group/*.json\`: full records and their supporting claims, ready to be re-uploaded.\n* To bring any back: lower \`MIN_SCORE\` / raise \`PER_TOWN_CAP\` in \`apps/mobile/src/features/atlas/curation.ts\` (or add ids), then \`node scripts/atlas-upload.mjs --apply\` from \`apps/mobile\`.\n* The restricted tier (not for the app) lives in the sibling folders 01 to 06.\n`);
  console.log(`archived ${unused.length} unused public-tier records -> ${root}`);
}
if (process.argv.includes('--archive') || process.argv.includes('--apply')) archiveUnused();

async function run(sql) {
  const token = readFileSync(`${homedir()}/.supabase/access-token`, 'utf8').trim();
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

if (process.argv.includes('--migrate')) {
  for (const MIGRATION of MIGRATIONS) {
    const version = MIGRATION.slice(0, 14);
    await run(readFileSync(here(`../../../supabase/migrations/${MIGRATION}.sql`), 'utf8'));
    await run(`insert into supabase_migrations.schema_migrations (version, name) values ('${version}','${MIGRATION.slice(15)}') on conflict (version) do nothing`);
    console.log(`migration ${MIGRATION} applied and recorded`);
  }
}
if (process.argv.includes('--apply')) {
  for (const [i, s] of stmts.entries()) {
    await run(s);
    process.stdout.write(`\rapplied ${i + 1}/${stmts.length}`);
  }
  console.log('');
  const c = await run(`select (select count(*) from public.atlas_places) p, (select count(*) from public.atlas_places where mapped) m, (select count(*) from public.atlas_claims) c, (select count(*) from public.atlas_routes) r, (select count(*) from public.atlas_places where tier <> 'public_candidate') restricted`);
  console.log('remote counts', JSON.stringify(c[0]));
  if (Number(c[0].p) !== bundle.places.length || Number(c[0].restricted) !== 0) throw new Error('remote counts do not match the curated set');
}
