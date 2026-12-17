-- Brij Command Centre backend (PROPOSED, not applied). Builds on 20261220000000_admin_console.sql (already applied by the owner).
-- ADDITIVE: new tables (app_event_catalog, app_events, app_funnels, content_revisions, admin_notifications) and admin_* functions.
-- The only change to something existing: admin_users.role now accepts five roles instead of two.
--
-- Roles            owner (Super Admin) | content_manager | support | analyst | viewer (read-only, same as analyst)
-- Privacy          nothing returns a recipe for identifying a person to analysts; support/owner see masked names and emails; sankalp titles,
--                  yatra points, recordings, push tokens and passwords are never returned. Reading a user's detail page is written to audit_logs.
-- Analytics        events are sent by the app in batches to public.track_events (anonymous install id + session id, optional user id when
--                  signed in), validated against app_event_catalog, de-duplicated by event id. Nothing is back-filled: history starts at the
--                  first event received (admin_command returns eventsSince).
-- Every function checks the role on the server; the browser holds only the publishable key.

-- ---------------------------------------------------------------- roles
alter table public.admin_users drop constraint if exists admin_users_role_check;
alter table public.admin_users add constraint admin_users_role_check check (role in ('owner', 'content_manager', 'support', 'analyst', 'viewer'));

create or replace function public._ag(p_roles text[] default null) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r text := public.admin_role();
begin
  if r is null or (p_roles is not null and not (r = any (p_roles))) then raise exception 'not authorised' using errcode = '42501'; end if;
  return r;
end $$;
revoke all on function public._ag(text[]) from public;

create or replace function public._audit(p_action text, p_type text, p_id text, p_reason text, p_meta jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, metadata)
  values ((select auth.uid()), public.admin_role(), p_action, p_type, p_id, left(p_reason, 300), p_meta)
$$;
revoke all on function public._audit(text, text, text, text, jsonb) from public;

create or replace function public._mask_email(e text) returns text language sql immutable set search_path = '' as $$
  select case when e is null or position('@' in e) < 2 then null else left(e, 1) || '***@' || split_part(e, '@', 2) end
$$;
create or replace function public._mask_name(n text) returns text language sql immutable set search_path = '' as $$
  select case when n is null or n = '' then null when length(n) <= 2 then left(n, 1) || '*' else left(n, 2) || repeat('*', least(length(n) - 2, 6)) end
$$;
revoke all on function public._mask_email(text), public._mask_name(text) from public;

create or replace function public.admin_me() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r text := public._ag();
begin
  return jsonb_build_object('role', r, 'email', public._mask_email((select email from auth.users where id = (select auth.uid()))),
    'can', jsonb_build_object(
      'users', r in ('owner', 'support'), 'usersManage', r in ('owner', 'support'), 'usersExport', r = 'owner',
      'contentWrite', r in ('owner', 'content_manager'), 'notify', r in ('owner', 'content_manager'),
      'flags', r = 'owner', 'team', r = 'owner', 'audit', r in ('owner', 'support'), 'purge', r = 'owner', 'health', true));
end $$;

-- ---------------------------------------------------------------- analytics events
create table if not exists public.app_event_catalog (
  name text primary key check (name ~ '^[a-z][a-z0-9_]{2,40}$'),
  module text not null,
  description text not null,
  allowed_keys text[] not null default '{}'
);
insert into public.app_event_catalog (name, module, description, allowed_keys) values
  ('app_open', 'core', 'The app came to the foreground', '{}'),
  ('screen_view', 'core', 'A screen was shown (route pattern, no ids, no query)', '{screen}'),
  ('onboarding_step', 'onboarding', 'A step of first-run set-up finished or was skipped', '{step,outcome}'),
  ('signup', 'accounts', 'An account was created', '{method}'),
  ('yatra_start', 'yatra', 'A yatra was started', '{}'),
  ('yatra_complete', 'yatra', 'A yatra was finished', '{km}'),
  ('place_view', 'yatra', 'A place page was opened', '{place_id,town}'),
  ('story_play', 'shravan', 'A Brij story started playing', '{story_id}'),
  ('story_complete', 'shravan', 'A Brij story finished or was left', '{story_id,seconds,finished}'),
  ('bhakti_play', 'bhakti', 'A bhakti composition started', '{composition_id}'),
  ('bhakti_complete', 'bhakti', 'A bhakti composition finished or was left', '{composition_id,seconds,finished}'),
  ('jaap_session', 'jaap', 'A naam jaap session ended', '{count,seconds}'),
  ('bhajan_create', 'bhajan', 'A bhajan generation was requested', '{outcome}'),
  ('sankalp_create', 'sankalp', 'A sankalp was created', '{kind}'),
  ('sankalp_complete', 'sankalp', 'A sankalp was completed', '{kind}'),
  ('seva_org_view', 'seva', 'An organisation page was opened', '{org_id}'),
  ('seva_contact', 'seva', 'A contact button was tapped (never the number itself)', '{channel}'),
  ('seva_report', 'seva', 'Wrong information was reported', '{reason}'),
  ('passport_stamp', 'passport', 'A passport stamp was earned', '{kind}'),
  ('parivar_view', 'parivar', 'A Parivar tab was opened', '{tab}'),
  ('notification_open', 'notify', 'The app was opened from a notification', '{notification_id}')
on conflict (name) do nothing;
alter table public.app_event_catalog enable row level security;
revoke all on public.app_event_catalog from anon, authenticated, service_role;

create table if not exists public.app_events (
  id uuid primary key,                                   -- generated on the phone: a retry can never count twice
  install_id uuid not null,
  session_id uuid not null,
  user_id uuid references auth.users (id) on delete cascade,   -- only when signed in; removing the account removes its events
  name text not null references public.app_event_catalog (name),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 600),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  platform text check (platform in ('android', 'ios')),
  app_version text check (char_length(app_version) <= 32),
  app_env text check (app_env in ('dev', 'staging', 'production'))
);
create index if not exists app_events_time_idx on public.app_events (occurred_at);
create index if not exists app_events_name_time_idx on public.app_events (name, occurred_at);
create index if not exists app_events_install_time_idx on public.app_events (install_id, occurred_at);
create index if not exists app_events_user_idx on public.app_events (user_id) where user_id is not null;
create index if not exists app_events_session_idx on public.app_events (session_id, occurred_at);
alter table public.app_events enable row level security;      -- no policy: only the functions below touch it
revoke all on public.app_events from anon, authenticated, service_role;

