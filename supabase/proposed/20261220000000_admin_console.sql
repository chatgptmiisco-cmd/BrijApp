-- Mera Braj admin console backend (PROPOSED, not applied). ADDITIVE ONLY: one table and read-only / flag RPCs.
--
-- The admin web app (apps/admin) signs in with a normal Supabase account and only ever holds the publishable key. It can see nothing
-- by itself: every function below checks public.admin_role() (a row in public.admin_users for auth.uid()) and refuses otherwise.
-- Nothing returns a person's name, email, phone, location or free text; only counts, install ids, statuses and costs. Push tokens
-- and user ids are never returned. Sections whose source table is not installed yet answer null (the console shows "not set up").
--
-- Order: apply after 20261217000000_push_tokens and 20261219000000_app_heartbeat (the console works without them, with empty sections).
-- Then make yourself an admin (run once, in the SQL editor, after signing up in the admin app):
--   insert into public.admin_users (user_id, role) select id, 'owner' from auth.users where email = '<your email>';

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'viewer')),
  created_at timestamptz not null default now()
);
revoke all on public.admin_users from anon, authenticated, service_role;
alter table public.admin_users enable row level security;
drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users for select to authenticated using (user_id = (select auth.uid()));
grant select on public.admin_users to authenticated;

create or replace function public.admin_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.admin_users where user_id = (select auth.uid())
$$;
revoke all on function public.admin_role() from public;
grant execute on function public.admin_role() to authenticated;

create or replace function public._admin_guard(p_owner boolean default false) returns void
language plpgsql stable security definer set search_path = '' as $$
declare r text := public.admin_role();
begin
  if r is null or (p_owner and r <> 'owner') then raise exception 'not authorised' using errcode = '42501'; end if;
end $$;
revoke all on function public._admin_guard(boolean) from public;

-- ---------------------------------------------------------------- overview: every number the dashboard shows, in one call
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb := '{}'::jsonb; part jsonb;
begin
  perform public._admin_guard();

  begin  -- installs (anonymous heartbeat)
    select jsonb_build_object(
      'summary', coalesce((select jsonb_agg(to_jsonb(s)) from public.app_install_summary s), '[]'::jsonb),
      'versions', coalesce((select jsonb_agg(v order by v.n desc) from (select app_version, platform, count(*)::int n from public.app_installs where uninstalled_at is null group by 1, 2) v), '[]'::jsonb),
      'daily', coalesce((select jsonb_agg(d order by d.day) from (
          select g::date as day,
                 (select count(*)::int from public.app_installs where first_seen_at::date = g::date) as new_installs,
                 (select count(*)::int from public.app_installs where last_active_at::date = g::date) as last_opened
          from generate_series(current_date - 29, current_date, interval '1 day') g) d), '[]'::jsonb)) into part;
    res := res || jsonb_build_object('installs', part);
  exception when undefined_table then res := res || jsonb_build_object('installs', null); end;

  begin  -- accounts (aggregate only)
    select jsonb_build_object(
      'total', (select count(*)::int from public.profiles),
      'byLocale', coalesce((select jsonb_object_agg(locale, n) from (select locale, count(*)::int n from public.profiles group by 1) x), '{}'::jsonb),
      'byStatus', coalesce((select jsonb_object_agg(account_status, n) from (select account_status, count(*)::int n from public.profiles group by 1) x), '{}'::jsonb),
      'daily', coalesce((select jsonb_agg(d order by d.day) from (
          select g::date as day, (select count(*)::int from public.profiles where created_at::date = g::date) as signups
          from generate_series(current_date - 29, current_date, interval '1 day') g) d), '[]'::jsonb)) into part;
    res := res || jsonb_build_object('accounts', part);
  exception when undefined_table then res := res || jsonb_build_object('accounts', null); end;

  begin  -- consent: people whose latest decision per purpose is "grant"
    select coalesce(jsonb_object_agg(purpose, n), '{}'::jsonb) into part from (
      select purpose, count(*)::int n from (select distinct on (user_id, purpose) user_id, purpose, action from public.consent_events order by user_id, purpose, occurred_at desc) l
      where action = 'grant' group by 1) x;
    res := res || jsonb_build_object('consent', part);
  exception when undefined_table then res := res || jsonb_build_object('consent', null); end;

  begin  -- yatra
    select jsonb_build_object(
      'sessions', (select count(*)::int from public.yatra_sessions),
      'distanceKm', (select round(coalesce(sum(distance_m), 0) / 1000.0)::int from public.yatra_sessions),
      'uncertain', (select count(*)::int from public.yatra_sessions where uncertain),
      'daily', coalesce((select jsonb_agg(d order by d.day) from (
          select g::date as day, (select count(*)::int from public.yatra_sessions where started_at::date = g::date) as sessions
          from generate_series(current_date - 29, current_date, interval '1 day') g) d), '[]'::jsonb)) into part;
    res := res || jsonb_build_object('yatra', part);
  exception when undefined_table then res := res || jsonb_build_object('yatra', null); end;

  begin  -- bhajan studio
    select jsonb_build_object(
      'bhajans', (select count(*)::int from public.bhajans where deleted_at is null),
      'jobsByStatus', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.bhajan_jobs group by 1) x), '{}'::jsonb),
      'costPaise', (select coalesce(sum(actual_cost_paise), 0)::bigint from public.bhajan_jobs),
      'daily', coalesce((select jsonb_agg(d order by d.day) from (
          select g::date as day, (select count(*)::int from public.bhajan_jobs where created_at::date = g::date) as jobs
          from generate_series(current_date - 29, current_date, interval '1 day') g) d), '[]'::jsonb)) into part;
    res := res || jsonb_build_object('bhajan', part);
  exception when undefined_table then res := res || jsonb_build_object('bhajan', null); end;

  begin  -- content
    select jsonb_build_object(
      'bhakti', (select count(*)::int from public.bhakti_compositions),
      'stories', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.brij_stories group by 1) x), '{}'::jsonb),
      'atlasPlaces', (select count(*)::int from public.atlas_places),
      'atlasByTown', coalesce((select jsonb_object_agg(town, n) from (select town, count(*)::int n from public.atlas_places where town is not null group by 1) x), '{}'::jsonb)) into part;
    res := res || jsonb_build_object('content', part);
  exception when undefined_table or undefined_column then res := res || jsonb_build_object('content', null); end;

  begin  -- push
    select coalesce(jsonb_agg(x), '[]'::jsonb) into part from (select platform, app_env, count(*)::int n from public.push_tokens group by 1, 2) x;
    res := res || jsonb_build_object('push', part);
  exception when undefined_table then res := res || jsonb_build_object('push', null); end;

  begin  -- flags and audit
    select jsonb_build_object('total', count(*)::int, 'enabled', count(*) filter (where enabled)::int) into part from public.feature_flags;
    res := res || jsonb_build_object('flags', part);
    res := res || jsonb_build_object('audit24h', (select count(*)::int from public.audit_logs where created_at > now() - interval '1 day'));
  exception when undefined_table then null; end;

  return res || jsonb_build_object('generatedAt', now(), 'role', public.admin_role());
