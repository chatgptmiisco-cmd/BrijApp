// Local validation of supabase/proposed/20261214000000_seva_directory.sql against an in-memory Postgres (PGlite). Never touches Supabase.
// Run:  PGLITE_DIR=<folder containing node_modules/@electric-sql/pglite> node supabase/tests/seva_directory_validation.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.PGLITE_DIR;
if (!dir) { console.error('Set PGLITE_DIR to a folder that has @electric-sql/pglite installed.'); process.exit(2); }
const req = createRequire(path.join(dir, 'x.js'));
const { PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href);
const { pg_trgm } = await import(pathToFileURL(req.resolve('@electric-sql/pglite/contrib/pg_trgm')).href);

const db = new PGlite({ extensions: { pg_trgm } });
const A = '11111111-1111-1111-1111-111111111111'; // applicant / representative
const B = '22222222-2222-2222-2222-222222222222'; // stranger
const ADM = '33333333-3333-3333-3333-333333333333'; // admin

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema extensions; create schema auth; create schema storage;
  grant usage on schema public, extensions, auth, storage to anon, authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security; grant select, insert on storage.objects to anon, authenticated; grant select on storage.buckets to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
  create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
  insert into auth.users values ('${A}'), ('${B}'), ('${ADM}');
`);
await db.exec('create extension pg_trgm with schema extensions;').catch(() => undefined);
const sql = readFileSync(path.join(here, '../proposed/20261214000000_seva_directory.sql'), 'utf8').replace('create extension if not exists pg_trgm with schema extensions;', '');
await db.exec(sql);
await db.exec(`insert into public.seva_admins values ('${ADM}');`);
await db.exec(`
  insert into public.seva_orgs (name, org_type, categories, state, city, lat, lng, status, source_key, help_options) values
   ('Shri Gau Seva Trust', 'gaushala', '{gau_seva}', 'Uttar Pradesh', 'Vrindavan', 27.58, 77.69, 'listed', 'osm:node/1', '{volunteer}'),
   ('Hidden Suspended', 'ngo', '{other}', 'Uttar Pradesh', 'Agra', null, null, 'suspended', 'osm:node/2', '{}'),
   ('Verified Care', 'ngo', '{healthcare}', 'Rajasthan', 'Jaipur', 26.9, 75.8, 'verified', 'osm:node/3', '{donate}');
