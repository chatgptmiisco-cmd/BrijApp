-- Admin: show people's full name, email and phone number (owner decision, 2026-12-22).
-- Replaces the masked versions of three read functions. Same access rules as before: the list and detail are for the owner and
-- support roles, the export is owner-only. Opening a person, listing people and exporting are still written to the audit trail.
-- Additive: only `create or replace function`. No table or data changes.

create or replace function public.admin_users_list(p_q text default null, p_status text default null, p_locale text default null, p_limit integer default 25, p_cursor integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); total int; items jsonb; q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag(array['owner', 'support']);
  select count(*)::int into total from public.profiles p join auth.users u on u.id = p.id
    where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
      and (q = '' or p.id::text like q || '%' or lower(coalesce(u.email, '')) like '%' || q || '%' or coalesce(u.phone, '') like '%' || q || '%' or lower(coalesce(p.display_name, '')) like '%' || q || '%');
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select p.id, nullif(btrim(coalesce(p.display_name, '')), '') as name, u.email, u.phone, p.locale, p.account_status as status, p.created_at, u.last_sign_in_at,
      (select count(*)::int from public.yatra_sessions y where y.user_id = p.id and y.deleted_at is null) as yatras,
      (select count(*)::int from public.sankalp_definitions s where s.user_id = p.id) as sankalps,
      (select count(*)::int from public.bhajans b where b.user_id = p.id and b.deleted_at is null) as bhajans
    from public.profiles p join auth.users u on u.id = p.id
    where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
      and (q = '' or p.id::text like q || '%' or lower(coalesce(u.email, '')) like '%' || q || '%' or coalesce(u.phone, '') like '%' || q || '%' or lower(coalesce(p.display_name, '')) like '%' || q || '%')
    order by p.created_at desc, p.id offset off limit lim) x;
  if off = 0 then perform public._audit('users.list', 'profile', null, 'viewed the user list', jsonb_build_object('search', q <> '', 'status', p_status, 'locale', p_locale, 'total', total)); end if;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end);
end $$;

create or replace function public.admin_user_detail(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.profiles; u auth.users; res jsonb;
begin
  perform public._ag(array['owner', 'support']);
  select * into p from public.profiles where id = p_id;
  if not found then raise exception 'unknown user' using errcode = '22023'; end if;
  select * into u from auth.users where id = p_id;
  perform public._audit('user.view', 'profile', p_id::text, 'opened the user page');
  res := jsonb_build_object(
    'id', p.id, 'name', nullif(btrim(coalesce(p.display_name, '')), ''), 'email', u.email, 'phone', u.phone, 'locale', p.locale, 'status', p.account_status,
    'createdAt', p.created_at, 'lastSignIn', u.last_sign_in_at,
    'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb),
    'consent', coalesce((select jsonb_object_agg(purpose, action) from (select distinct on (purpose) purpose, action from public.consent_events where user_id = p_id order by purpose, occurred_at desc) c), '{}'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('platform', platform, 'env', app_env, 'lastSeen', last_seen_at)) from public.push_tokens where user_id = p_id), '[]'::jsonb),
    'yatras', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'startedAt', started_at, 'km', round((distance_m / 1000)::numeric, 2), 'minutes', round(active_ms / 60000.0), 'completion', completion) order by started_at desc)
      from (select * from public.yatra_sessions where user_id = p_id and deleted_at is null order by started_at desc limit 20) y), '[]'::jsonb),
    'yatraTotals', (select jsonb_build_object('sessions', count(*), 'km', round((coalesce(sum(distance_m), 0) / 1000.0)::numeric, 1)) from public.yatra_sessions where user_id = p_id and deleted_at is null),
    'sankalp', jsonb_build_object('created', (select count(*) from public.sankalp_definitions where user_id = p_id), 'active', (select count(*) from public.sankalp_definitions where user_id = p_id and status = 'active')),
    'jaap', jsonb_build_object('total', (select coalesce(sum(ev.delta), 0) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where ev.user_id = p_id and d.is_jap),
      'activeDays', (select count(distinct ev.local_date) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where ev.user_id = p_id and d.is_jap)),
    'bhajans', jsonb_build_object('created', (select count(*) from public.bhajans where user_id = p_id and deleted_at is null), 'jobs', (select count(*) from public.bhajan_jobs where user_id = p_id), 'failed', (select count(*) from public.bhajan_jobs where user_id = p_id and status = 'FAILED')),
    'usage', coalesce((select jsonb_agg(jsonb_build_object('event', name, 'count', n, 'last', last) order by n desc) from (select name, count(*)::int n, max(occurred_at) last from public.app_events where user_id = p_id group by 1) x), '[]'::jsonb),
    'unavailable', jsonb_build_array('Passport achievements (stored on the phone only)', 'Support and feedback history (not collected yet)', 'Listening history before event tracking started'));
  return res;
end $$;

create or replace function public.admin_users_export(p_status text default null, p_locale text default null, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare rows jsonb;
begin
  perform public._ag(array['owner']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into rows from (
    select p.id, nullif(btrim(coalesce(p.display_name, '')), '') as name, u.email, u.phone, p.locale, p.account_status as status, p.created_at::date as created, u.last_sign_in_at::date as last_sign_in
    from public.profiles p join auth.users u on u.id = p.id where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
    order by p.created_at limit 5000) x;
  perform public._audit('users.export', 'profile', null, p_reason, jsonb_build_object('rows', jsonb_array_length(rows), 'status', p_status, 'locale', p_locale, 'fields', 'name, email, phone'));
  return rows;
end $$;
