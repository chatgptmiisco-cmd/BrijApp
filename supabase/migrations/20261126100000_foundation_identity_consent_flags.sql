-- Phase 04 / migration 1: identity, privacy, consent, feature flags, audit.
-- Conventions (Architecture V1 section 13): UUID keys, timestamptz (UTC), RLS on every exposed table,
-- default deny, explicit minimal policies. Never trust user-editable auth metadata.

create extension if not exists pgcrypto;

-- Shared trigger: maintain updated_at.
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Shared trigger: block UPDATE/DELETE on append-only tables.
create function public.forbid_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

-- ---------------------------------------------------------------------------------------------
-- cities (canonical, public when active); needed by profiles.city_id and later Parivar
-- ---------------------------------------------------------------------------------------------
create table public.cities (
  id         uuid primary key default gen_random_uuid(),
  name_hi    text not null check (length(name_hi) between 1 and 120),
  name_en    text not null check (length(name_en) between 1 and 120),
  state      text not null check (length(state) between 1 and 120),
  country    text not null default 'IN' check (length(country) = 2),
  active     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name_en, state, country)
);
create trigger cities_updated before update on public.cities
  for each row execute function public.set_updated_at();
alter table public.cities enable row level security;
create policy cities_public_read on public.cities
  for select to anon, authenticated using (active);

-- ---------------------------------------------------------------------------------------------
-- profiles (1:1 with auth.users). The phone number stays in auth; it is not duplicated here.
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  display_name   text check (display_name is null or length(display_name) between 1 and 80),
  locale         text not null default 'hi' check (locale in ('hi', 'en', 'hinglish')),
  city_id        uuid references public.cities (id) on delete set null,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'closing')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
alter table public.profiles enable row level security;
create policy profiles_owner_read on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_owner_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Owner may change only display_name, locale and city_id; account_status is server-only.
revoke update on public.profiles from authenticated;
grant update (display_name, locale, city_id) on public.profiles to authenticated;

create table public.privacy_preferences (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  community_visibility text not null default 'private' check (community_visibility in ('private', 'members')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger privacy_prefs_updated before update on public.privacy_preferences
  for each row execute function public.set_updated_at();
alter table public.privacy_preferences enable row level security;
create policy privacy_prefs_owner_read on public.privacy_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy privacy_prefs_owner_update on public.privacy_preferences
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Create the profile and default (most private) preferences when an auth user appears.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.privacy_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- consent_events: append-only ledger mirroring local_consent_events. Owner may insert and read only.
-- The client event id is the primary key, so replaying a sync is idempotent.
-- ---------------------------------------------------------------------------------------------
create table public.consent_events (
  id             uuid primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  purpose        text not null check (purpose in ('analytics', 'marketing', 'cloud_backup', 'hometown_sharing')),
  action         text not null check (action in ('grant', 'withdraw')),
  notice_version text not null check (length(notice_version) > 0),
  source         text not null check (length(source) > 0),
  occurred_at    timestamptz not null,
  created_at     timestamptz not null default now()
);
create index consent_events_user_purpose_time
  on public.consent_events (user_id, purpose, occurred_at desc);
alter table public.consent_events enable row level security;
create policy consent_owner_read on public.consent_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy consent_owner_insert on public.consent_events
  for insert to authenticated with check (user_id = (select auth.uid()));
-- No update/delete policy means denied; the trigger is a second layer.
create trigger consent_events_append_only before update or delete on public.consent_events
  for each row execute function public.forbid_mutation();

-- Latest decision wins (ties broken by id for determinism). No record means not granted (fail closed).
create function public.has_consent(p_purpose text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select coalesce(
    (select e.action = 'grant'
       from public.consent_events e
      where e.user_id = (select auth.uid()) and e.purpose = p_purpose
      order by e.occurred_at desc, e.id desc
      limit 1),
    false);
$$;
grant execute on function public.has_consent(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- feature_flags: server-controlled kill switches. Readable by clients; written by service role only.
-- ---------------------------------------------------------------------------------------------
create table public.feature_flags (
  key        text primary key check (key ~ '^[a-z][a-z0-9_.]{1,62}$'),
  enabled    boolean not null default false,
  note       text,
  updated_at timestamptz not null default now()
);
create trigger feature_flags_updated before update on public.feature_flags
  for each row execute function public.set_updated_at();
alter table public.feature_flags enable row level security;
create policy flags_public_read on public.feature_flags
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------------------------
-- audit_logs: append-only; no client access at all (service role / security-definer functions only).
-- ---------------------------------------------------------------------------------------------
create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid,
  actor_role  text,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  reason      text,
  request_id  text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
alter table public.audit_logs enable row level security;  -- no policies: denied to all clients
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.forbid_mutation();