end $$;

-- ---------------------------------------------------------------- installs list (no push token, no user id)
create or replace function public.admin_installs(p_env text default null, p_platform text default null, p_status text default null, p_limit integer default 25, p_cursor integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare lim integer := least(greatest(coalesce(p_limit, 25), 1), 100); off integer := greatest(coalesce(p_cursor, 0), 0); total integer; items jsonb;
begin
  perform public._admin_guard();
  select count(*)::int into total from public.app_install_status s
    where (p_env is null or s.app_env = p_env) and (p_platform is null or s.platform = p_platform) and (p_status is null or s.status = p_status);
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select s.install_id, s.platform, s.app_env, s.app_version, s.os_version, s.state, s.status, s.first_seen_at, s.last_seen_at, s.last_active_at, s.beats
    from public.app_install_status s
    where (p_env is null or s.app_env = p_env) and (p_platform is null or s.platform = p_platform) and (p_status is null or s.status = p_status)
    order by s.last_seen_at desc, s.install_id offset off limit lim) x;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end);
end $$;

-- ---------------------------------------------------------------- bhajan jobs (no user id, no parameters)
create or replace function public.admin_bhajan_jobs(p_status text default null, p_limit integer default 25, p_cursor integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare lim integer := least(greatest(coalesce(p_limit, 25), 1), 100); off integer := greatest(coalesce(p_cursor, 0), 0); total integer; items jsonb;
begin
  perform public._admin_guard();
  select count(*)::int into total from public.bhajan_jobs where p_status is null or status = p_status;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select id, mode, status, provider, error_category, retry_count, estimated_cost_paise, actual_cost_paise, created_at, started_at, completed_at
    from public.bhajan_jobs where p_status is null or status = p_status order by created_at desc, id offset off limit lim) x;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end);
end $$;

-- ---------------------------------------------------------------- stories review queue
create or replace function public.admin_stories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._admin_guard();
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select id, title ->> 'en' as title, region, category, source_status, status, reviewed_by, reviewed_on, sort_priority
    from public.brij_stories order by sort_priority, id) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- feature flags (the only write: owners can switch a flag)
create or replace function public.admin_flags() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._admin_guard();
  return coalesce((select jsonb_agg(to_jsonb(f) order by f.key) from public.feature_flags f), '[]'::jsonb);
end $$;

create or replace function public.admin_set_flag(p_key text, p_enabled boolean, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare old boolean;
begin
  perform public._admin_guard(true);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select enabled into old from public.feature_flags where key = p_key;
  if not found then raise exception 'unknown flag' using errcode = '22023'; end if;
  update public.feature_flags set enabled = p_enabled where key = p_key;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, metadata)
  values ((select auth.uid()), 'admin', 'flag.set', 'feature_flag', p_key, left(p_reason, 300), jsonb_build_object('from', old, 'to', p_enabled));
  return jsonb_build_object('key', p_key, 'enabled', p_enabled);
end $$;

-- ---------------------------------------------------------------- audit trail (actor ids are hashed)
create or replace function public.admin_audit(p_limit integer default 30, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim integer := least(greatest(coalesce(p_limit, 30), 1), 100); off integer := greatest(coalesce(p_cursor, 0), 0); total integer; items jsonb;
begin
  perform public._admin_guard();
  select count(*)::int into total from public.audit_logs;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select id, left(md5(coalesce(actor_id::text, '')), 8) as actor, actor_role, action, entity_type, entity_id, reason, created_at
    from public.audit_logs order by created_at desc, id offset off limit lim) x;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end);
end $$;

revoke all on function public.admin_overview(), public.admin_installs(text, text, text, integer, integer), public.admin_bhajan_jobs(text, integer, integer),
  public.admin_stories(), public.admin_flags(), public.admin_set_flag(text, boolean, text), public.admin_audit(integer, integer) from public;
grant execute on function public.admin_overview(), public.admin_installs(text, text, text, integer, integer), public.admin_bhajan_jobs(text, integer, integer),
  public.admin_stories(), public.admin_flags(), public.admin_set_flag(text, boolean, text), public.admin_audit(integer, integer) to authenticated;
