-- Mera Bhajan review fixes (2026-12-09), on top of 20261208200000. NOT applied to any database yet.
-- Adds: a consent purpose for sending recordings to AI processing, a private storage bucket with owner-folder
-- policies, a job-creation function that checks ownership + consent + idempotency + daily quota, a state
-- transition guard, and a worker claim function (FOR UPDATE SKIP LOCKED) so two workers never take one job.

-- 1. Consent purpose for uploading recordings for generation.
alter table public.consent_events drop constraint consent_events_purpose_check;
alter table public.consent_events add constraint consent_events_purpose_check
  check (purpose in ('analytics', 'marketing', 'cloud_backup', 'hometown_sharing', 'bhajan_ai'));

-- 2. Private bucket. Objects live under <user_id>/<bhajan_id>/...; nobody reads another user's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bhajans', 'bhajans', false, 41943040,
        array['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/x-m4a'])
on conflict (id) do nothing;

create policy bhajans_obj_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'bhajans' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy bhajans_obj_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'bhajans' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.has_consent('bhajan_ai'));
create policy bhajans_obj_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'bhajans' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Playback and download use short-lived signed URLs made with createSignedUrl (expiry <= 1 hour).

-- 3. Allowed job state changes. Terminal states never change; cancel is requested before it is done.
create function public.bhajan_jobs_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.bhajan_id <> old.bhajan_id or new.mode <> old.mode
     or new.idempotency_key <> old.idempotency_key then
    raise exception 'job identity is immutable' using errcode = '42501';
  end if;
  if old.status in ('COMPLETED', 'FAILED', 'CANCELLED') and new.status <> old.status then
    raise exception 'job is already finished' using errcode = '42501';
  end if;
  if new.status = 'CANCELLED' and old.status not in ('CANCEL_REQUESTED', 'QUEUED') then
    raise exception 'cancel must be requested first' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger bhajan_jobs_guard_trg before update on public.bhajan_jobs
  for each row execute function public.bhajan_jobs_guard();

-- Tunable limits (no client access: row-level security on, no policy; read by the SECURITY DEFINER function).
create table public.bhajan_config (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  int_value integer not null check (int_value >= 0),
  note text,
  updated_at timestamptz not null default now()
);
alter table public.bhajan_config enable row level security;
revoke all on public.bhajan_config from anon, authenticated, service_role;  -- default privileges are too generous
insert into public.bhajan_config (key, int_value, note) values
  ('daily_generations', 5, 'generations per person per day (each mode counts)');

-- 4. The only way a client creates a job. Idempotent: the same key returns the same job, never a second charge.
create function public.create_bhajan_job(p_bhajan uuid, p_mode text, p_params jsonb, p_key text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  existing uuid;
  used int;
  jid uuid := gen_random_uuid();
  daily_limit int := 5;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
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
revoke all on function public.create_bhajan_job(uuid, text, jsonb, text) from public, anon;
grant execute on function public.create_bhajan_job(uuid, text, jsonb, text) to authenticated;

-- 5. Worker claim (service role only). SKIP LOCKED means concurrent workers get different jobs.
-- A job stuck in a working state for more than 30 minutes is returned to the queue (worker crash recovery).
create function public.claim_bhajan_job() returns setof public.bhajan_jobs
language plpgsql security definer set search_path = '' as $$
begin
  update public.bhajan_jobs set status = 'QUEUED', started_at = null, retry_count = retry_count + 1
    where status in ('PROCESSING_VOCALS', 'GENERATING_ACCOMPANIMENT', 'GENERATING_AI_VOCALS', 'MIXING', 'MASTERING', 'VALIDATING')
      and started_at < now() - interval '30 minutes' and retry_count < 3;
  update public.bhajan_jobs set status = 'FAILED', error_category = 'timeout', completed_at = now()
    where status in ('PROCESSING_VOCALS', 'GENERATING_ACCOMPANIMENT', 'GENERATING_AI_VOCALS', 'MIXING', 'MASTERING', 'VALIDATING')
      and started_at < now() - interval '30 minutes' and retry_count >= 3;
  return query
    update public.bhajan_jobs j set status = 'PROCESSING_VOCALS', started_at = now()
    where j.id = (select id from public.bhajan_jobs where status = 'QUEUED' order by created_at
                  for update skip locked limit 1)
    returning j.*;
end $$;
revoke all on function public.claim_bhajan_job() from public, anon, authenticated;
grant execute on function public.claim_bhajan_job() to service_role;
