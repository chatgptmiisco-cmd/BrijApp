-- PROPOSED, NOT APPLIED. Braj Digital Atlas knowledge base (schema `atlas`).
-- Lives in supabase/proposed/ on purpose: it must be tested on a local/staging database, backed up against,
-- and approved by the owner before being moved into supabase/migrations/. Purely additive: it creates a new
-- schema and touches no existing table. Reuses public.routes/route_versions (Yatra catalogue) by reference
-- instead of duplicating them, and public.set_updated_at() from migration 1.
-- Requires the PostGIS extension (available on Supabase; enable in the `extensions` schema).

create extension if not exists postgis with schema extensions;
create schema if not exists atlas;

-- ---------- sources & provenance ----------
create table atlas.data_sources (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,                     -- e.g. upbtvp_bdp, osm, wikidata, lgd
  name          text not null,
  homepage_url  text,
  licence       text not null,                            -- SPDX-ish or 'unspecified-government-publication'
  licence_url   text,
  attribution   text,
  share_alike   boolean not null default false,           -- ODbL-style obligations: keep separable
  redistribution_allowed text not null default 'unknown' check (redistribution_allowed in ('yes','no','unknown','by_permission')),
  access_status text not null default 'unknown' check (access_status in ('acquired','partial','blocked','requested','unknown')),
  notes         text,
  created_at    timestamptz not null default now()
);
create table atlas.import_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references atlas.data_sources(id),
  started_at timestamptz not null default now(), finished_at timestamptz,
  dry_run boolean not null default false,
  status text not null default 'running' check (status in ('running','succeeded','failed','partial')),
  scope_version text, dataset_version text, source_url text, sha256 text,
  records_read integer, records_inserted integer, records_updated integer, records_skipped integer, error text
);
create table atlas.source_records (                         -- raw imported record, immutable once stored
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references atlas.data_sources(id),
  import_job_id uuid references atlas.import_jobs(id),
  source_record_id text not null,                           -- OSM 'node/123', QID, BDP_Vdvn_001a, LGD code
  source_url text, retrieved_at timestamptz not null, sha256 text,
  payload jsonb not null,                                   -- original tags/columns, untouched
  geom geometry(Geometry, 4326),
  unique (source_id, source_record_id)
);
create index source_records_geom_gix on atlas.source_records using gist (geom);

-- ---------- geography ----------
create table atlas.admin_areas (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('state','district','subdistrict','block','village','town','urban_local_body','hamlet','traditional_region')),
  parent_id uuid references atlas.admin_areas(id),
  name_en text, name_hi text, name_gu text,
  lgd_code text, census_2011_code text, wikidata_qid text, osm_ref text,
  source_record_id uuid references atlas.source_records(id)
);
create unique index admin_areas_lgd_uq on atlas.admin_areas (level, lgd_code) where lgd_code is not null;
create table atlas.geographic_boundaries (                   -- versioned; each source's version retained
  id uuid primary key default gen_random_uuid(),
  code text not null, version text not null, label text not null,
  is_provisional boolean not null default true,
  source_id uuid references atlas.data_sources(id), description text,
  geom geometry(MultiPolygon, 4326) not null, created_at timestamptz not null default now(),
  unique (code, version)
);
create index geographic_boundaries_gix on atlas.geographic_boundaries using gist (geom);

-- ---------- canonical places ----------
create table atlas.place_categories (
  code text primary key, parent_code text references atlas.place_categories(code),
  group_code text not null, name_en text not null, name_hi text, name_gu text
);
create table atlas.places (
  id uuid primary key default gen_random_uuid(),            -- stable canonical id
  slug text unique,
  category_code text not null references atlas.place_categories(code),
  admin_area_id uuid references atlas.admin_areas(id),
  state text, district text, settlement text, address text,
  centroid geometry(Point, 4326),
  coord_precision_m numeric, coord_source text,
  publication_status text not null default 'draft' check (publication_status in ('draft','in_review','published','retired')),
  published_at timestamptz,
  is_provisional_scope boolean not null default true,
  merged_into uuid references atlas.places(id),            -- merge history; reversible
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (publication_status <> 'published' or published_at is not null),
  check (centroid is null or (st_y(centroid) between -90 and 90 and st_x(centroid) between -180 and 180))
);
create index places_centroid_gix on atlas.places using gist (centroid);
create index places_centroid_geog_gix on atlas.places using gist ((centroid::extensions.geography));   -- used by nearby_places (geography casts cannot use the geometry index)
create index places_category_idx on atlas.places (category_code);
create index places_publication_idx on atlas.places (publication_status);
create trigger places_updated before update on atlas.places for each row execute function public.set_updated_at();