-- Batch ingestion. Invalid events are dropped (counted), duplicates ignored. Only catalogued names and keys are stored.
create or replace function public.track_events(p_install_id uuid, p_session_id uuid, p_platform text, p_app_version text, p_app_env text, p_events jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e jsonb; k text; v jsonb; allowed text[]; nm text; at_ timestamptz; ok boolean; acc int := 0; rej int := 0; dup int := 0; n int; uid uuid := (select auth.uid()); props jsonb;
begin
  if p_install_id is null or p_session_id is null or jsonb_typeof(p_events) <> 'array' then raise exception 'bad request' using errcode = '22023'; end if;
  if p_platform not in ('android', 'ios') or p_app_env not in ('dev', 'staging', 'production') then raise exception 'bad request' using errcode = '22023'; end if;
  if jsonb_array_length(p_events) > 100 then raise exception 'too many events' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_events) loop
    ok := true; props := '{}'::jsonb;
    begin
      nm := e ->> 'name';
      select allowed_keys into allowed from public.app_event_catalog where name = nm;
      at_ := (e ->> 'at')::timestamptz;
      if allowed is null or (e ->> 'id') is null or at_ < now() - interval '7 days' or at_ > now() + interval '5 minutes' then ok := false;
      else
        perform (e ->> 'id')::uuid;
        if jsonb_typeof(coalesce(e -> 'props', '{}'::jsonb)) <> 'object' then ok := false; end if;
        if ok then
          for k, v in select * from jsonb_each(coalesce(e -> 'props', '{}'::jsonb)) loop
            if not (k = any (allowed)) or jsonb_typeof(v) not in ('string', 'number', 'boolean') or (jsonb_typeof(v) = 'string' and length(v #>> '{}') > 64)
               or (jsonb_typeof(v) = 'number' and abs((v #>> '{}')::numeric) > 1000000) then ok := false; exit; end if;
            props := props || jsonb_build_object(k, v);
          end loop;
        end if;
      end if;
    exception when others then ok := false; end;
    if not ok then rej := rej + 1; continue; end if;
    insert into public.app_events (id, install_id, session_id, user_id, name, props, occurred_at, platform, app_version, app_env)
    values ((e ->> 'id')::uuid, p_install_id, p_session_id, uid, nm, props, at_, p_platform, left(p_app_version, 32), p_app_env)
    on conflict (id) do nothing;
    get diagnostics n = row_count;
    if n = 1 then acc := acc + 1; else dup := dup + 1; end if;
  end loop;
  return jsonb_build_object('accepted', acc, 'rejected', rej, 'duplicates', dup);
end $$;
revoke all on function public.track_events(uuid, uuid, text, text, text, jsonb) from public;
grant execute on function public.track_events(uuid, uuid, text, text, text, jsonb) to anon, authenticated;

-- "Stop tracking me": the phone asks the server to forget its events (same idea as forget_app_install).
create or replace function public.forget_app_events(p_install_id uuid) returns void
language sql security definer set search_path = '' as $$ delete from public.app_events where install_id = p_install_id $$;
revoke all on function public.forget_app_events(uuid) from public;
grant execute on function public.forget_app_events(uuid) to anon, authenticated;

create or replace function public.admin_purge_events(p_days integer, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  perform public._ag(array['owner']);
  if p_days is null or p_days < 30 then raise exception 'keep at least 30 days' using errcode = '22023'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  delete from public.app_events where occurred_at < now() - make_interval(days => p_days);
  get diagnostics n = row_count;
  perform public._audit('events.purge', 'app_events', null, p_reason, jsonb_build_object('olderThanDays', p_days, 'deleted', n));
  return jsonb_build_object('deleted', n);
end $$;

-- funnels: ordered steps per install within the window
create table if not exists public.app_funnels (
  key text primary key,
  label text not null,
  steps jsonb not null          -- [{label, name, where:{prop:value}}]
);
insert into public.app_funnels (key, label, steps) values
  ('onboarding', 'First-run set-up', '[{"label":"Opened the app","name":"app_open"},{"label":"Language chosen","name":"onboarding_step","where":{"step":"language"}},{"label":"Set-up finished","name":"onboarding_step","where":{"step":"done"}}]'),
  ('registration', 'Registration', '[{"label":"Opened the app","name":"app_open"},{"label":"Reached sign-in","name":"screen_view","where":{"screen":"/login"}},{"label":"Account created","name":"signup"}]'),
  ('yatra', 'Yatra', '[{"label":"Opened Yatra","name":"screen_view","where":{"screen":"/yatra"}},{"label":"Started a yatra","name":"yatra_start"},{"label":"Completed it","name":"yatra_complete"}]'),
  ('story', 'Brij Shravan story', '[{"label":"Opened Shravan","name":"screen_view","where":{"screen":"/shravan"}},{"label":"Started a story","name":"story_play"},{"label":"Finished it","name":"story_complete","where":{"finished":true}}]'),
  ('sankalp', 'Sankalp', '[{"label":"Opened Sankalp","name":"screen_view","where":{"screen":"/sankalp"}},{"label":"Created one","name":"sankalp_create"},{"label":"Completed one","name":"sankalp_complete"}]'),
  ('seva', 'Seva organisation', '[{"label":"Opened My Seva","name":"screen_view","where":{"screen":"/seva"}},{"label":"Viewed an organisation","name":"seva_org_view"},{"label":"Tapped a contact button","name":"seva_contact"}]')
on conflict (key) do nothing;
alter table public.app_funnels enable row level security;
revoke all on public.app_funnels from anon, authenticated, service_role;

create or replace function public.admin_funnel(p_key text, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f public.app_funnels; st jsonb; i int; n int; sql text := ''; cond text; k text; v jsonb; res jsonb; w text := format('e.occurred_at >= %L::date and e.occurred_at < (%L::date + 1)', p_from, p_to);
begin
  perform public._ag();
  select * into f from public.app_funnels where key = p_key;
  if not found then raise exception 'unknown funnel' using errcode = '22023'; end if;
  n := jsonb_array_length(f.steps);
  for i in 0 .. n - 1 loop
    st := f.steps -> i;
    cond := format('e.name = %L', st ->> 'name');
    for k, v in select * from jsonb_each(coalesce(st -> 'where', '{}'::jsonb)) loop
      cond := cond || case jsonb_typeof(v) when 'boolean' then format(' and (e.props ->> %L) = %L', k, v #>> '{}') when 'number' then format(' and (e.props ->> %L) = %L', k, v #>> '{}') else format(' and (e.props ->> %L) = %L', k, v #>> '{}') end;
    end loop;
    if i = 0 then
      sql := format('s0 as (select e.install_id, min(e.occurred_at) t from public.app_events e where %s and %s group by 1)', cond, w);
    else
      sql := sql || format(', s%s as (select p.install_id, (select min(e.occurred_at) from public.app_events e where e.install_id = p.install_id and %s and e.occurred_at >= p.t and %s) t from s%s p where p.t is not null)', i, cond, w, i - 1);
    end if;
  end loop;
  sql := 'with ' || sql || ' select jsonb_build_array(' || (select string_agg(format('(select count(*)::int from s%s where t is not null)', g), ',' order by g) from generate_series(0, n - 1) g) || ')';
  execute sql into res;
  return jsonb_build_object('key', f.key, 'label', f.label, 'steps', (select jsonb_agg(jsonb_build_object('label', s ->> 'label', 'count', res -> (ord::int - 1)) order by ord) from jsonb_array_elements(f.steps) with ordinality as t(s, ord)));
end $$;

create or replace function public.admin_funnel_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform public._ag(); return coalesce((select jsonb_agg(jsonb_build_object('key', key, 'label', label) order by key) from public.app_funnels), '[]'::jsonb); end $$;

-- ---------------------------------------------------------------- Command Centre
create or replace function public._period(p_from date, p_to date, out f date, out t date, out pf date, out pt date, out days int)
language plpgsql immutable set search_path = '' as $$
begin
  f := least(p_from, p_to); t := greatest(p_from, p_to);
  if t - f > 366 then f := t - 366; end if;
  days := t - f + 1; pt := f - 1; pf := f - days;
end $$;

create or replace function public.admin_command(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pr record; res jsonb; since timestamptz;
begin
  perform public._ag();
  select * into pr from public._period(p_from, p_to);
  select min(occurred_at) into since from public.app_events;
  res := jsonb_build_object('from', pr.f, 'to', pr.t, 'days', pr.days, 'eventsSince', since, 'generatedAt', now());

  res := res || jsonb_build_object('kpi', jsonb_build_object(
    'accountsTotal', jsonb_build_object('cur', (select count(*) from public.profiles where created_at < pr.t + 1), 'prev', (select count(*) from public.profiles where created_at < pr.pt + 1)),
    'newAccounts', jsonb_build_object('cur', (select count(*) from public.profiles where created_at >= pr.f and created_at < pr.t + 1), 'prev', (select count(*) from public.profiles where created_at >= pr.pf and created_at < pr.pt + 1)),
    'newInstalls', jsonb_build_object('cur', (select count(*) from public.app_installs where first_seen_at >= pr.f and first_seen_at < pr.t + 1), 'prev', (select count(*) from public.app_installs where first_seen_at >= pr.pf and first_seen_at < pr.pt + 1)),
    'yatrasStarted', jsonb_build_object('cur', (select count(*) from public.yatra_sessions where deleted_at is null and started_at >= pr.f and started_at < pr.t + 1), 'prev', (select count(*) from public.yatra_sessions where deleted_at is null and started_at >= pr.pf and started_at < pr.pt + 1)),
    'yatrasCompleted', jsonb_build_object('cur', (select count(*) from public.yatra_sessions where deleted_at is null and completion = 'completed' and started_at >= pr.f and started_at < pr.t + 1), 'prev', (select count(*) from public.yatra_sessions where deleted_at is null and completion = 'completed' and started_at >= pr.pf and started_at < pr.pt + 1)),
    'bhajans', jsonb_build_object('cur', (select count(*) from public.bhajan_jobs where created_at >= pr.f and created_at < pr.t + 1), 'prev', (select count(*) from public.bhajan_jobs where created_at >= pr.pf and created_at < pr.pt + 1)),
    'sankalpsCreated', jsonb_build_object('cur', (select count(*) from public.sankalp_definitions where created_at >= pr.f and created_at < pr.t + 1), 'prev', (select count(*) from public.sankalp_definitions where created_at >= pr.pf and created_at < pr.pt + 1)),
    'jaapCount', jsonb_build_object('cur', (select coalesce(sum(ev.delta), 0) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where d.is_jap and ev.local_date between pr.f and pr.t), 'prev', (select coalesce(sum(ev.delta), 0) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where d.is_jap and ev.local_date between pr.pf and pr.pt)),
    'sevaOrgs', jsonb_build_object('cur', (select count(*) from public.seva_orgs where status in ('listed', 'verified')), 'prev', null)));

  if since is not null then
    res := res || jsonb_build_object('events', jsonb_build_object(
      'activeInstalls', jsonb_build_object('cur', (select count(distinct install_id) from public.app_events where occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select count(distinct install_id) from public.app_events where occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'sessions', jsonb_build_object('cur', (select count(distinct session_id) from public.app_events where occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select count(distinct session_id) from public.app_events where occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'storyPlays', jsonb_build_object('cur', (select count(*) from public.app_events where name = 'story_play' and occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select count(*) from public.app_events where name = 'story_play' and occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'listenSeconds', jsonb_build_object('cur', (select coalesce(sum((props ->> 'seconds')::numeric), 0) from public.app_events where name in ('story_complete', 'bhakti_complete', 'jaap_session') and props ? 'seconds' and occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select coalesce(sum((props ->> 'seconds')::numeric), 0) from public.app_events where name in ('story_complete', 'bhakti_complete', 'jaap_session') and props ? 'seconds' and occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'placesViewed', jsonb_build_object('cur', (select count(distinct props ->> 'place_id') from public.app_events where name = 'place_view' and occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select count(distinct props ->> 'place_id') from public.app_events where name = 'place_view' and occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'sevaInteractions', jsonb_build_object('cur', (select count(*) from public.app_events where name in ('seva_org_view', 'seva_contact') and occurred_at >= pr.f and occurred_at < pr.t + 1), 'prev', (select count(*) from public.app_events where name in ('seva_org_view', 'seva_contact') and occurred_at >= pr.pf and occurred_at < pr.pt + 1)),
      'dau', (select count(distinct install_id) from public.app_events where occurred_at >= now() - interval '1 day'),
      'wau', (select count(distinct install_id) from public.app_events where occurred_at >= now() - interval '7 days'),
      'mau', (select count(distinct install_id) from public.app_events where occurred_at >= now() - interval '30 days'),
      'features', coalesce((select jsonb_agg(x order by x.n desc) from (select c.module, count(*)::int n, count(distinct e.install_id)::int installs from public.app_events e join public.app_event_catalog c on c.name = e.name where e.occurred_at >= pr.f and e.occurred_at < pr.t + 1 and c.module <> 'core' group by 1) x), '[]'::jsonb)));
  end if;

  res := res || jsonb_build_object('series', coalesce((select jsonb_agg(jsonb_build_object(
      'day', g::date,
      'installs', (select count(*) from public.app_installs where first_seen_at::date = g::date),
      'accounts', (select count(*) from public.profiles where created_at::date = g::date),
      'yatras', (select count(*) from public.yatra_sessions where deleted_at is null and started_at::date = g::date),
      'active', case when since is null or g::date < since::date then null else (select count(distinct install_id) from public.app_events where occurred_at >= g::date and occurred_at < g::date + 1) end) order by g)
    from generate_series(pr.f::timestamp, pr.t::timestamp, interval '1 day') g), '[]'::jsonb));

  res := res || jsonb_build_object('pending', jsonb_build_object(
    'storiesInReview', (select count(*) from public.brij_stories where status = 'review'),
    'bhaktiInReview', (select count(*) from public.bhakti_compositions where status = 'review'),
    'sevaApplications', (select count(*) from public.seva_applications where status = 'submitted'),
    'sevaChanges', (select count(*) from public.seva_org_changes where status = 'submitted'),
    'sevaReports', (select count(*) from public.seva_reports where status = 'open')));

  res := res || jsonb_build_object('health', jsonb_build_object(
    'bhajanFailed24h', (select count(*) from public.bhajan_jobs where status = 'FAILED' and created_at > now() - interval '1 day'),
    'bhajanStuck', (select count(*) from public.bhajan_jobs where status not in ('COMPLETED', 'FAILED', 'CANCELLED', 'DRAFT') and created_at < now() - interval '1 hour'),
    'lastHeartbeat', (select max(last_seen_at) from public.app_installs),
    'lastEvent', (select max(received_at) from public.app_events)));
  return res;
end $$;

-- ---------------------------------------------------------------- analytics (events only; honest "since" date comes with it)
create or replace function public.admin_analytics(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pr record; since timestamptz;
begin
  perform public._ag();
  select * into pr from public._period(p_from, p_to);
  select min(occurred_at) into since from public.app_events;
  if since is null then return jsonb_build_object('since', null); end if;
  return jsonb_build_object(
    'since', since, 'from', pr.f, 'to', pr.t,
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g::date,
        'active', case when g::date < since::date then null else (select count(distinct install_id) from public.app_events where occurred_at >= g::date and occurred_at < g::date + 1) end,
        'sessions', case when g::date < since::date then null else (select count(distinct session_id) from public.app_events where occurred_at >= g::date and occurred_at < g::date + 1) end,
        'newInstalls', case when g::date < since::date then null else (select count(*) from (select install_id, min(occurred_at)::date d from public.app_events group by 1) f where f.d = g::date) end) order by g)
      from generate_series(pr.f::timestamp, pr.t::timestamp, interval '1 day') g), '[]'::jsonb),
    'sessions', (select jsonb_build_object('count', count(*), 'avgSeconds', round(coalesce(avg(dur), 0)), 'perInstall', round(count(*)::numeric / nullif(count(distinct install_id), 0), 2))
      from (select session_id, install_id, extract(epoch from max(occurred_at) - min(occurred_at)) dur from public.app_events where occurred_at >= pr.f and occurred_at < pr.t + 1 group by 1, 2) s),
    'topScreens', coalesce((select jsonb_agg(x order by x.views desc) from (select props ->> 'screen' as screen, count(*)::int views, count(distinct install_id)::int installs from public.app_events
      where name = 'screen_view' and occurred_at >= pr.f and occurred_at < pr.t + 1 group by 1 order by 2 desc limit 15) x), '[]'::jsonb),
    'journeys', coalesce((select jsonb_agg(x order by x.n desc) from (select a, b, count(*)::int n from (
        select props ->> 'screen' a, lead(props ->> 'screen') over (partition by session_id order by occurred_at) b from public.app_events
        where name = 'screen_view' and occurred_at >= pr.f and occurred_at < pr.t + 1) t where b is not null and a <> b group by 1, 2 order by 3 desc limit 12) x), '[]'::jsonb),
    'platforms', coalesce((select jsonb_agg(x) from (select platform, app_version, count(distinct install_id)::int installs from public.app_events where occurred_at >= pr.f and occurred_at < pr.t + 1 group by 1, 2 order by 3 desc limit 12) x), '[]'::jsonb),
    'locales', coalesce((select jsonb_agg(x order by x.n desc) from (select locale, count(*)::int n from public.profiles group by 1) x), '[]'::jsonb),
    'installsByPlatform', coalesce((select jsonb_agg(x) from (select platform, count(*)::int n from public.app_installs where uninstalled_at is null group by 1) x), '[]'::jsonb),
    'features', coalesce((select jsonb_agg(x order by x.installs desc) from (select c.module, count(*)::int events, count(distinct e.install_id)::int installs,
        round(100.0 * count(distinct e.install_id) / nullif((select count(distinct install_id) from public.app_events where occurred_at >= pr.f and occurred_at < pr.t + 1), 0), 1) adoption
      from public.app_events e join public.app_event_catalog c on c.name = e.name where e.occurred_at >= pr.f and e.occurred_at < pr.t + 1 and c.module <> 'core' group by 1) x), '[]'::jsonb));
end $$;

create or replace function public.admin_retention() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz;
begin
  perform public._ag();
  select min(occurred_at) into since from public.app_events;
  if since is null then return jsonb_build_object('since', null); end if;
  return (with act as (select distinct install_id, occurred_at::date d from public.app_events),
    fst as (select install_id, min(d) f from act group by 1),
    n as (select n from (values (1), (7), (30)) v(n)),
    wk as (select date_trunc('week', f)::date week, install_id from fst),
    cm as (select wk.week, g.wn, count(distinct a.install_id)::int n from wk cross join generate_series(0, 7) as g(wn) join act a on a.install_id = wk.install_id and a.d >= wk.week + g.wn * 7 and a.d < wk.week + g.wn * 7 + 7 group by 1, 2)
    select jsonb_build_object('since', since,
      'points', (select jsonb_agg(jsonb_build_object('day', n.n, 'cohort', (select count(*) from fst where f <= current_date - n.n),
          'retained', (select count(*) from fst f join act a on a.install_id = f.install_id and a.d = f.f + n.n where f.f <= current_date - n.n)) order by n.n) from n),
      'cohorts', coalesce((select jsonb_agg(jsonb_build_object('week', c.week, 'size', c.size, 'retained', c.retained) order by c.week) from (
          select z.week, z.size, (select jsonb_agg(coalesce(cm.n, 0) order by g.wn) from generate_series(0, 7) as g(wn) left join cm on cm.week = z.week and cm.wn = g.wn
                                   where z.week + g.wn * 7 <= current_date) as retained
          from (select week, count(*)::int size from wk group by 1 order by 1 desc limit 8) z) c), '[]'::jsonb),
      'inactive14d', (select count(*) from public.app_installs where uninstalled_at is null and last_seen_at < now() - interval '14 days'),
      'returning7d', (select count(distinct a.install_id) from act a join fst f on f.install_id = a.install_id where a.d >= current_date - 6 and f.f < current_date - 6),
      'new7d', (select count(*) from fst where f >= current_date - 6),
      'featureRetention', coalesce((select jsonb_agg(x) from (select c.module, count(distinct e.install_id) filter (where e.occurred_at >= now() - interval '14 days' and e.occurred_at < now() - interval '7 days')::int prior,
          count(distinct e.install_id) filter (where e.occurred_at >= now() - interval '14 days' and e.occurred_at < now() - interval '7 days'
            and exists (select 1 from public.app_events e2 join public.app_event_catalog c2 on c2.name = e2.name where e2.install_id = e.install_id and c2.module = c.module and e2.occurred_at >= now() - interval '7 days'))::int returned
          from public.app_events e join public.app_event_catalog c on c.name = e.name where c.module <> 'core' and e.occurred_at >= now() - interval '14 days' group by 1 order by 2 desc) x), '[]'::jsonb)));
end $$;

create or replace function public.admin_coverage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object('events', coalesce((select jsonb_agg(x order by x.module, x.name) from (
      select c.name, c.module, c.description, c.allowed_keys, count(e.id)::int total, min(e.occurred_at) first_at, max(e.occurred_at) last_at
      from public.app_event_catalog c left join public.app_events e on e.name = c.name group by c.name, c.module, c.description, c.allowed_keys) x), '[]'::jsonb),
    'sources', jsonb_build_object(
      'accounts', (select count(*) from public.profiles), 'yatra', (select count(*) from public.yatra_sessions), 'sankalp', (select count(*) from public.sankalp_definitions),
      'bhajan', (select count(*) from public.bhajan_jobs), 'installs', (select count(*) from public.app_installs), 'sevaOrgs', (select count(*) from public.seva_orgs)));
end $$;

-- ---------------------------------------------------------------- users (masked, audited)
create or replace function public.admin_users_list(p_q text default null, p_status text default null, p_locale text default null, p_limit integer default 25, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); total int; items jsonb; q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag(array['owner', 'support']);
  select count(*)::int into total from public.profiles p join auth.users u on u.id = p.id
    where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
      and (q = '' or p.id::text like q || '%' or lower(u.email) = q or position(q in lower(coalesce(p.display_name, ''))) > 0);
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select p.id, public._mask_name(p.display_name) as name, public._mask_email(u.email) as email, p.locale, p.account_status as status, p.created_at, u.last_sign_in_at,
      (select count(*)::int from public.yatra_sessions y where y.user_id = p.id and y.deleted_at is null) as yatras,
      (select count(*)::int from public.sankalp_definitions s where s.user_id = p.id) as sankalps,
      (select count(*)::int from public.bhajans b where b.user_id = p.id and b.deleted_at is null) as bhajans
    from public.profiles p join auth.users u on u.id = p.id
    where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
      and (q = '' or p.id::text like q || '%' or lower(u.email) = q or position(q in lower(coalesce(p.display_name, ''))) > 0)
    order by p.created_at desc, p.id offset off limit lim) x;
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
    'id', p.id, 'name', public._mask_name(p.display_name), 'email', public._mask_email(u.email), 'locale', p.locale, 'status', p.account_status,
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

create or replace function public.admin_set_account_status(p_id uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  perform public._ag(array['owner', 'support']);
  if p_status not in ('active', 'suspended') then raise exception 'status must be active or suspended' using errcode = '22023'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select account_status into old from public.profiles where id = p_id;
  if not found then raise exception 'unknown user' using errcode = '22023'; end if;
  update public.profiles set account_status = p_status where id = p_id;
  perform public._audit('user.status', 'profile', p_id::text, p_reason, jsonb_build_object('from', old, 'to', p_status));
  return jsonb_build_object('id', p_id, 'status', p_status);
end $$;

create or replace function public.admin_users_export(p_status text default null, p_locale text default null, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare rows jsonb;
begin
  perform public._ag(array['owner']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into rows from (
    select p.id, p.locale, p.account_status as status, p.created_at::date as created, u.last_sign_in_at::date as last_sign_in
    from public.profiles p join auth.users u on u.id = p.id where (p_status is null or p.account_status = p_status) and (p_locale is null or p.locale = p_locale)
    order by p.created_at limit 5000) x;
  perform public._audit('users.export', 'profile', null, p_reason, jsonb_build_object('rows', jsonb_array_length(rows), 'status', p_status, 'locale', p_locale));
  return rows;
end $$;

-- ---------------------------------------------------------------- places (atlas read model)
create or replace function public.admin_places(p_q text default null, p_town text default null, p_issue text default null, p_limit integer default 25, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); total int; items jsonb; q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag();
  return (with base as (
      select a.id, a.label, a.town, a.grp, a.district, a.lat, a.lon, a.rank, a.geo_precision, a.img is not null as has_photo, (a.doc ? 'vis') as has_timings,
        (a.item -> 'n' ->> 'hi') is not null as has_hi, (a.item -> 'n' ->> 'gu') is not null as has_gu, (a.doc ? 'pf') as has_profile,
        (select count(*) from public.atlas_places b where b.town is not distinct from a.town and lower(b.label) = lower(a.label)) > 1 as duplicate
      from public.atlas_places a where (p_town is null or a.town = p_town) and (q = '' or position(q in lower(a.label)) > 0 or a.id = p_q)),
    iss as (select *, array_remove(array[case when not has_photo then 'no_photo' end, case when not has_timings then 'no_timings' end, case when not has_hi then 'no_hindi' end,
        case when not has_gu then 'no_gujarati' end, case when not has_profile then 'no_profile' end, case when duplicate then 'duplicate_name' end, case when lat is null then 'no_coordinates' end], null) as issues from base),
    f as (select * from iss where p_issue is null or p_issue = any (issues))
    select jsonb_build_object('total', (select count(*) from f), 'next', case when off + lim < (select count(*) from f) then off + lim else null end,
      'items', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from f order by rank desc, label offset off limit lim) x), '[]'::jsonb)));
end $$;

create or replace function public.admin_places_quality() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'total', (select count(*) from public.atlas_places),
    'withPhoto', (select count(*) from public.atlas_places where img is not null),
    'withTimings', (select count(*) from public.atlas_places where doc ? 'vis'),
    'withHindi', (select count(*) from public.atlas_places where (item -> 'n' ->> 'hi') is not null),
    'withGujarati', (select count(*) from public.atlas_places where (item -> 'n' ->> 'gu') is not null),
    'withProfile', (select count(*) from public.atlas_places where doc ? 'pf'),
    'duplicates', coalesce((select jsonb_agg(x) from (select lower(label) name, town, count(*)::int n from public.atlas_places group by 1, 2 having count(*) > 1) x), '[]'::jsonb),
    'byTown', coalesce((select jsonb_agg(x order by x.n desc) from (select coalesce(town, 'Unassigned') town, count(*)::int n from public.atlas_places group by 1) x), '[]'::jsonb),
    'byGroup', coalesce((select jsonb_agg(x order by x.n desc) from (select grp, count(*)::int n from public.atlas_places group by 1) x), '[]'::jsonb),
    'topViewed', coalesce((select jsonb_agg(x) from (select e.props ->> 'place_id' id, coalesce(a.label, e.props ->> 'place_id') label, count(*)::int views, count(distinct e.install_id)::int installs
        from public.app_events e left join public.atlas_places a on a.id = e.props ->> 'place_id' where e.name = 'place_view' group by 1, 2 order by 3 desc limit 10) x), '[]'::jsonb),
    'lastLoaded', (select loaded_at from public.atlas_meta where id = 1));
end $$;

-- ---------------------------------------------------------------- content operations (stories, bhakti) with revisions
create table if not exists public.content_revisions (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('story', 'bhakti')),
  item_id text not null,
  field text not null,
  old_value text, new_value text,
  actor uuid, reason text,
  created_at timestamptz not null default now()
);
create index if not exists content_revisions_item_idx on public.content_revisions (kind, item_id, created_at desc);
alter table public.content_revisions enable row level security;
revoke all on public.content_revisions from anon, authenticated, service_role;

create or replace function public.admin_content_items(p_kind text, p_q text default null, p_status text default null, p_issue text default null, p_limit integer default 25, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); q text := lower(btrim(coalesce(p_q, ''))); res jsonb;
begin
  perform public._ag();
  if p_kind = 'story' then
    res := (with b as (select s.id, s.title ->> 'en' as title, s.region, s.category, s.status, s.source_status, s.reviewed_by, s.reviewed_on, s.updated_at,
        array_remove(array[case when coalesce(s.title ->> 'en', '') = '' then 'no_english_title' end, case when coalesce(s.title ->> 'hi', '') = '' then 'no_hindi_title' end,
          case when coalesce(s.title ->> 'gu', '') = '' then 'no_gujarati_title' end, case when coalesce(s.title ->> 'hinglish', '') = '' then 'no_hinglish_title' end,
          case when coalesce(s.body ->> 'en', '') = '' then 'no_english_script' end, case when coalesce(s.body ->> 'hi', '') = '' then 'no_hindi_script' end,
          case when coalesce(s.body ->> 'gu', '') = '' then 'no_gujarati_script' end, case when coalesce(s.body ->> 'hinglish', '') = '' then 'no_hinglish_script' end,
          case when s.reviewed_by is null then 'not_reviewed' end, case when jsonb_array_length(s.sources) = 0 then 'no_sources' end], null) as issues
      from public.brij_stories s where (p_status is null or s.status = p_status) and (q = '' or position(q in lower(coalesce(s.title ->> 'en', ''))) > 0 or s.id = q)),
      f as (select * from b where p_issue is null or p_issue = any (issues))
      select jsonb_build_object('total', (select count(*) from f), 'next', case when off + lim < (select count(*) from f) then off + lim else null end,
        'items', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from f order by title offset off limit lim) x), '[]'::jsonb)));
  elsif p_kind = 'bhakti' then
    res := (with b as (select c.id, c.title ->> 'en' as title, c.category, c.deity, c.status, c.source_status, c.text_verified, c.updated_at,
        (select count(*) from public.bhakti_audio_variants v where v.composition_id = c.id and not v.rejected)::int as audio,
        (select count(*) from public.bhakti_audio_variants v where v.composition_id = c.id and not v.rejected and v.licence_verified_on is not null)::int as audio_licensed,
        array_remove(array[case when coalesce(c.title ->> 'en', '') = '' then 'no_english_title' end, case when coalesce(c.title ->> 'hi', '') = '' then 'no_hindi_title' end,
          case when coalesce(c.title ->> 'gu', '') = '' then 'no_gujarati_title' end, case when c.text_original is null then 'no_lyrics' end, case when c.transliteration is null then 'no_transliteration' end,
          case when c.meaning = '{}'::jsonb then 'no_meaning' end, case when not c.text_verified then 'text_not_verified' end, case when c.artwork_path is null then 'no_artwork' end,
          case when not exists (select 1 from public.bhakti_audio_variants v where v.composition_id = c.id and not v.rejected) then 'no_audio' end,
          case when c.traditional_source is null then 'no_source' end], null) as issues
      from public.bhakti_compositions c where (p_status is null or c.status = p_status) and (q = '' or position(q in lower(coalesce(c.title ->> 'en', ''))) > 0 or c.id = q)),
      f as (select * from b where p_issue is null or p_issue = any (issues))
      select jsonb_build_object('total', (select count(*) from f), 'next', case when off + lim < (select count(*) from f) then off + lim else null end,
        'items', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from f order by title offset off limit lim) x), '[]'::jsonb)));
  else raise exception 'unknown kind' using errcode = '22023'; end if;
  return res;
end $$;

create or replace function public.admin_content_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'stories', jsonb_build_object('total', (select count(*) from public.brij_stories), 'byStatus', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.brij_stories group by 1) x), '{}'::jsonb),
      'langs', jsonb_build_object('title', jsonb_build_object('en', (select count(*) from public.brij_stories where coalesce(title ->> 'en', '') <> ''), 'hi', (select count(*) from public.brij_stories where coalesce(title ->> 'hi', '') <> ''), 'gu', (select count(*) from public.brij_stories where coalesce(title ->> 'gu', '') <> ''), 'hinglish', (select count(*) from public.brij_stories where coalesce(title ->> 'hinglish', '') <> '')),
        'body', jsonb_build_object('en', (select count(*) from public.brij_stories where coalesce(body ->> 'en', '') <> ''), 'hi', (select count(*) from public.brij_stories where coalesce(body ->> 'hi', '') <> ''), 'gu', (select count(*) from public.brij_stories where coalesce(body ->> 'gu', '') <> ''), 'hinglish', (select count(*) from public.brij_stories where coalesce(body ->> 'hinglish', '') <> ''))),
      'reviewed', (select count(*) from public.brij_stories where reviewed_by is not null), 'audio', 0,
      'plays', (select count(*) from public.app_events where name = 'story_play'), 'completes', (select count(*) from public.app_events where name = 'story_complete' and props ->> 'finished' = 'true'),
      'topPlayed', coalesce((select jsonb_agg(x) from (select e.props ->> 'story_id' id, coalesce(s.title ->> 'en', e.props ->> 'story_id') title, count(*)::int plays from public.app_events e left join public.brij_stories s on s.id = e.props ->> 'story_id' where e.name = 'story_play' group by 1, 2 order by 3 desc limit 8) x), '[]'::jsonb)),
    'bhakti', jsonb_build_object('total', (select count(*) from public.bhakti_compositions), 'byStatus', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.bhakti_compositions group by 1) x), '{}'::jsonb),
      'withAudio', (select count(distinct composition_id) from public.bhakti_audio_variants where not rejected), 'textVerified', (select count(*) from public.bhakti_compositions where text_verified),
      'withArtwork', (select count(*) from public.bhakti_compositions where artwork_path is not null), 'audioLicensed', (select count(*) from public.bhakti_audio_variants where not rejected and licence_verified_on is not null), 'audioTotal', (select count(*) from public.bhakti_audio_variants where not rejected),
      'byCategory', coalesce((select jsonb_agg(x order by x.n desc) from (select category, count(*)::int n from public.bhakti_compositions group by 1) x), '[]'::jsonb),
      'byDeity', coalesce((select jsonb_agg(x order by x.n desc) from (select deity, count(*)::int n from public.bhakti_compositions group by 1 order by 2 desc limit 10) x), '[]'::jsonb),
      'plays', (select count(*) from public.app_events where name = 'bhakti_play'),
      'topPlayed', coalesce((select jsonb_agg(x) from (select e.props ->> 'composition_id' id, coalesce(c.title ->> 'en', e.props ->> 'composition_id') title, count(*)::int plays from public.app_events e left join public.bhakti_compositions c on c.id = e.props ->> 'composition_id' where e.name = 'bhakti_play' group by 1, 2 order by 3 desc limit 8) x), '[]'::jsonb)));
