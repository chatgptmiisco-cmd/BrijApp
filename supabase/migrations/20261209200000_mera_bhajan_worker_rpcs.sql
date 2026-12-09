-- Mera Bhajan: Supabase <-> Modal worker contract (2026-12-09). NOT applied to any database yet.
-- Supabase owns state. Modal (service role, via these functions only) claims a job by id, reports stages,
-- and completes or fails it. Every transition is one atomic statement, so a retried or duplicated
-- dispatch can never process a job twice.

alter table public.bhajan_jobs add column if not exists modal_call_id text;
alter table public.bhajan_jobs add column if not exists dispatched_at timestamptz;
alter table public.bhajan_jobs add column if not exists stage_changed_at timestamptz not null default now();

-- One claim path only: by id (the id comes from the dispatch). The earlier polling claim is removed.
drop function if exists public.claim_bhajan_job();

-- Per-mode kill switches (clients may read them; only the service role changes them).
insert into public.feature_flags (key, enabled, note) values
  ('bhajan.mode_a', false, 'Mera Bhajan: own voice with instruments'),
  ('bhajan.mode_b', false, 'Mera Bhajan: AI singing')
on conflict (key) do nothing;

-- Working states and the transitions the guard trigger allows are defined in 20261209100000.
-- Allow a failed attempt to go back to the queue (retry), which the guard did not yet permit.
create or replace function public.bhajan_jobs_guard() returns trigger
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
  if new.status <> old.status then new.stage_changed_at := now(); end if;
  return new;
end $$;

-- Leases and fencing. Every claim starts a numbered ATTEMPT with a lease. The worker renews the lease with a
-- heartbeat while it works; every later call must present its attempt number, so a worker that was replaced
-- (its lease lapsed and the job was re-queued) can no longer change the job or publish a result.
alter table public.bhajan_jobs add column if not exists attempt integer not null default 0;
-- One entry per attempt (successful, failed or retried): resource use and cost, so failures and retries are accounted for.
alter table public.bhajan_jobs add column if not exists usage jsonb not null default '[]'::jsonb;
alter table public.bhajan_jobs add column if not exists lease_expires_at timestamptz;
create unique index if not exists bhajan_outputs_one_per_job on public.bhajan_outputs (job_id);

-- Atomically take a QUEUED job for a new attempt (5 minute lease). Returns the row (with `attempt`), or nothing
-- if it was already taken, cancelled or finished.
create function public.bhajan_worker_claim(p_job uuid) returns setof public.bhajan_jobs
language sql security definer set search_path = '' as $$
  update public.bhajan_jobs set status = 'PROCESSING_VOCALS', started_at = now(),
         attempt = attempt + 1, lease_expires_at = now() + interval '5 minutes'
   where id = p_job and status = 'QUEUED' returning *;
$$;

