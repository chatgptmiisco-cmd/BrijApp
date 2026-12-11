-- Braj Atlas knowledge extension (PROPOSED, additive, local-test only; NOT applied to Supabase).
-- Depends on 20261211000000_braj_atlas_knowledge_base.sql. Does not alter or drop any existing object except by ADD COLUMN IF NOT EXISTS.
-- Adds: canonical codes, documented-unlocated places, geographic precision, claims, evidence profiles, scripture, traditional
-- inventories, geographic assessment history, correction log, multilingual search, media attribution, official visitor info.
-- All new tables are INTERNAL: RLS enabled with no client policy (service role / migrations only).

create extension if not exists pg_trgm with schema extensions;

-- ---------- places: canonical identity, kind, precision, scope ----------
alter table atlas.places
  add column if not exists canonical_code text,                -- stable human code: BRJ-xxxxx / DOC-xxxx / osm_pbf:node/.. / VAN-..
  add column if not exists place_kind text not null default 'located'
        check (place_kind in ('located','documented_unlocated','settlement','forest_point')),
  add column if not exists geo_precision text not null default 'unknown'
        check (geo_precision in ('name_matched_unconfirmed','source_published_point','approximate_near_anchor','village_level','regional','unknown')),
  add column if not exists geo_basis text,
  add column if not exists settlement_place_id uuid references atlas.places(id),
  add column if not exists data_origin text,                   -- osm / upbtvp_bdp / wikidata / growse / vmp / gazetteer ...
  add column if not exists internal_only boolean not null default true,   -- restricted/permission-pending content never leaves internal
  add column if not exists canonical_group text,
  add column if not exists name_primary text;
create unique index if not exists places_canonical_code_uq on atlas.places (canonical_code);
create index if not exists places_kind_idx on atlas.places (place_kind, category_code);
create index if not exists places_settlement_idx on atlas.places (settlement_place_id);
create index if not exists places_group_idx on atlas.places (canonical_group);
-- 'name_matched_unconfirmed' = the point is that of a same-name feature in another source; identity not confirmed, never shown as exact.
-- a point may only be claimed 'exact' or 'source_published' if a centroid exists; unknown/regional/village-level documented places carry none
alter table atlas.places drop constraint if exists places_precision_vs_centroid;
alter table atlas.places add constraint places_precision_vs_centroid check (
  place_kind <> 'documented_unlocated' or centroid is null or geo_precision = 'name_matched_unconfirmed');

-- ---------- multilingual search ----------
create or replace function atlas.search_key(t text) returns text language sql immutable as $$
  -- consonant skeleton: lower-case, strip Latin diacritics/vowels, Devanagari/Gujarati vowel signs, virama, nukta, spaces; collapse repeats
  select regexp_replace(
           regexp_replace(
             regexp_replace(
               translate(lower(coalesce(t,'')), 'āīūṛṝḷṃṁḥṅñṭḍṇśṣáàâéèêíìîóòôúùû', 'aiurrlmmhnntdnssaaaeeeiiioooouuu'),
               '[aeiouyhw]', '', 'g'),
             '[ऀ-ःऺ-ॏॕ-ॗ઀-ઃ઼-્‌‍]', '', 'g'),
           '[^[:alnum:]ऀ-ॿ઀-૿]', '', 'g')
$$;
alter table atlas.place_names add column if not exists search_key text generated always as (atlas.search_key(name)) stored;
create index if not exists place_names_trgm_idx on atlas.place_names using gin (name extensions.gin_trgm_ops);
create index if not exists place_names_skey_idx on atlas.place_names using gin (search_key extensions.gin_trgm_ops);
create index if not exists place_names_place_idx on atlas.place_names (place_id);
create unique index if not exists place_names_uq on atlas.place_names (place_id, language, kind, name);

-- ---------- claims (source-first; every sentence in a profile cites one of these) ----------
create table if not exists atlas.claims (
  id uuid primary key default gen_random_uuid(),
  claim_id text not null unique,                       -- growse_4:212, vmp_1:88, gaz_bharatpur_1905:12
  source_code text not null,                           -- growse / vmp / gazetteer ids
  source_id uuid references atlas.data_sources(id),
  loc text, page_ref text,
  place_printed text, place_kind_printed text, settlement_printed text,
  claim_class text not null check (claim_class in ('historical_record','archaeological','tradition','scripture_as_cited','local_practice','etymology','administrative','sequence','other')),
  text text not null, quote text,
  entities jsonb not null default '{}'::jsonb,
  conflict_note text,
  place_id uuid references atlas.places(id),           -- resolved target (null = recorded but not attached)
  match_method text, match_detail jsonb,
  internal_only boolean not null default true
);
create index if not exists claims_place_idx on atlas.claims (place_id);
create index if not exists claims_text_trgm on atlas.claims using gin (text extensions.gin_trgm_ops);