end $$;

create or replace function public.admin_set_content_status(p_kind text, p_id text, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  perform public._ag(array['owner', 'content_manager']);
  if p_status not in ('draft', 'review', 'published') then raise exception 'status must be draft, review or published' using errcode = '22023'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  if p_kind = 'story' then
    select status into old from public.brij_stories where id = p_id;
    if not found then raise exception 'unknown item' using errcode = '22023'; end if;
    update public.brij_stories set status = p_status where id = p_id;
  elsif p_kind = 'bhakti' then
    select status into old from public.bhakti_compositions where id = p_id;
    if not found then raise exception 'unknown item' using errcode = '22023'; end if;
    update public.bhakti_compositions set status = p_status where id = p_id;   -- the table's own check refuses publishing unverified text
  else raise exception 'unknown kind' using errcode = '22023'; end if;
  insert into public.content_revisions (kind, item_id, field, old_value, new_value, actor, reason) values (p_kind, p_id, 'status', old, p_status, (select auth.uid()), left(p_reason, 300));
  perform public._audit('content.status', p_kind, p_id, p_reason, jsonb_build_object('from', old, 'to', p_status));
  return jsonb_build_object('id', p_id, 'status', p_status, 'previous', old);
end $$;

create or replace function public.admin_revisions(p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return coalesce((select jsonb_agg(to_jsonb(x)) from (select id, field, old_value, new_value, reason, created_at, left(md5(coalesce(actor::text, '')), 8) as actor from public.content_revisions where kind = p_kind and item_id = p_id order by id desc limit 30) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- sankalp, naam jaap (aggregates only: titles and goals are private)
create or replace function public.admin_sankalp_stats(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pr record; streaks jsonb;
begin
  perform public._ag();
  select * into pr from public._period(p_from, p_to);
  -- longest run of consecutive jaap days per person, bucketed (people counts only)
  with d as (select distinct ev.user_id, ev.local_date from public.sankalp_events ev join public.sankalp_definitions df on df.id = ev.goal_id where df.is_jap),
       g as (select user_id, local_date, local_date - (dense_rank() over (partition by user_id order by local_date))::int as grp from d),
       r as (select user_id, count(*) as run from g group by user_id, grp),
       m as (select user_id, max(run) as s from r group by user_id),
       b as (select case when s >= 30 then '30+ days' when s >= 14 then '14-29 days' when s >= 7 then '7-13 days' when s >= 3 then '3-6 days' else '1-2 days' end as bucket,
                    case when s >= 30 then 5 when s >= 14 then 4 when s >= 7 then 3 when s >= 3 then 2 else 1 end as o, count(*)::int as n from m group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket, 'people', n) order by o), '[]'::jsonb) into streaks from b;
  return jsonb_build_object(
    'definitions', (select count(*) from public.sankalp_definitions), 'people', (select count(distinct user_id) from public.sankalp_definitions),
    'byStatus', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.sankalp_definitions group by 1) x), '{}'::jsonb),
    'byKind', coalesce((select jsonb_agg(x order by x.n desc) from (select kind, count(*)::int n from public.sankalp_definitions group by 1) x), '[]'::jsonb),
    'byCadence', coalesce((select jsonb_agg(x order by x.n desc) from (select cadence, count(*)::int n from public.sankalp_definitions group by 1) x), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g::date,
        'created', (select count(*) from public.sankalp_definitions where created_at::date = g::date),
        'jaap', (select coalesce(sum(ev.delta), 0) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where d.is_jap and ev.local_date = g::date),
        'jaapPeople', (select count(distinct ev.user_id) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where d.is_jap and ev.local_date = g::date),
        'progress', (select count(*) from public.sankalp_events ev where ev.local_date = g::date)) order by g)
      from generate_series(pr.f::timestamp, pr.t::timestamp, interval '1 day') g), '[]'::jsonb),
    'jaap', jsonb_build_object('definitions', (select count(*) from public.sankalp_definitions where is_jap), 'people', (select count(distinct user_id) from public.sankalp_definitions where is_jap),
      'total', (select coalesce(sum(ev.delta), 0) from public.sankalp_events ev join public.sankalp_definitions d on d.id = ev.goal_id where d.is_jap),
      'streaks', streaks),
    'sessions', (select count(*) from public.app_events where name = 'jaap_session'));
