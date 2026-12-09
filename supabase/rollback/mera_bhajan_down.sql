-- Removes everything the 4 Mera Bhajan migrations added and restores the one object they changed.
-- OWNER approval required. Empty the 'bhajans' bucket from the dashboard first: storage.protect_delete blocks
-- direct SQL deletes of stored files. Runs in one transaction; any error undoes all of it.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- bhajan_ai consent rows would violate the restored constraint
delete from public.consent_events where purpose = 'bhajan_ai';
alter table public.consent_events drop constraint consent_events_purpose_check;
alter table public.consent_events add constraint consent_events_purpose_check
  check (purpose in ('analytics', 'marketing', 'cloud_backup', 'hometown_sharing'));

alter publication supabase_realtime drop table public.bhajan_jobs, public.bhajan_outputs;
drop policy if exists bhajans_obj_owner_read on storage.objects;
drop policy if exists bhajans_obj_owner_insert on storage.objects;
drop policy if exists bhajans_obj_owner_delete on storage.objects;
delete from storage.buckets where id = 'bhajans';   -- fails (by design) while the bucket still holds files

drop function if exists public.create_bhajan_job(uuid, text, jsonb, text);
drop function if exists public.save_bhajan_lyrics(uuid, text, text);
drop function if exists public.bhajan_cancel_job(uuid);
drop function if exists public.bhajan_worker_claim(uuid);
drop function if exists public.bhajan_worker_stage(uuid, int, text);
drop function if exists public.bhajan_worker_complete(uuid, int, jsonb, int);
drop function if exists public.bhajan_worker_fail(uuid, int, text, boolean, jsonb, int);
drop function if exists public.bhajan_worker_sweep();
drop function if exists public.bhajan_allowed();

drop table if exists public.bhajan_outputs, public.bhajan_jobs, public.bhajan_lyrics, public.bhajan_recordings,
  public.bhajan_quota_usage, public.bhajans, public.bhajan_config, public.bhajan_allowlist cascade;
drop function if exists public.bhajan_jobs_guard();
delete from public.feature_flags where key in ('bhajan.mode_a', 'bhajan.mode_b', 'bhajan.public');

delete from supabase_migrations.schema_migrations
  where version in ('20261208200000', '20261209100000', '20261209200000', '20261210100000');
commit;
