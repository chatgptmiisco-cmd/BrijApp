-- Braj Atlas read model (additive). Public-candidate tier ONLY: the check constraints make it impossible to store a restricted record here.
-- The app reads it page by page through the RPCs below (server-side pagination, search, clustering); it never downloads the whole set.
-- Source of the data: tools/braj_atlas (local database -> atlas-public.generated.json -> scripts/atlas-upload.mjs). Restricted tier stays
-- in ../braj-atlas-restricted-archive. Nothing existing is altered or dropped.

create table if not exists public.atlas_places (
  id          text primary key,                         -- stable canonical code: BRJ-01629, osm_pbf:node/..., VAN-...
  tier        text not null default 'public_candidate' check (tier = 'public_candidate'),
  kind        text not null check (kind in ('L','S','F')),   -- located place / settlement point / forest point (documented-unlocated entries are restricted tier today)
  grp         text not null,                            -- display group id (temple, water, ghat ...)
  dest        boolean not null,                         -- counted as a destination (false: facilities, historical names)
  cat         text not null,
  state       text, district text, settlement text,
  geo_precision text not null,
  lat         double precision, lon double precision,
  mapped      boolean generated always as (lat is not null and lon is not null) stored,
  label       text not null default '',                 -- Latin map label
  sort_name   text not null,
  texts       text[] not null default '{}',             -- plain lower-case names (all languages, aliases)
  keys        text[] not null default '{}',             -- consonant skeletons (same function as the app: src/features/atlas/search.ts)
  area        text not null default '',
  evidence_ids text[] not null default '{}',
  item        jsonb not null,                           -- slim list row
  doc         jsonb not null,                           -- full record
  check ((lat is null) = (lon is null)),
  check (geo_precision = 'source_published_point' or lat is null)   -- an approximate / unconfirmed / village-level place never has a point
);
create index if not exists atlas_places_grp_idx on public.atlas_places (grp, sort_name);
create index if not exists atlas_places_region_idx on public.atlas_places (state, district);
create index if not exists atlas_places_geo_idx on public.atlas_places (lat, lon) where mapped;

create table if not exists public.atlas_claims (id text primary key, doc jsonb not null);
create table if not exists public.atlas_routes (code text primary key, doc jsonb not null);
create table if not exists public.atlas_meta (id integer primary key check (id = 1), doc jsonb not null, loaded_at timestamptz not null default now());

alter table public.atlas_places enable row level security;
alter table public.atlas_claims enable row level security;
alter table public.atlas_routes enable row level security;
alter table public.atlas_meta enable row level security;
drop policy if exists atlas_places_read on public.atlas_places;
drop policy if exists atlas_claims_read on public.atlas_claims;
drop policy if exists atlas_routes_read on public.atlas_routes;
drop policy if exists atlas_meta_read on public.atlas_meta;
create policy atlas_places_read on public.atlas_places for select to anon, authenticated using (true);
create policy atlas_claims_read on public.atlas_claims for select to anon, authenticated using (true);
create policy atlas_routes_read on public.atlas_routes for select to anon, authenticated using (true);
create policy atlas_meta_read on public.atlas_meta for select to anon, authenticated using (true);
revoke all on public.atlas_places, public.atlas_claims, public.atlas_routes, public.atlas_meta from anon, authenticated;
grant select on public.atlas_places, public.atlas_claims, public.atlas_routes, public.atlas_meta to anon, authenticated;

-- ---------- ranking shared by list and map (mirrors search() in src/features/atlas/search.ts) ----------
create or replace function public.atlas_match_score(p_texts text[], p_keys text[], p_area text, qt text, qk text)
returns integer language sql immutable set search_path = public as $$
  select case
    when exists (select 1 from unnest(p_texts) t where t = qt) then 100
    when exists (select 1 from unnest(p_texts) t where left(t, length(qt)) = qt) then 90
    when exists (select 1 from unnest(p_texts) t where strpos(t, qt) > 0) then 70
    when length(qk) >= 3 and exists (select 1 from unnest(p_keys) k where k = qk) then 80
    when length(qk) >= 3 and exists (select 1 from unnest(p_keys) k where left(k, length(qk)) = qk) then 60
    when length(qk) >= 4 and exists (select 1 from unnest(p_keys) k where strpos(k, qk) > 0) then 40
    when length(qt) >= 4 and strpos(p_area, qt) > 0 then 20
    else 0 end