end $$;

-- ---------------------------------------------------------------- bhajan studio
create or replace function public.admin_bhajan_stats(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pr record;
begin
  perform public._ag();
  select * into pr from public._period(p_from, p_to);
  return jsonb_build_object(
    'jobs', (select count(*) from public.bhajan_jobs where created_at >= pr.f and created_at < pr.t + 1),
    'completed', (select count(*) from public.bhajan_jobs where status = 'COMPLETED' and created_at >= pr.f and created_at < pr.t + 1),
    'failed', (select count(*) from public.bhajan_jobs where status = 'FAILED' and created_at >= pr.f and created_at < pr.t + 1),
    'open', (select count(*) from public.bhajan_jobs where status not in ('COMPLETED', 'FAILED', 'CANCELLED', 'DRAFT')),
    'avgSeconds', (select round(avg(extract(epoch from completed_at - started_at))) from public.bhajan_jobs where status = 'COMPLETED' and started_at is not null and completed_at is not null and created_at >= pr.f and created_at < pr.t + 1),
    'costPaise', (select coalesce(sum(coalesce(actual_cost_paise, estimated_cost_paise)), 0) from public.bhajan_jobs where created_at >= pr.f and created_at < pr.t + 1),
    'people', (select count(distinct user_id) from public.bhajan_jobs),
    'bhajans', (select count(*) from public.bhajans where deleted_at is null),
    'outputsBytes', null,
    'byMode', coalesce((select jsonb_agg(x) from (select mode, count(*)::int n from public.bhajan_jobs where created_at >= pr.f and created_at < pr.t + 1 group by 1) x), '[]'::jsonb),
    'errors', coalesce((select jsonb_agg(x order by x.n desc) from (select coalesce(error_category, 'unknown') category, count(*)::int n from public.bhajan_jobs where status = 'FAILED' and created_at >= pr.f and created_at < pr.t + 1 group by 1) x), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g::date, 'jobs', (select count(*) from public.bhajan_jobs where created_at::date = g::date), 'failed', (select count(*) from public.bhajan_jobs where status = 'FAILED' and created_at::date = g::date)) order by g)
      from generate_series(pr.f::timestamp, pr.t::timestamp, interval '1 day') g), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- My Seva
