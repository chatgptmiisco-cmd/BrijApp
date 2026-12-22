// Runs the migration + validation on an in-memory Postgres (PGlite). Usage: node bhakti_sangrah_validate.mjs  (needs @electric-sql/pglite; installed outside the repo)
import { PGlite } from '@electric-sql/pglite'; import fs from 'node:fs'; import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const db = new PGlite();
await db.exec(fs.readFileSync(path.join(dir, '../proposed/test/00_supabase_stubs.sql'), 'utf8'));
await db.exec(`create schema if not exists storage; create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
 create table if not exists storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security; grant usage on schema storage to anon, authenticated; grant select on storage.objects to anon, authenticated;
 do $$ begin if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if; end $$;`);
await db.exec(fs.readFileSync(path.join(dir, '../migrations/20261212000000_bhakti_sangrah.sql'), 'utf8'));
console.log('migration applied; buckets:', (await db.query('select id, public from storage.buckets order by 1')).rows.map(r => r.id + (r.public ? ':public' : ':private')).join(', '));
const r = await db.exec(fs.readFileSync(path.join(dir, 'bhakti_sangrah_validation.sql'), 'utf8'));
console.log(r[r.length - 1].rows[0].result);