create table atlas.place_geometries (                       -- points, lines, polygons, multipolygons
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  kind text not null check (kind in ('point','outline','footprint','route','area')),
  geom geometry(Geometry, 4326) not null,
  source_record_id uuid references atlas.source_records(id), is_primary boolean not null default false
);
create index place_geometries_gix on atlas.place_geometries using gist (geom);
create table atlas.place_source_records (                   -- many source records -> one canonical place
  place_id uuid not null references atlas.places(id) on delete cascade,
  source_record_id uuid not null references atlas.source_records(id),
  match_method text not null check (match_method in ('auto_link','human_confirmed','single_source')),
  match_score numeric, linked_at timestamptz not null default now(), linked_by uuid,
  primary key (place_id, source_record_id)
);
create table atlas.place_names (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  language text not null check (language in ('hi','en','gu','bra','hinglish','other')),
  script text, name text not null, kind text not null default 'primary' check (kind in ('primary','alias','transliteration','historical')),
  translation_origin text not null default 'source' check (translation_origin in ('source','official','human','machine')),
  source_record_id uuid references atlas.source_records(id)
);
create index place_names_trgm_idx on atlas.place_names (lower(name));
create table atlas.place_translations (                     -- long-form text; machine vs official kept distinct
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  field text not null, language text not null, body text not null,
  origin text not null check (origin in ('official','human','machine')), reviewed_by uuid, reviewed_at timestamptz
);
create table atlas.place_relationships (
  from_place_id uuid not null references atlas.places(id) on delete cascade,
  to_place_id   uuid not null references atlas.places(id) on delete cascade,
  relation text not null check (relation in ('part_of','near','associated_with','on_route','same_complex','related_leela')),
  source_record_id uuid references atlas.source_records(id),
  primary key (from_place_id, to_place_id, relation)
);

-- ---------- field-level evidence & verification ----------
create table atlas.field_evidence (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  field text not null,                                       -- 'location','name_hi','darshan_timings','accessibility',...
  value jsonb,
  source_record_id uuid references atlas.source_records(id),
  evidence_note text, captured_at timestamptz not null default now()
);
create table atlas.verifications (                          -- per FIELD, never one boolean per place
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  field text not null,
  status text not null check (status in ('imported','unverified','source_documented','cross_source_corroborated','officially_confirmed','field_verified','disputed','outdated')),
  evidence_id uuid references atlas.field_evidence(id),
  reviewer_id uuid, verified_on date, notes text,
  created_at timestamptz not null default now(),
  check (status <> 'field_verified' or (reviewer_id is not null and verified_on is not null and evidence_id is not null))
);
create index verifications_place_field_idx on atlas.verifications (place_id, field, created_at desc);

-- ---------- spiritual / historical knowledge (claims keep their kind; nothing is merged into "fact") ----------
create table atlas.spiritual_traditions (id uuid primary key default gen_random_uuid(), code text unique not null, name_en text not null, name_hi text);
create table atlas.religious_references (
  id uuid primary key default gen_random_uuid(),
  work text not null, section text, citation text not null, url text, public_domain boolean,
  verified_by uuid, verified_at timestamptz                  -- never insert a reference nobody has checked
);
create table atlas.historical_claims (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  tradition_id uuid references atlas.spiritual_traditions(id),
  claim_kind text not null check (claim_kind in ('documented_fact','archaeological','scriptural','religious_tradition','oral_tradition','scholarly','unverified')),
  language text not null, body text not null,
  reference_id uuid references atlas.religious_references(id),
  source_record_id uuid references atlas.source_records(id),
  review_status text not null default 'unreviewed' check (review_status in ('unreviewed','reviewed','rejected')),
  reviewed_by uuid, reviewed_at timestamptz,
  check (claim_kind <> 'scriptural' or reference_id is not null)
);
create table atlas.festivals (id uuid primary key default gen_random_uuid(), place_id uuid references atlas.places(id) on delete cascade,
  name_en text not null, name_hi text, calendar_rule text, notes text, source_record_id uuid references atlas.source_records(id));
create table atlas.temple_timings (
  id uuid primary key default gen_random_uuid(), place_id uuid not null references atlas.places(id) on delete cascade,
  season text, darshan jsonb not null, valid_from date, valid_to date,
  source_record_id uuid references atlas.source_records(id), confirmed_by uuid, confirmed_on date   -- strict publication gate
);

-- ---------- parikrama & facilities ----------
create table atlas.parikrama_routes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, name_en text not null, name_hi text,
  catalogue_route_id uuid references public.routes(id),    -- reuse, don't duplicate, the Yatra catalogue
  geom geometry(MultiLineString, 4326),                     -- ONLY from a surveyed/OSM way geometry, never joined point-to-point
  geometry_source_record_id uuid references atlas.source_records(id),
  length_m integer, publication_status text not null default 'draft' check (publication_status in ('draft','in_review','published','retired'))
);
create table atlas.parikrama_stops (
  route_id uuid not null references atlas.parikrama_routes(id) on delete cascade,
  seq integer not null, place_id uuid not null references atlas.places(id),
  stop_kind text not null check (stop_kind in ('padav','rest','water','toilet','medical','darshan')),
  primary key (route_id, seq)
);
create table atlas.visitor_facilities (
  place_id uuid primary key references atlas.places(id) on delete cascade,
  facility_kind text not null, accessibility jsonb, contact jsonb, website text, notes text
);
create table atlas.place_media (
  id uuid primary key default gen_random_uuid(), place_id uuid not null references atlas.places(id) on delete cascade,
  storage_path text, source_url text, creator text, licence text not null, licence_url text,
  is_ai_generated boolean not null default false check (not is_ai_generated),      -- never presented as a real photo
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected'))
);