create or replace function public.admin_seva_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'orgs', (select count(*) from public.seva_orgs),
    'byStatus', coalesce((select jsonb_object_agg(status, n) from (select status, count(*)::int n from public.seva_orgs group by 1) x), '{}'::jsonb),
    'byState', coalesce((select jsonb_agg(x order by x.n desc) from (select coalesce(state, 'Unknown') state, count(*)::int n from public.seva_orgs where status in ('listed', 'verified') group by 1 order by 2 desc limit 10) x), '[]'::jsonb),
    'completeness', jsonb_build_object(
      'phone', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and phone is not null), 'website', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and website is not null),
      'description', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and coalesce(description, '') <> ''), 'photos', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and cardinality(photos) > 0),
      'coordinates', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and lat is not null), 'registration', (select count(*) from public.seva_orgs where status in ('listed', 'verified') and reg_number is not null),
      'denominator', (select count(*) from public.seva_orgs where status in ('listed', 'verified'))),
    'categories', coalesce((select jsonb_agg(x order by x.n desc) from (select c as category, count(*)::int n from public.seva_orgs, unnest(categories) c where status in ('listed', 'verified') group by 1 order by 2 desc limit 10) x), '[]'::jsonb),
    'queue', jsonb_build_object('applications', (select count(*) from public.seva_applications where status = 'submitted'), 'changes', (select count(*) from public.seva_org_changes where status = 'submitted'), 'reports', (select count(*) from public.seva_reports where status = 'open')),
    'interactions', coalesce((select jsonb_agg(x) from (select name, coalesce(props ->> 'channel', '') channel, count(*)::int n from public.app_events where name in ('seva_org_view', 'seva_contact') group by 1, 2 order by 3 desc) x), '[]'::jsonb),
    'topViewed', coalesce((select jsonb_agg(x) from (select e.props ->> 'org_id' id, coalesce(o.name, e.props ->> 'org_id') name, count(*)::int views from public.app_events e left join public.seva_orgs o on o.id::text = e.props ->> 'org_id' where e.name = 'seva_org_view' group by 1, 2 order by 3 desc limit 8) x), '[]'::jsonb));