-- Stage change and heartbeat in one: renews the lease and returns the job status, 'STALE' if this attempt has
-- been replaced. A cancel request is never overridden: the worker reads CANCEL_REQUESTED and stops.
create function public.bhajan_worker_stage(p_job uuid, p_attempt int, p_status text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare cur text; att int;
begin
  if p_status is not null and p_status not in ('PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING') then
    raise exception 'bad stage' using errcode = '22023';
  end if;
  select status, attempt into cur, att from public.bhajan_jobs where id = p_job for update;
  if not found or att <> p_attempt then return 'STALE'; end if;
  if cur in ('PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING') then
    update public.bhajan_jobs set status = coalesce(p_status, status), lease_expires_at = now() + interval '5 minutes'
     where id = p_job returning status into cur;
  end if;
  return cur;
end $$;

-- Publish the result. Fenced by attempt and idempotent. If cancellation arrived during inference the job ends
-- CANCELLED and NO output row is created (the worker then deletes the uploaded file).
create function public.bhajan_worker_complete(p_job uuid, p_attempt int, p_output jsonb, p_cost_paise int) returns text
language plpgsql security definer set search_path = '' as $$
declare j public.bhajan_jobs;
begin
  select * into j from public.bhajan_jobs where id = p_job for update;
  if not found or j.attempt <> p_attempt then return 'STALE'; end if;
  if j.status in ('COMPLETED','FAILED','CANCELLED') then return j.status; end if;
  if j.status = 'CANCEL_REQUESTED' then
    update public.bhajan_jobs set status = 'CANCELLED', completed_at = now(), lease_expires_at = null,
           actual_cost_paise = coalesce(actual_cost_paise, 0) + greatest(p_cost_paise, 0),
           usage = usage || jsonb_build_array(coalesce(p_output->'usage', '{}'::jsonb) || '{"outcome":"cancelled_after_inference"}'::jsonb)
     where id = p_job;
    return 'CANCELLED';
  end if;
  insert into public.bhajan_outputs (id, bhajan_id, job_id, user_id, mode, storage_path, duration_ms, format,
      is_ai_generated, lyrics_version, model_version, vocal_stem_path, accompaniment_stem_path, quality)
    values (gen_random_uuid(), j.bhajan_id, j.id, j.user_id, j.mode, p_output->>'storage_path',
      (p_output->>'duration_ms')::int, p_output->>'format', (p_output->>'is_ai_generated')::boolean,
      nullif(p_output->>'lyrics_version','')::int, p_output->>'model_version',
      p_output->>'vocal_stem_path', p_output->>'accompaniment_stem_path', coalesce(p_output->'quality','{}'::jsonb))
    on conflict (job_id) do nothing;
  update public.bhajan_jobs set status = 'COMPLETED', completed_at = now(), lease_expires_at = null,
         actual_cost_paise = coalesce(actual_cost_paise, 0) + greatest(p_cost_paise, 0),
         usage = usage || jsonb_build_array(coalesce(p_output->'usage', '{}'::jsonb) || '{"outcome":"completed"}'::jsonb)
   where id = p_job;
  return 'COMPLETED';
end $$;

-- Record a failed attempt. Fenced by attempt. Retryable and under 2 retries -> back to the queue; a cancel
-- request ends CANCELLED; otherwise FAILED. Returns the new status ('STALE' if this attempt was replaced).
create function public.bhajan_worker_fail(p_job uuid, p_attempt int, p_category text, p_retryable boolean, p_usage jsonb default null, p_cost_paise int default 0) returns text
language plpgsql security definer set search_path = '' as $$
declare j public.bhajan_jobs; nxt text;
begin
  select * into j from public.bhajan_jobs where id = p_job for update;
  if not found or j.attempt <> p_attempt then return 'STALE'; end if;
  if j.status in ('COMPLETED','FAILED','CANCELLED') then return j.status; end if;
  if j.status = 'CANCEL_REQUESTED' then nxt := 'CANCELLED';
  elsif p_retryable and j.retry_count < 2 then nxt := 'QUEUED';
  else nxt := 'FAILED'; end if;
  update public.bhajan_jobs set status = nxt, error_category = left(p_category, 60),
         retry_count = case when nxt = 'QUEUED' then retry_count + 1 else retry_count end,
         started_at = case when nxt = 'QUEUED' then null else started_at end,
         dispatched_at = case when nxt = 'QUEUED' then null else dispatched_at end,
         lease_expires_at = null,
         actual_cost_paise = coalesce(actual_cost_paise, 0) + greatest(p_cost_paise, 0),
         usage = usage || jsonb_build_array(coalesce(p_usage, '{}'::jsonb) || jsonb_build_object('outcome', 'failed:' || left(p_category, 40))),
         completed_at = case when nxt in ('FAILED','CANCELLED') then now() else null end
   where id = p_job;
  return nxt;
end $$;

-- Recovery sweep (every 5 minutes, bhajan-sweep Edge Function). A job is stalled only when its LEASE lapsed (the
-- worker stopped heartbeating), not merely because it is slow. Stalled jobs are re-queued (up to 2 retries) or
-- failed; a stalled job that was asked to cancel is cancelled; QUEUED jobs never dispatched (1 minute) or
-- dispatched but never claimed (15 minutes) are returned for re-dispatch.
create function public.bhajan_worker_sweep() returns table (job_id uuid, job_mode text)
language plpgsql security definer set search_path = '' as $$
declare requeued uuid[];
begin
  update public.bhajan_jobs set status = 'CANCELLED', completed_at = now(), lease_expires_at = null
   where status = 'CANCEL_REQUESTED' and lease_expires_at < now();
  with u as (
    update public.bhajan_jobs set status = 'QUEUED', retry_count = retry_count + 1, started_at = null,
           dispatched_at = null, lease_expires_at = null, error_category = 'stalled'
     where status in ('PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING')
       and lease_expires_at < now() and retry_count < 2
     returning id)
  select coalesce(array_agg(id), '{}') into requeued from u;
  update public.bhajan_jobs set status = 'FAILED', error_category = 'timeout', completed_at = now(), lease_expires_at = null
   where status in ('PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING')
     and lease_expires_at < now() and retry_count >= 2;
  return query select j.id, j.mode from public.bhajan_jobs j
   where j.status = 'QUEUED' and (j.id = any(requeued) or (j.dispatched_at is null and j.created_at < now() - interval '1 minute')
      or j.dispatched_at < now() - interval '15 minutes');
end $$;

-- A person cancels their own job: queued jobs stop at once, running ones are asked to stop.
create function public.bhajan_cancel_job(p_job uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare cur text;
begin
  update public.bhajan_jobs set status = case when status = 'QUEUED' then 'CANCELLED' else 'CANCEL_REQUESTED' end,
         completed_at = case when status = 'QUEUED' then now() else null end
   where id = p_job and user_id = (select auth.uid())
     and status in ('QUEUED','PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING')
   returning status into cur;
  return cur;
end $$;
revoke all on function public.bhajan_cancel_job(uuid) from public, anon;
grant execute on function public.bhajan_cancel_job(uuid) to authenticated;

revoke all on function public.bhajan_worker_claim(uuid), public.bhajan_worker_stage(uuid, int, text),
  public.bhajan_worker_complete(uuid, int, jsonb, int), public.bhajan_worker_fail(uuid, int, text, boolean, jsonb, int),
  public.bhajan_worker_sweep() from public, anon, authenticated;
grant execute on function public.bhajan_worker_claim(uuid), public.bhajan_worker_stage(uuid, int, text),
  public.bhajan_worker_complete(uuid, int, jsonb, int), public.bhajan_worker_fail(uuid, int, text, boolean, jsonb, int),
  public.bhajan_worker_sweep() to service_role;

-- Realtime: the app subscribes to its own jobs and outputs (row-level security applies to subscriptions).
alter publication supabase_realtime add table public.bhajan_jobs;
alter publication supabase_realtime add table public.bhajan_outputs;

-- Explicit privileges for the service role (found by executing the migrations: this project's default
-- privileges give the API roles no select/insert/update on new tables). The Edge Function registers bhajans and
-- recordings and records the dispatch; the worker reads recordings and confirmed lyrics. Nothing else.
grant select on public.feature_flags to service_role;
grant select, insert, update on public.bhajans to service_role;
grant select, insert on public.bhajan_recordings to service_role;
grant select on public.bhajan_lyrics, public.bhajan_quota_usage, public.bhajan_outputs to service_role;
grant select on public.bhajan_jobs to service_role;
grant update (modal_call_id, dispatched_at) on public.bhajan_jobs to service_role;

-- Confirmed lyrics are saved through this function only (ownership checked, versioned, never edited in place).
create function public.save_bhajan_lyrics(p_bhajan uuid, p_body text, p_language text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); v int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not exists (select 1 from public.bhajans b where b.id = p_bhajan and b.user_id = uid and b.deleted_at is null) then
    raise exception 'not your bhajan' using errcode = '42501';
  end if;
  if length(coalesce(trim(p_body), '')) = 0 or length(p_body) > 20000 then
    raise exception 'lyrics must be 1 to 20000 characters' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v from public.bhajan_lyrics where bhajan_id = p_bhajan;
  insert into public.bhajan_lyrics (id, bhajan_id, user_id, version, kind, language, body)
    values (gen_random_uuid(), p_bhajan, uid, v, 'user', left(p_language, 12), p_body);
  return v;
end $$;
revoke all on function public.save_bhajan_lyrics(uuid, text, text) from public, anon;
grant execute on function public.save_bhajan_lyrics(uuid, text, text) to authenticated;
