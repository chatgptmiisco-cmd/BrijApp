-- Braj Atlas: famous places by town (additive). The app shows only curated, town-bound places, most famous first.
alter table public.atlas_places add column if not exists town text;
alter table public.atlas_places add column if not exists rank integer not null default 0;
alter table public.atlas_places add column if not exists img text;      -- Wikimedia Commons file name of the thumbnail, null = the app draws the temple illustration
create index if not exists atlas_places_town_idx on public.atlas_places (town, rank desc, sort_name);
drop function if exists public.atlas_list(text, text, text, text, text, double precision, double precision, double precision, integer, integer);
create or replace function public.atlas_list(
  q_text text default '', q_key text default '', p_group text default null, p_state text default null, p_district text default null, p_town text default null,
  p_lat double precision default null, p_lon double precision default null, p_radius double precision default 5000,
  p_cursor integer default 0, p_limit integer default 20)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  off integer := greatest(coalesce(p_cursor, 0), 0);
  qt text := coalesce(q_text, ''); qk text := coalesce(q_key, '');
  searching boolean := length(coalesce(q_text, '')) >= 2;
  filtered boolean := p_group is not null or p_state is not null or p_district is not null or p_town is not null;
  res jsonb;
begin
  if p_lat is not null and p_lon is not null then
    with c as (
      select a.item, a.sort_name, a.id, public.atlas_distance_m(p_lat, p_lon, a.lat, a.lon) as d
      from public.atlas_places a
      where a.mapped and a.lat between p_lat - p_radius / 111000.0 - 0.01 and p_lat + p_radius / 111000.0 + 0.01
        and (p_group is null or a.grp = p_group) and (p_state is null or a.state = p_state) and (p_district is null or a.district = p_district) and (p_town is null or a.town = p_town)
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
      case when searching then public.atlas_match_score(a.texts, a.keys, a.area, qt, qk) * 100 + a.rank
           else a.rank end as score,
      case when searching then public.atlas_match_score(a.texts, a.keys, a.area, qt, qk) else 1 end as hit
    from public.atlas_places a
    where (p_group is null or a.grp = p_group) and (p_state is null or a.state = p_state) and (p_district is null or a.district = p_district) and (p_town is null or a.town = p_town)
  ), f as (select * from scored where hit > 0),
  n as (select count(*)::integer as n from f),
  pg as (select item, score, sort_name, id from f order by score desc, sort_name, id offset off limit lim)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(item order by score desc, sort_name, id) from pg), '[]'::jsonb),
    'next', case when off + lim < (select n from n) then to_jsonb((off + lim)::text) else null end,
    'total', (select n from n)) into res;
  return res;
end $$;


grant execute on function public.atlas_list(text, text, text, text, text, text, double precision, double precision, double precision, integer, integer) to anon, authenticated;