end $$;

create or replace function public.admin_moderation_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'reports', coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id, r.org_id, o.name as org, r.reason, left(coalesce(r.note, ''), 240) as note, r.created_at from public.seva_reports r left join public.seva_orgs o on o.id = r.org_id where r.status = 'open' order by r.created_at limit 50) x), '[]'::jsonb),
    'applications', coalesce((select jsonb_agg(to_jsonb(x)) from (select a.id, a.kind, o.name as org, coalesce(a.payload ->> 'name', o.name) as name, a.created_at, cardinality(a.documents) as documents from public.seva_applications a left join public.seva_orgs o on o.id = a.org_id where a.status = 'submitted' order by a.created_at limit 50) x), '[]'::jsonb),
    'changes', coalesce((select jsonb_agg(to_jsonb(x)) from (select c.id, c.org_id, o.name as org, (select array_agg(k) from jsonb_object_keys(c.patch) k) as fields, c.created_at from public.seva_org_changes c left join public.seva_orgs o on o.id = c.org_id where c.status = 'submitted' order by c.created_at limit 50) x), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- notifications (sending is done by the admin-send-push edge function)
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  body text not null check (char_length(body) between 1 and 178),
  route text check (route is null or route ~ '^/[a-z0-9/_-]{0,60}$'),
  app_env text check (app_env is null or app_env in ('dev', 'staging', 'production')),
  platform text check (platform is null or platform in ('android', 'ios')),
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'failed', 'cancelled')),
  audience_size integer, sent integer, failed integer, removed integer,
  created_by uuid, created_at timestamptz not null default now(), sent_at timestamptz, note text
);
alter table public.admin_notifications enable row level security;
revoke all on public.admin_notifications from anon, authenticated;
grant select, insert, update on public.admin_notifications to service_role;