$$;

create or replace function public.atlas_distance_m(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable set search_path = public as $$
  select 2 * 6371008.8 * asin(sqrt(least(1, power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2))))
$$;

-- ---------- one small request: directory counts, regions, notes ----------
create or replace function public.atlas_meta()
returns jsonb language sql stable set search_path = public as $$ select doc from public.atlas_meta where id = 1 $$;

-- ---------- paged list: search, filters, nearby (max 50 rows per page) ----------
create or replace function public.atlas_list(
  q_text text default '', q_key text default '', p_group text default null, p_state text default null, p_district text default null,
  p_lat double precision default null, p_lon double precision default null, p_radius double precision default 5000,
  p_cursor integer default 0, p_limit integer default 20)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  off integer := greatest(coalesce(p_cursor, 0), 0);
  qt text := coalesce(q_text, ''); qk text := coalesce(q_key, '');
  searching boolean := length(coalesce(q_text, '')) >= 2;
  filtered boolean := p_group is not null or p_state is not null or p_district is not null;
  res jsonb;
begin
  if p_lat is not null and p_lon is not null then
    with c as (
      select a.item, a.sort_name, a.id, public.atlas_distance_m(p_lat, p_lon, a.lat, a.lon) as d
      from public.atlas_places a
      where a.mapped and a.lat between p_lat - p_radius / 111000.0 - 0.01 and p_lat + p_radius / 111000.0 + 0.01
        and (p_group is null or a.grp = p_group) and (p_state is null or a.state = p_state) and (p_district is null or a.district = p_district)
    ), f as (select * from c where d <= p_radius order by d, id limit 400),
    n as (select count(*)::integer as n from f),
    pg as (select item, d, id from f order by d, id offset off limit lim)
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(item || jsonb_build_object('d', round(d)) order by d, id) from pg), '[]'::jsonb),
      'next', case when off + lim < (select n from n) then to_jsonb((off + lim)::text) else null end,
      'total', (select n from n)) into res;
    return res;
  end if;

  with scored as (
    select a.item, a.sort_name, a.id,
      case when searching then public.atlas_match_score(a.texts, a.keys, a.area, qt, qk) + (case when a.kind = 'L' then 1 else 0 end)
           when filtered then (case when a.kind = 'L' then 1 else 0 end)
           else (case when a.mapped then 1 else 0 end) end as score,
      case when searching then public.atlas_match_score(a.texts, a.keys, a.area, qt, qk) else 1 end as hit
    from public.atlas_places a
    where (p_group is null or a.grp = p_group) and (p_state is null or a.state = p_state) and (p_district is null or a.district = p_district)
      and (searching or filtered or a.dest)
  ), f as (select * from scored where hit > 0),
  n as (select count(*)::integer as n from f),
  pg as (select item, score, sort_name, id from f order by score desc, sort_name, id offset off limit lim)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(item order by score desc, sort_name, id) from pg), '[]'::jsonb),
    'next', case when off + lim < (select n from n) then to_jsonb((off + lim)::text) else null end,
    'total', (select n from n)) into res;
  return res;
end $$;