`);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
async function as(role, uid, fn) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
const rejects = async (p, m) => { try { await p; ok(false, m + ' (was allowed)'); } catch { ok(true, m); } };
const q = (s, params) => db.query(s, params).then((r) => r.rows);

// --- public read
const pub = await as('anon', null, () => q('select name from public.seva_orgs order by name'));
ok(pub.length === 2 && !pub.some((r) => r.name === 'Hidden Suspended'), 'anon sees listed+verified, not suspended');
await rejects(as('anon', null, () => q("insert into public.seva_orgs (name) values ('Evil')")), 'anon cannot insert organisations');
await rejects(as('authenticated', A, () => q("update public.seva_orgs set status='verified'")), 'authenticated cannot update organisations directly');
await rejects(as('authenticated', A, () => q("insert into public.seva_orgs (name, status) values ('Evil','verified')")), 'authenticated cannot insert organisations directly');
await rejects(as('anon', null, () => q('select * from public.seva_applications')), 'anon cannot read applications');
await rejects(as('anon', null, () => q('select * from public.seva_admins')), 'anon cannot read admins');

// --- search
const s1 = await as('anon', null, () => q("select name, distance_km from public.seva_search(p_q => 'gau')"));
ok(s1.length === 1 && s1[0].name === 'Shri Gau Seva Trust', 'search by name');
const s2 = await as('anon', null, () => q("select name from public.seva_search(p_category => 'healthcare')"));
ok(s2.length === 1 && s2[0].name === 'Verified Care', 'filter by category');
const s3 = await as('anon', null, () => q("select name, distance_km from public.seva_search(p_lat => 27.49, p_lng => 77.67, p_radius_km => 60, p_sort => 'nearest')"));
ok(s3.length === 1 && s3[0].name === 'Shri Gau Seva Trust' && s3[0].distance_km < 15, 'nearby radius filter (Brij)');
const s4 = await as('anon', null, () => q("select name from public.seva_search(p_help => 'donate')"));
ok(s4.length === 1 && s4[0].name === 'Verified Care', 'filter by contribution option');
const s5 = await as('anon', null, () => q("select name from public.seva_search(p_status => 'verified')"));
ok(s5.length === 1, 'verified-only filter');
const s6 = await as('anon', null, () => q("select name from public.seva_search(p_limit => 1, p_offset => 1)"));
ok(s6.length === 1, 'pagination offset');
const f1 = await as('anon', null, () => q("select * from public.seva_facets('state')"));
ok(f1.length === 2, 'state facets exclude suspended');

// --- application -> approval -> management
const doc = `${A}/reg.pdf`;
await rejects(as('authenticated', A, () => q(`select public.seva_submit_application('register', null, '{"name":"New Trust"}', array['${B}/x.pdf'], null)`)), "cannot attach someone else's document path");
const appId = (await as('authenticated', A, () => q(`select public.seva_submit_application('register', null, '{"name":"New Trust","city":"Mathura","categories":["religious"],"phone":"9876543210"}', array['${doc}'], 'hello') as id`)))[0].id;
ok(!!appId, 'applicant can submit');
await rejects(as('authenticated', B, () => q(`select public.seva_admin_review_application('${appId}', true, null)`)), 'non-admin cannot approve');
ok((await as('authenticated', B, () => q('select * from public.seva_applications'))).length === 0, 'stranger cannot read applications');
ok((await as('authenticated', A, () => q('select * from public.seva_applications'))).length === 1, 'applicant reads own application');
ok((await as('authenticated', ADM, () => q('select * from public.seva_applications'))).length === 1, 'admin reads applications');
await rejects(as('authenticated', A, () => q(`update public.seva_applications set status='approved'`)), 'applicant cannot approve own application');
await as('authenticated', ADM, () => q(`select public.seva_admin_review_application('${appId}', true, 'ok')`));
const created = await q("select id, status, origin from public.seva_orgs where name = 'New Trust'");
ok(created.length === 1 && created[0].status === 'verified' && created[0].origin === 'registered', 'approval creates verified registered org');
const orgId = created[0].id;
ok((await as('authenticated', A, () => q('select * from public.seva_org_managers'))).length === 1, 'approved applicant is a manager');

const r1 = (await as('authenticated', A, () => q(`select public.seva_update_org('${orgId}', '{"description":"We serve.","requirements":"Blankets"}') as r`)))[0].r;
ok(r1 === 'saved', 'non-material edit saved at once');
const row = (await q(`select description, requirements_confirmed_on from public.seva_orgs where id='${orgId}'`))[0];
ok(row.description === 'We serve.' && row.requirements_confirmed_on, 'edit applied and requirement date stamped');
const r2 = (await as('authenticated', A, () => q(`select public.seva_update_org('${orgId}', '{"phone":"111222333"}') as r`)))[0].r;
ok(r2 === 'review', 'material edit goes to review');
ok((await q(`select phone from public.seva_orgs where id='${orgId}'`))[0].phone === '9876543210', 'phone unchanged until approved');
await rejects(as('authenticated', B, () => q(`select public.seva_update_org('${orgId}', '{"description":"hacked"}')`)), 'stranger cannot edit organisation');
await rejects(as('authenticated', A, () => q(`select public.seva_update_org('${orgId}', '{"status":"verified"}')`)), 'status cannot be edited by representative');
await rejects(as('authenticated', A, () => q(`select public.seva_update_org('${orgId}', '{"lat":1}')`)), 'unlisted fields rejected');
const chId = (await q(`select id from public.seva_org_changes where org_id='${orgId}'`))[0].id;
await rejects(as('authenticated', A, () => q(`select public.seva_admin_review_change('${chId}', true)`)), 'representative cannot approve own change');
await as('authenticated', ADM, () => q(`select public.seva_admin_review_change('${chId}', true)`));
ok((await q(`select phone from public.seva_orgs where id='${orgId}'`))[0].phone === '111222333', 'approved material change applied');

// --- claim
const listed = (await q("select id from public.seva_orgs where name='Shri Gau Seva Trust'"))[0].id;
const claimId = (await as('authenticated', B, () => q(`select public.seva_submit_application('claim', '${listed}', '{}', array['${B}/proof.pdf'], null) as id`)))[0].id;
await rejects(as('authenticated', B, () => q(`select public.seva_submit_application('claim', '${listed}', '{}', array[]::text[], null)`)), 'one open claim per person per listing');
ok((await q(`select count(*)::int c from public.seva_org_managers where org_id='${listed}'`))[0].c === 0, 'claim alone grants no access');
await as('authenticated', ADM, () => q(`select public.seva_admin_review_application('${claimId}', true, null)`));
ok((await q(`select count(*)::int c from public.seva_org_managers where org_id='${listed}' and user_id='${B}'`))[0].c === 1, 'approved claim grants management');
const hiddenId = (await q("select id from public.seva_orgs where name='Hidden Suspended'"))[0].id;
await rejects(as('authenticated', A, () => q(`select public.seva_submit_application('claim', '${hiddenId}', '{}', array[]::text[], null)`)), 'cannot claim a hidden organisation');

// --- reports, suspend, merge, storage
await as('authenticated', A, () => q(`select public.seva_report_org('${listed}', 'closed', null)`));
await rejects(as('authenticated', A, () => q(`insert into public.seva_reports (org_id, user_id, reason) values ('${listed}','${B}','other')`)), 'cannot report as another user');
ok((await as('authenticated', B, () => q('select * from public.seva_reports'))).length === 0, 'reports are private');
await rejects(as('authenticated', A, () => q(`select public.seva_admin_set_status('${listed}', 'suspended')`)), 'non-admin cannot suspend');
await as('authenticated', ADM, () => q(`select public.seva_admin_set_status('${listed}', 'suspended')`));
ok((await as('anon', null, () => q("select * from public.seva_orgs where name='Shri Gau Seva Trust'"))).length === 0, 'suspended organisation hidden from public');
const dup = (await q("select id from public.seva_orgs where name='Verified Care'"))[0].id;
await as('authenticated', ADM, () => q(`select public.seva_admin_merge('${dup}', '${orgId}')`));
ok((await as('anon', null, () => q("select * from public.seva_orgs where name='Verified Care'"))).length === 0, 'merged duplicate hidden');

await as('authenticated', A, () => q(`insert into storage.objects (bucket_id, name) values ('seva-docs', '${A}/a.pdf')`));
await rejects(as('authenticated', A, () => q(`insert into storage.objects (bucket_id, name) values ('seva-docs', '${B}/a.pdf')`)), "cannot upload into another user's document folder");
ok((await as('authenticated', A, () => q("select * from storage.objects where bucket_id='seva-docs'"))).length === 0, 'applicant cannot read documents back');
ok((await as('authenticated', B, () => q("select * from storage.objects where bucket_id='seva-docs'"))).length === 0, 'stranger cannot read documents');
ok((await as('authenticated', ADM, () => q("select * from storage.objects where bucket_id='seva-docs'"))).length === 1, 'admin can read documents');
ok((await q("select public from storage.buckets where id='seva-docs'"))[0].public === false, 'seva-docs bucket is private');

// --- no money tables
const tables = (await q("select table_name from information_schema.tables where table_schema='public' and table_name like 'seva_%' order by 1")).map((r) => r.table_name);
ok(!tables.some((n) => /pay|donat|bank|wallet|order|contribution|volunteer/.test(n)), 'no payment / contribution / volunteer tables: ' + tables.join(','));
ok((await q("select count(*)::int c from information_schema.columns where table_schema='public' and table_name='seva_orgs' and column_name ~ 'bank|upi|account|donation|payment'"))[0].c === 0, 'no payment columns on organisations');


// --- generated import file (if the importer has been run): loads, is idempotent, imports nothing as verified
import { existsSync } from 'node:fs';
const importFile = path.join(here, '../../data/seva-ngo/out/seva_orgs_import.sql');
if (existsSync(importFile)) {
  await db.exec('truncate public.seva_orgs cascade;');
  const imp = readFileSync(importFile, 'utf8');
  await db.exec(imp);
  const n1 = (await q('select count(*)::int c from public.seva_orgs'))[0].c;
  await db.exec(imp);
  const n2 = (await q('select count(*)::int c from public.seva_orgs'))[0].c;
  ok(n1 > 0 && n1 === n2, 'import is idempotent (' + n1 + ' rows, unchanged on re-run)');
  ok((await q("select count(*)::int c from public.seva_orgs where status <> 'listed' or origin <> 'imported' or (array_length(help_options,1) is not null and (help_evidence is null or help_evidence = '{}'::jsonb)) or last_checked is not null"))[0].c === 0, 'imported rows are listed only, with help options only where evidence is recorded, and no last_checked');
  ok((await q('select count(*)::int c from public.seva_orgs where jsonb_array_length(sources) = 0'))[0].c === 0, 'every imported row keeps a source reference');
  console.log('imported rows loaded:', n1);
}

console.log(`seva_directory validation: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