create or replace function public.admin_audience(p_env text default null, p_platform text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object('devices', (select count(*) from public.push_tokens where (p_env is null or app_env = p_env) and (p_platform is null or platform = p_platform)),
    'people', (select count(distinct user_id) from public.push_tokens where (p_env is null or app_env = p_env) and (p_platform is null or platform = p_platform)));
end $$;

create or replace function public.admin_push_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'tokens', coalesce((select jsonb_agg(x) from (select platform, app_env, count(*)::int n from public.push_tokens group by 1, 2 order by 3 desc) x), '[]'::jsonb),
    'installs', (select count(*) from public.app_installs where uninstalled_at is null), 'installsWithPush', (select count(*) from public.app_installs where push_token is not null and uninstalled_at is null),
    'deadTokens', (select count(*) from public.app_installs where uninstalled_at is not null and push_token is not null),
    'opened', (select count(*) from public.app_events where name = 'notification_open'),
    'history', coalesce((select jsonb_agg(to_jsonb(x)) from (select id, title, body, route, app_env, platform, status, audience_size, sent, failed, removed, created_at, sent_at, note,
        (select count(*) from public.app_events e where e.name = 'notification_open' and e.props ->> 'notification_id' = n.id::text)::int as opened
      from public.admin_notifications n order by created_at desc limit 30) x), '[]'::jsonb));
end $$;

create or replace function public.admin_notification_draft(p_title text, p_body text, p_route text, p_env text, p_platform text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare id_ uuid; n int;
begin
  perform public._ag(array['owner', 'content_manager']);
  select count(*) into n from public.push_tokens where (p_env is null or app_env = p_env) and (p_platform is null or platform = p_platform);
  insert into public.admin_notifications (title, body, route, app_env, platform, audience_size, created_by) values (btrim(p_title), btrim(p_body), nullif(btrim(coalesce(p_route, '')), ''), p_env, p_platform, n, (select auth.uid())) returning id into id_;
  perform public._audit('notification.draft', 'notification', id_::text, 'drafted', jsonb_build_object('audience', n));
  return jsonb_build_object('id', id_, 'audience', n);
end $$;

create or replace function public.admin_notification_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._ag(array['owner', 'content_manager']);
  update public.admin_notifications set status = 'cancelled' where id = p_id and status = 'draft';
  if not found then raise exception 'only a draft can be cancelled' using errcode = '22023'; end if;
  perform public._audit('notification.cancel', 'notification', p_id::text, 'cancelled a draft');
end $$;

-- ---------------------------------------------------------------- system health
create or replace function public.admin_health() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r text := public._ag(); slow jsonb := null;
begin
  if r = 'owner' then
    begin
      execute $q$select coalesce(jsonb_agg(x), '[]'::jsonb) from (select left(regexp_replace(query, '\s+', ' ', 'g'), 110) as query, calls, round(mean_exec_time::numeric, 1) as mean_ms from pg_stat_statements
        where query not ilike '%pg_stat%' order by mean_exec_time desc limit 5) x$q$ into slow;
    exception when others then slow := null; end;
  end if;
  return jsonb_build_object('now', now(),
    'db', jsonb_build_object('bytes', pg_database_size(current_database()), 'connections', (select count(*) from pg_stat_activity where datname = current_database()),
      'cacheHit', (select round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) from pg_stat_database where datname = current_database()),
      'tables', coalesce((select jsonb_agg(x) from (select relname as name, pg_total_relation_size(c.oid) as bytes, c.reltuples::bigint as rows from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 2 desc limit 8) x), '[]'::jsonb), 'slow', slow),
    'storage', coalesce((select jsonb_agg(x) from (select bucket_id as bucket, count(*)::int objects, coalesce(sum((metadata ->> 'size')::bigint), 0) as bytes from storage.objects group by 1 order by 3 desc) x), '[]'::jsonb),
    'jobs', jsonb_build_object('failed24h', (select count(*) from public.bhajan_jobs where status = 'FAILED' and created_at > now() - interval '1 day'), 'total24h', (select count(*) from public.bhajan_jobs where created_at > now() - interval '1 day'),
      'stuck', (select count(*) from public.bhajan_jobs where status not in ('COMPLETED', 'FAILED', 'CANCELLED', 'DRAFT') and created_at < now() - interval '1 hour'),
      'recentFailures', coalesce((select jsonb_agg(to_jsonb(x)) from (select id, status, coalesce(error_category, 'unknown') as category, provider, created_at from public.bhajan_jobs where status = 'FAILED' order by created_at desc limit 8) x), '[]'::jsonb)),
    'push', jsonb_build_object('tokens', (select count(*) from public.push_tokens), 'dead', (select count(*) from public.app_installs where uninstalled_at is not null and push_token is not null),
      'lastFailedSend', (select max(created_at) from public.admin_notifications where status = 'failed')),
    'ingest', jsonb_build_object('eventsLastHour', (select count(*) from public.app_events where received_at > now() - interval '1 hour'), 'events24h', (select count(*) from public.app_events where received_at > now() - interval '1 day'),
      'lastEvent', (select max(received_at) from public.app_events), 'lastHeartbeat', (select max(last_seen_at) from public.app_installs),
      'lagSeconds', (select round(extract(epoch from avg(received_at - occurred_at))) from public.app_events where received_at > now() - interval '1 day')),
    'atlas', jsonb_build_object('places', (select count(*) from public.atlas_places), 'loadedAt', (select loaded_at from public.atlas_meta where id = 1)),
    'audit24h', (select count(*) from public.audit_logs where created_at > now() - interval '1 day'));
