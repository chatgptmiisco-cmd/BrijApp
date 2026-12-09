-- Mera Bhajan: server-side access control while the studio is being validated (2026-12-10).
-- Until the flag 'bhajan.public' is switched on by the owner, only people listed in bhajan_allowlist can upload
-- recordings or create jobs. The check lives in the database (SECURITY DEFINER), not in the app, so a modified
-- client gains nothing. The allowlist is empty on deployment: nobody is allowed until the owner adds a user.
-- Additive only: one new table, one new function, one flag row, and two replaced objects (create_bhajan_job and
-- one storage policy, both created by the earlier Mera Bhajan migrations and used by nothing else).

create table public.bhajan_allowlist (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  added_at timestamptz not null default now()
);
revoke all on public.bhajan_allowlist from anon, authenticated, service_role;  -- default privileges are too generous
alter table public.bhajan_allowlist enable row level security;  -- no policy and no grant: not readable by any client

insert into public.feature_flags (key, enabled, note) values
  ('bhajan.public', false, 'Mera Bhajan: open to everyone with consent (off = allowlist only)')
on conflict (key) do nothing;

-- Takes no argument on purpose: a person can only ask about themselves.
create function public.bhajan_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    exists (select 1 from public.bhajan_allowlist a where a.user_id = (select auth.uid()))
    or coalesce((select f.enabled from public.feature_flags f where f.key = 'bhajan.public'), false));
$$;
revoke all on function public.bhajan_allowed() from public, anon;
grant execute on function public.bhajan_allowed() to authenticated;

drop policy bhajans_obj_owner_insert on storage.objects;
create policy bhajans_obj_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'bhajans' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.has_consent('bhajan_ai') and public.bhajan_allowed());

create or replace function public.create_bhajan_job(p_bhajan uuid, p_mode text, p_params jsonb, p_key text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  existing uuid;
  used int;
  jid uuid := gen_random_uuid();
  daily_limit int := 5;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not public.bhajan_allowed() then raise exception 'not enabled for this account' using errcode = '42501'; end if;
  select int_value into daily_limit from public.bhajan_config where key = 'daily_generations';
  daily_limit := coalesce(daily_limit, 5);
  if p_mode not in ('own_voice', 'ai_voice') then raise exception 'bad mode' using errcode = '22023'; end if;
  if not exists (select 1 from public.bhajans b where b.id = p_bhajan and b.user_id = uid and b.deleted_at is null) then
    raise exception 'not your bhajan' using errcode = '42501';
  end if;
  if not public.has_consent('bhajan_ai') then raise exception 'consent required' using errcode = '42501'; end if;
  select id into existing from public.bhajan_jobs where user_id = uid and idempotency_key = p_key;
  if existing is not null then return existing; end if;
  insert into public.bhajan_quota_usage (user_id, day, generations) values (uid, current_date, 0)
    on conflict do nothing;
  update public.bhajan_quota_usage set generations = generations + 1
    where user_id = uid and day = current_date and generations < daily_limit returning generations into used;
  if used is null then raise exception 'daily limit reached' using errcode = '53400'; end if;
  insert into public.bhajan_jobs (id, bhajan_id, user_id, mode, status, parameters, idempotency_key)
    values (jid, p_bhajan, uid, p_mode, 'QUEUED', coalesce(p_params, '{}'::jsonb), p_key);
  return jid;
end $$;
