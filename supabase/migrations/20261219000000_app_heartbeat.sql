-- App heartbeat (2026-12-19). ADDITIVE ONLY: one new table, two functions, two views, and one column grant for the push sender.
-- Phones that have turned ON "Anonymous usage statistics" in the app send a small heartbeat: a random install id, the platform,
-- app version, whether the app is open or in the background, and (when push is on) the push token, which lets the push sender
-- notice an uninstall. It never stores a user id, name, phone number, location or anything the person wrote: the functions below
-- do not read auth.uid(). Turning the choice off deletes the row. Clients cannot read the table; only the owner (dashboard / service
-- role) can read the status views.

create table public.app_installs (
  install_id uuid primary key,
  platform text not null check (platform in ('android', 'ios')),
  app_env text not null check (app_env in ('dev', 'staging', 'production')),
  app_version text not null check (char_length(app_version) between 1 and 32),
  os_version text check (os_version is null or char_length(os_version) <= 32),
  state text not null check (state in ('active', 'background')),
  push_token text check (push_token is null or push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_active_at timestamptz,            -- the last time the app reported being open
  beats bigint not null default 1,
  uninstalled_at timestamptz             -- set by the push sender when the push service says the token is dead; cleared by the next heartbeat
);
create index app_installs_last_seen_idx on public.app_installs (last_seen_at);
create index app_installs_push_token_idx on public.app_installs (push_token) where push_token is not null;

revoke all on public.app_installs from anon, authenticated, service_role;  -- default privileges are too generous
alter table public.app_installs enable row level security;                  -- no policy: no client can read or write it directly
grant select on public.app_installs to service_role;
grant update (uninstalled_at) on public.app_installs to service_role;       -- send-push marks an install gone when its push token is dead

-- The heartbeat. Callable before sign-in on purpose (the install id is random and carries no identity).
create function public.app_heartbeat(
  p_install_id uuid, p_platform text, p_app_env text, p_app_version text, p_os_version text, p_state text, p_push_token text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_installs as a (install_id, platform, app_env, app_version, os_version, state, push_token, last_active_at)
  values (p_install_id, p_platform, p_app_env, p_app_version, p_os_version, p_state, p_push_token,
          case when p_state = 'active' then now() end)
  on conflict (install_id) do update
    set platform = excluded.platform,
        app_env = excluded.app_env,
        app_version = excluded.app_version,
        os_version = excluded.os_version,
        state = excluded.state,
        push_token = coalesce(excluded.push_token, a.push_token),
        last_seen_at = now(),
        last_active_at = case when excluded.state = 'active' then now() else a.last_active_at end,
        beats = a.beats + 1,
        uninstalled_at = null;
end;
$$;
revoke all on function public.app_heartbeat(uuid, text, text, text, text, text, text) from public;
grant execute on function public.app_heartbeat(uuid, text, text, text, text, text, text) to anon, authenticated;

-- Turning "Anonymous usage statistics" off: the phone asks the server to forget it. Only someone holding the random id can do it.
create function public.forget_app_install(p_install_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.app_installs where install_id = p_install_id;
$$;
revoke all on function public.forget_app_install(uuid) from public;
grant execute on function public.forget_app_install(uuid) to anon, authenticated;

-- One row per install with a plain status. live = reported open in the last 7 minutes (the app pings every 5 while open).
create view public.app_install_status as
select
  install_id, platform, app_env, app_version, os_version, state, first_seen_at, last_seen_at, last_active_at, beats,
  case
    when uninstalled_at is not null then 'uninstalled'
    when state = 'active' and last_seen_at > now() - interval '7 minutes' then 'live'
    when last_seen_at > now() - interval '1 day' then 'used_today'
    when last_seen_at > now() - interval '7 days' then 'used_this_week'
    when last_seen_at > now() - interval '30 days' then 'idle'
    else 'silent_30_days'
  end as status,
  uninstalled_at
from public.app_installs;

-- The numbers you will usually want, per environment and platform.
create view public.app_install_summary as
select
  app_env, platform,
  count(*) filter (where uninstalled_at is null) as installs_not_known_gone,
  count(*) filter (where uninstalled_at is null and state = 'active' and last_seen_at > now() - interval '7 minutes') as live_now,
  count(*) filter (where uninstalled_at is null and last_seen_at > now() - interval '1 day') as used_last_24h,
  count(*) filter (where uninstalled_at is null and last_seen_at > now() - interval '7 days') as used_last_7d,
  count(*) filter (where uninstalled_at is null and last_seen_at > now() - interval '30 days') as used_last_30d,
  count(*) filter (where uninstalled_at is null and last_seen_at <= now() - interval '30 days') as silent_30_days_or_more,
  count(*) filter (where uninstalled_at is not null) as known_uninstalled,
  count(*) as total_ever_seen
from public.app_installs
group by app_env, platform;

revoke all on public.app_install_status, public.app_install_summary from public, anon, authenticated;
grant select on public.app_install_status, public.app_install_summary to service_role;