end $$;

create or replace function public.admin_ping() returns timestamptz language plpgsql stable security definer set search_path = '' as $$
begin perform public._ag(); return now(); end $$;

-- ---------------------------------------------------------------- global search and team
create or replace function public.admin_search(p_q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag();
  if length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
      (select 'place' as kind, id, label as title, coalesce(town, '') as sub, '/places?q=' || label as href from public.atlas_places where position(q in lower(label)) > 0 order by rank desc limit 5)
      union all (select 'story', id, coalesce(title ->> 'en', id), region, '/shravan?q=' || coalesce(title ->> 'en', id) from public.brij_stories where position(q in lower(coalesce(title ->> 'en', ''))) > 0 or id = q limit 5)
      union all (select 'bhakti', id, coalesce(title ->> 'en', id), category, '/bhakti?q=' || coalesce(title ->> 'en', id) from public.bhakti_compositions where position(q in lower(coalesce(title ->> 'en', ''))) > 0 or id = q limit 5)
      union all (select 'seva', id::text, name, coalesce(city, state, ''), '/seva?q=' || name from public.seva_orgs where position(q in lower(name)) > 0 limit 5)
      union all (select 'flag', key, key, case when enabled then 'on' else 'off' end, '/flags' from public.feature_flags where position(q in key) > 0 limit 3)) x), '[]'::jsonb);
end $$;

create or replace function public.admin_team() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag(array['owner']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from (select a.user_id, u.email, a.role, a.created_at, u.last_sign_in_at from public.admin_users a join auth.users u on u.id = a.user_id) x), '[]'::jsonb);
end $$;

create or replace function public.admin_team_set(p_email text, p_role text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid; owners int;
begin
  perform public._ag(array['owner']);
  if p_role not in ('owner', 'content_manager', 'support', 'analyst', 'viewer') then raise exception 'unknown role' using errcode = '22023'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then raise exception 'no account with that email: create the user in Supabase Authentication first' using errcode = '22023'; end if;
  if uid = (select auth.uid()) and p_role <> 'owner' then
    select count(*) into owners from public.admin_users where role = 'owner';
    if owners <= 1 then raise exception 'you are the only owner' using errcode = '22023'; end if;
  end if;
  insert into public.admin_users (user_id, role) values (uid, p_role) on conflict (user_id) do update set role = excluded.role;
  perform public._audit('team.set', 'admin_user', uid::text, p_reason, jsonb_build_object('role', p_role));
  return jsonb_build_object('user_id', uid, 'role', p_role);
end $$;

create or replace function public.admin_team_remove(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare owners int; r text;
begin
  perform public._ag(array['owner']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  select role into r from public.admin_users where user_id = p_user;
  if r = 'owner' then select count(*) into owners from public.admin_users where role = 'owner'; if owners <= 1 then raise exception 'you cannot remove the only owner' using errcode = '22023'; end if; end if;
  delete from public.admin_users where user_id = p_user;
  perform public._audit('team.remove', 'admin_user', p_user::text, p_reason);
end $$;

-- the audit list gains filters; the old admin_audit(integer, integer) stays
create or replace function public.admin_audit_search(p_action text default null, p_q text default null, p_limit integer default 30, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 30), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); total int; items jsonb; q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag(array['owner', 'support']);
  select count(*)::int into total from public.audit_logs where (p_action is null or action = p_action) and (q = '' or position(q in lower(coalesce(entity_id, '') || ' ' || coalesce(reason, ''))) > 0);
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select id, left(md5(coalesce(actor_id::text, '')), 8) as actor, actor_role, action, entity_type, entity_id, reason, metadata, created_at from public.audit_logs
    where (p_action is null or action = p_action) and (q = '' or position(q in lower(coalesce(entity_id, '') || ' ' || coalesce(reason, ''))) > 0) order by created_at desc, id offset off limit lim) x;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end,
    'actions', coalesce((select jsonb_agg(distinct action) from public.audit_logs), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- grants
revoke all on function
  public.admin_me(), public.admin_purge_events(integer, text), public.admin_funnel(text, date, date), public.admin_funnel_list(), public.admin_command(date, date), public.admin_analytics(date, date),
  public.admin_retention(), public.admin_coverage(), public.admin_users_list(text, text, text, integer, integer), public.admin_user_detail(uuid), public.admin_set_account_status(uuid, text, text),
  public.admin_users_export(text, text, text), public.admin_places(text, text, text, integer, integer), public.admin_places_quality(),
  public.admin_content_items(text, text, text, text, integer, integer), public.admin_content_stats(), public.admin_set_content_status(text, text, text, text), public.admin_revisions(text, text),
  public.admin_sankalp_stats(date, date), public.admin_bhajan_stats(date, date), public.admin_seva_overview(), public.admin_moderation_queue(), public.admin_audience(text, text), public.admin_push_stats(),
  public.admin_notification_draft(text, text, text, text, text), public.admin_notification_cancel(uuid), public.admin_health(), public.admin_ping(), public.admin_search(text),
  public.admin_team(), public.admin_team_set(text, text, text), public.admin_team_remove(uuid, text), public.admin_audit_search(text, text, integer, integer), public._period(date, date) from public;
grant execute on function
  public.admin_me(), public.admin_purge_events(integer, text), public.admin_funnel(text, date, date), public.admin_funnel_list(), public.admin_command(date, date), public.admin_analytics(date, date),
  public.admin_retention(), public.admin_coverage(), public.admin_users_list(text, text, text, integer, integer), public.admin_user_detail(uuid), public.admin_set_account_status(uuid, text, text),
  public.admin_users_export(text, text, text), public.admin_places(text, text, text, integer, integer), public.admin_places_quality(),
  public.admin_content_items(text, text, text, text, integer, integer), public.admin_content_stats(), public.admin_set_content_status(text, text, text, text), public.admin_revisions(text, text),
  public.admin_sankalp_stats(date, date), public.admin_bhajan_stats(date, date), public.admin_seva_overview(), public.admin_moderation_queue(), public.admin_audience(text, text), public.admin_push_stats(),
  public.admin_notification_draft(text, text, text, text, text), public.admin_notification_cancel(uuid), public.admin_health(), public.admin_ping(), public.admin_search(text),
  public.admin_team(), public.admin_team_set(text, text, text), public.admin_team_remove(uuid, text), public.admin_audit_search(text, text, integer, integer), public._period(date, date) to authenticated;