-- ---------- community, quality, history ----------
create table atlas.community_contributions (
  id uuid primary key default gen_random_uuid(), submitted_by uuid references auth.users(id),
  place_id uuid references atlas.places(id), kind text not null check (kind in ('new_place','coordinates','photo','name_correction','report_wrong_location','historical_reference','timings','forgotten_site')),
  payload jsonb not null, contributor_trust text not null default 'public' check (contributor_trust in ('public','verified_volunteer','temple_representative','local_historian','ngo')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','needs_info')),   -- never auto-published
  moderated_by uuid, moderated_at timestamptz, created_at timestamptz not null default now()
);
create table atlas.data_quality_issues (
  id uuid primary key default gen_random_uuid(), place_id uuid references atlas.places(id), source_record_id uuid references atlas.source_records(id),
  issue text not null check (issue in ('missing_coordinates','malformed_coordinates','conflicting_coordinates','missing_source','duplicate_candidate','name_conflict','out_of_scope','other')),
  detail jsonb, status text not null default 'open' check (status in ('open','resolved','wontfix')), created_at timestamptz not null default now()
);
create table atlas.change_history (
  id bigint generated always as identity primary key, place_id uuid, table_name text not null, row_id text,
  action text not null, old_value jsonb, new_value jsonb, actor uuid, at timestamptz not null default now()
);

-- ---------- RLS: public may read ONLY published places and their approved children; all writes via service role ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'atlas' loop
    execute format('alter table atlas.%I enable row level security', t);
  end loop; end $$;
-- A place is publicly readable only if it is published, not merged away, AND at least one of its source records comes from a source whose
-- licence allows public redistribution. SECURITY DEFINER because source tables are not readable by clients.
create function atlas.place_is_publicly_redistributable(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from atlas.place_source_records psr
                 join atlas.source_records sr on sr.id = psr.source_record_id
                 join atlas.data_sources ds on ds.id = sr.source_id
                 where psr.place_id = p_id and ds.redistribution_allowed in ('yes', 'by_permission'))
$$;
revoke all on function atlas.place_is_publicly_redistributable(uuid) from public;
grant execute on function atlas.place_is_publicly_redistributable(uuid) to anon, authenticated;
create policy places_public_read on atlas.places for select to anon, authenticated
  using (publication_status = 'published' and merged_into is null and atlas.place_is_publicly_redistributable(id));

-- Reversible duplicate merge: rows are never moved or deleted; only merged_into changes, and every change is written to change_history.
create function atlas.merge_places(p_keep uuid, p_drop uuid, p_actor uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_keep = p_drop then raise exception 'cannot merge a place into itself'; end if;
  if exists (select 1 from atlas.places where id = p_keep and merged_into is not null) then raise exception 'target is itself merged'; end if;
  insert into atlas.change_history (place_id, table_name, row_id, action, old_value, new_value, actor)
    select id, 'places', id::text, 'merge', jsonb_build_object('merged_into', merged_into), jsonb_build_object('merged_into', p_keep), p_actor from atlas.places where id = p_drop;
  update atlas.places set merged_into = p_keep where id = p_drop;
end $$;
create function atlas.unmerge_place(p_drop uuid, p_actor uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into atlas.change_history (place_id, table_name, row_id, action, old_value, new_value, actor)
    select id, 'places', id::text, 'unmerge', jsonb_build_object('merged_into', merged_into), jsonb_build_object('merged_into', null), p_actor from atlas.places where id = p_drop and merged_into is not null;
  update atlas.places set merged_into = null where id = p_drop;
end $$;
create policy place_names_public_read on atlas.place_names for select to anon, authenticated
  using (exists (select 1 from atlas.places p where p.id = place_id and p.publication_status = 'published'));
create policy place_categories_public_read on atlas.place_categories for select to anon, authenticated using (true);
create policy contributions_insert_own on atlas.community_contributions for insert to authenticated
  with check (submitted_by = auth.uid() and status = 'pending');
create policy contributions_read_own on atlas.community_contributions for select to authenticated using (submitted_by = auth.uid());
-- source_records / evidence / issues / history / import_jobs: no policies => no client access.
grant usage on schema atlas to anon, authenticated;
grant select on atlas.places, atlas.place_names, atlas.place_categories to anon, authenticated;
grant insert, select on atlas.community_contributions to authenticated;

-- Nearby search (reads only published places through RLS):
create function atlas.nearby_places(p_lat double precision, p_lon double precision, p_radius_m integer default 3000, p_category text default null)
returns table (id uuid, category_code text, distance_m double precision)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.category_code,
         extensions.st_distance(p.centroid::extensions.geography, extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography)
  from atlas.places p
  where p.centroid is not null
    and extensions.st_dwithin(p.centroid::extensions.geography, extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography, p_radius_m)
    and (p_category is null or p.category_code = p_category)
  order by 3 limit 200
$$;