-- ---------- evidence profiles (text per section x language; machine text is never 'reviewed') ----------
create table if not exists atlas.profiles (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  round text not null,                                 -- batch / batch2 / batch3
  level_written text not null check (level_written in ('basic','spiritual','historical','spiritual_historical','detailed','audio','narration','unknown')),
  location_status text not null,                       -- identity-link status, NOT geographic confirmation
  narration_kind text,
  citation_audit jsonb, review_flags jsonb, names jsonb, conflicts_noted jsonb,
  is_current boolean not null default true,
  superseded_by uuid references atlas.profiles(id),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_one_current on atlas.profiles (place_id) where is_current;
create table if not exists atlas.profile_texts (
  profile_id uuid not null references atlas.profiles(id) on delete cascade,
  section text not null check (section in ('short','spiritual','historical','narration','narration_tts')),
  language text not null check (language in ('en','hi','gu')),
  body text not null,
  translation_origin text not null default 'machine' check (translation_origin in ('source_en','machine','human','official')),
  review_status text not null default 'awaiting_language_review' check (review_status in ('awaiting_language_review','reviewed')),
  primary key (profile_id, section, language),
  check (translation_origin <> 'machine' or review_status <> 'reviewed')    -- machine text can never be marked reviewed
);
create table if not exists atlas.profile_claims (
  profile_id uuid not null references atlas.profiles(id) on delete cascade,
  claim_id uuid not null references atlas.claims(id),
  primary key (profile_id, claim_id)
);

-- ---------- scripture ----------
create table if not exists atlas.scripture_records (
  id uuid primary key default gen_random_uuid(),
  record_key text not null unique,                     -- file:line
  work text not null, division text, chapter text, verses text, leela text,
  places_in_text text, later_tradition_names text,
  review_status text not null default 'AI interpretation - awaiting Sanskrit expert review',
  payload jsonb not null,
  source_licence text
);
create table if not exists atlas.scripture_place_links (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references atlas.scripture_records(id) on delete cascade,
  link_kind text not null check (link_kind in ('explicit_in_text','later_tradition_identification')),
  name_as_printed text not null,
  place_id uuid references atlas.places(id),
  n_candidates int, review text, evidence_class text,
  unique (record_id, link_kind, name_as_printed)
);

-- ---------- traditional inventories: vans, upvans, padavs, halts (tradition differences preserved, one row per list x ordinal) ----------
create table if not exists atlas.traditional_inventory (
  id uuid primary key default gen_random_uuid(),
  inventory text not null check (inventory in ('van','upvan','padav','route_point','halt','kund_listing')),
  list_code text not null, list_source text,
  ordinal int, name_as_printed text not null, name_hi text,
  alt_spellings text, settlement_name text,
  place_id uuid references atlas.places(id),
  geo_precision text, evidence jsonb, confidence text, source_url text, retrieved_on date,
  unique (inventory, list_code, name_as_printed, ordinal)
);

-- ---------- geographic assessment history (append-only) ----------
create table if not exists atlas.place_geo_assessments (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references atlas.places(id) on delete cascade,
  assessed_on date not null default current_date,
  precision text not null, basis text, anchor_ref text,
  lat double precision, lon double precision,
  method text, verification text
);
create index if not exists geo_assess_place_idx on atlas.place_geo_assessments (place_id, assessed_on desc);

-- ---------- reversible corrections (mirrors out/internal/corrections/changes.jsonl) ----------
create table if not exists atlas.correction_log (
  id uuid primary key default gen_random_uuid(),
  correction_id text not null unique,
  correction_type text not null, targets text[] not null,
  action text, evidence text, decided_by text, status text not null, confidence text,
  payload jsonb not null
);

-- ---------- media attribution / official visitor info ----------
alter table atlas.place_media
  add column if not exists attribution_text text, add column if not exists identity_evidence text, add column if not exists file_title text,
  add column if not exists share_alike boolean not null default false, add column if not exists asset_code text,
  add column if not exists modification_note text, add column if not exists people_flag text,
  add column if not exists identity_check text not null default 'metadata_only' check (identity_check in ('metadata_only','visual_and_metadata','unreviewed'));   -- metadata_only = Commons title/description/categories only; never label as visually verified
create unique index if not exists place_media_asset_uq on atlas.place_media (asset_code);
alter table atlas.temple_timings
  add column if not exists source_url text, add column if not exists retrieved_on date, add column if not exists verification_status text,
  add column if not exists contact jsonb, add column if not exists record_code text, add column if not exists notes text;
create unique index if not exists temple_timings_record_uq on atlas.temple_timings (record_code);

-- ---------- internal-only RLS (no policies: service role / migrations only) ----------
do $$ declare t text; begin
  foreach t in array array['claims','profiles','profile_texts','profile_claims','scripture_records','scripture_place_links','traditional_inventory','place_geo_assessments','correction_log'] loop
    execute format('alter table atlas.%I enable row level security', t);
    execute format('revoke all on atlas.%I from anon, authenticated', t);
  end loop; end $$;

-- ---------- reporting views (internal) ----------
create or replace view atlas.v_place_counts as
  select place_kind, category_code, geo_precision, (merged_into is not null) as is_duplicate, count(*) n from atlas.places group by 1,2,3,4;
create or replace view atlas.v_canonical_places as
  select * from atlas.places where merged_into is null;
