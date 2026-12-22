-- Minimal stand-ins for the Supabase platform objects the migrations rely on (roles, auth, storage, realtime).
-- They mirror the REAL project, read-only inspected 2026-12-09: roles anon/authenticated (no bypassrls) and
-- service_role (bypassrls); auth.uid() from the JWT claims; public default privileges give the API roles NO
-- select/insert/update/delete on new tables, so every needed GRANT must be explicit (as in the real project).
do $$ begin  -- roles live at cluster level and survive between runs
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant anon, authenticated, service_role to postgres;
-- The real project's default ACL for tables created by postgres in public (read from pg_default_acl):
-- anon/authenticated/service_role get DELETE-less 'Dxtm' = TRUNCATE, REFERENCES, TRIGGER, MAINTAIN.
alter default privileges for role postgres in schema public grant truncate, references, trigger on tables to anon, authenticated, service_role;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  instance_id uuid, aud text, role text, email text, phone text,
  raw_user_meta_data jsonb default '{}'::jsonb,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', ''))::uuid $$;
create function auth.role() returns text language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                  nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role', ''))::text $$;
grant usage on schema auth to anon, authenticated, service_role;
grant select on auth.users to service_role;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[], created_at timestamptz default now()
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id), name text, owner uuid,
  metadata jsonb, created_at timestamptz default now()
);
alter table storage.objects enable row level security;
-- same behaviour as the real helper: every path segment except the file name
create function storage.foldername(name text) returns text[] language plpgsql immutable as $$
declare p text[]; begin p := string_to_array(name, '/'); return p[1:array_length(p, 1) - 1]; end $$;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
grant select on storage.buckets to authenticated, service_role;

create publication supabase_realtime;