-- ---------- one place, opened on demand: full record + evidence + nearby ----------
create or replace function public.atlas_detail(p_id text)
returns jsonb language plpgsql stable set search_path = public as $$
declare a public.atlas_places; attr jsonb; res jsonb;
begin
  select * into a from public.atlas_places where id = p_id;
  if not found then return null; end if;
  select doc -> 'attribution' into attr from public.atlas_meta where id = 1;
  select jsonb_build_object(
    'place', a.doc,
    'evidence', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'claim', c.doc, 'source', coalesce(attr ->> (c.doc ->> 's'), c.doc ->> 's')) order by array_position(a.evidence_ids, c.id))
                          from public.atlas_claims c where c.id = any (a.evidence_ids)), '[]'::jsonb),
    'near', jsonb_build_object(
      'dest', case when a.mapped then coalesce((select jsonb_agg(x.item || jsonb_build_object('d', round(x.d)) order by x.d) from (
          select n.item, public.atlas_distance_m(a.lat, a.lon, n.lat, n.lon) as d from public.atlas_places n
          where n.mapped and n.id <> a.id and n.dest and n.grp <> 'village' and n.lat between a.lat - 0.03 and a.lat + 0.03 and n.lon between a.lon - 0.04 and a.lon + 0.04
            and public.atlas_distance_m(a.lat, a.lon, n.lat, n.lon) <= 3000 order by 2 limit 6) x), '[]'::jsonb) else '[]'::jsonb end,
      'fac', case when a.mapped then coalesce((select jsonb_agg(x.item || jsonb_build_object('d', round(x.d)) order by x.d) from (
          select n.item, public.atlas_distance_m(a.lat, a.lon, n.lat, n.lon) as d from public.atlas_places n
          where n.mapped and n.id <> a.id and n.grp = 'facility' and n.lat between a.lat - 0.03 and a.lat + 0.03 and n.lon between a.lon - 0.04 and a.lon + 0.04
            and public.atlas_distance_m(a.lat, a.lon, n.lat, n.lon) <= 3000 order by 2 limit 4) x), '[]'::jsonb) else '[]'::jsonb end)
  ) into res;
  return res;
end $$;

-- ---------- map tile: server-side clustering of the visible area ----------
create or replace function public.atlas_map(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision, p_zoom double precision,
  q_text text default '', q_key text default '', p_group text default null, p_state text default null, p_district text default null)
returns jsonb language sql stable set search_path = public as $$
  with prm as (
    select coalesce(q_text, '') as qt, coalesce(q_key, '') as qk, length(coalesce(q_text, '')) >= 2 as searching,
           (p_east - p_west) * 0.2 as padx, (p_north - p_south) * 0.2 as pady,
           (360.0 / (256 * power(2, p_zoom))) * 60 as cell
  ), inside as materialized (
    select a.id, a.grp, a.label, a.lat, a.lon from public.atlas_places a, prm
    where a.mapped and a.lon between p_west - prm.padx and p_east + prm.padx and a.lat between p_south - prm.pady and p_north + prm.pady
      and (p_group is null or a.grp = p_group) and (p_state is null or a.state = p_state) and (p_district is null or a.district = p_district)
      and (not prm.searching or public.atlas_match_score(a.texts, a.keys, a.area, prm.qt, prm.qk) > 0)
  ), n as (select count(*)::integer as n from inside),
  pts as (
    select jsonb_build_object('t', 'p', 'id', i.id, 'lat', i.lat, 'lon', i.lon, 'g', i.grp, 'lab', i.label, 'r', false) as f from (select * from inside order by id limit 800) i
  ), cl as (
    select case when x.cnt = 1 then jsonb_build_object('t', 'p', 'id', x.pid, 'lat', x.alat, 'lon', x.alon, 'g', x.g, 'lab', x.lab, 'r', false)
                else jsonb_build_object('t', 'c', 'c', x.cnt, 'lat', x.alat, 'lon', x.alon) end as f
    from (select count(*)::integer cnt, avg(lat) alat, avg(lon) alon, min(id) pid, min(grp) g, min(label) lab from inside, prm group by floor(lon / prm.cell), floor(lat / prm.cell)) x
    order by x.cnt desc, x.pid limit 800
  )
  select jsonb_build_object('inBox', (select n from n),
    'features', case when p_zoom >= 14 or (select n from n) <= 120 then coalesce((select jsonb_agg(f) from pts), '[]'::jsonb) else coalesce((select jsonb_agg(f) from cl), '[]'::jsonb) end)
$$;

create or replace function public.atlas_routes()
returns jsonb language sql stable set search_path = public as $$ select coalesce(jsonb_agg(doc order by code), '[]'::jsonb) from public.atlas_routes $$;

revoke all on function public.atlas_match_score(text[], text[], text, text, text), public.atlas_distance_m(double precision, double precision, double precision, double precision) from public;
grant execute on function public.atlas_match_score(text[], text[], text, text, text), public.atlas_distance_m(double precision, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.atlas_meta(), public.atlas_list(text, text, text, text, text, double precision, double precision, double precision, integer, integer),
  public.atlas_detail(text), public.atlas_map(double precision, double precision, double precision, double precision, double precision, text, text, text, text, text), public.atlas_routes()
  to anon, authenticated;
