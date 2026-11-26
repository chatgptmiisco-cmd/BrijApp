-- Phase 04 / migration 3: owner-private Yatra backup, idempotent batch sync, Sankalp ledger.
-- A cloud copy exists ONLY when the user has granted cloud_backup consent (checked in RLS).

create table public.yatra_sessions (
  id                 uuid primary key,  -- client-generated; owner binding is immutable
  user_id            uuid not null references auth.users (id) on delete cascade,
  route_version_id   uuid references public.route_versions (id),
  name               text not null check (length(name) between 1 and 120),
  source             text not null check (source in ('gps', 'manual')),
  started_at         timestamptz not null,
  ended_at           timestamptz,
  distance_m         double precision not null default 0 check (distance_m >= 0),
  active_ms          bigint not null default 0 check (active_ms >= 0),
  manual_distance_m  double precision check (manual_distance_m is null or manual_distance_m >= 0),
  accepted_count     integer not null default 0 check (accepted_count >= 0),
  degraded_count     integer not null default 0 check (degraded_count >= 0),
  rejected_count     integer not null default 0 check (rejected_count >= 0),
  uncertain          boolean not null default false,
  completion         text check (completion is null or completion in ('completed', 'partial', 'abandoned')),
  algorithm_version  integer not null default 1,
  timezone           text not null,
  note               text,
  finalized_at       timestamptz,
  version            integer not null default 1,
  deleted_at         timestamptz,  -- tombstone: stops a stale device from resurrecting the record
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check ((source = 'gps' and manual_distance_m is null)
      or (source = 'manual' and manual_distance_m is not null and accepted_count = 0 and distance_m = 0))
);
create index yatra_sessions_user_started on public.yatra_sessions (user_id, started_at desc);
create unique index yatra_sessions_id_user on public.yatra_sessions (id, user_id);
create trigger yatra_sessions_updated before update on public.yatra_sessions
  for each row execute function public.set_updated_at();

-- Owner binding is immutable; finalized measurements are immutable.
create function public.yatra_sessions_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.id <> old.id or new.source <> old.source then
    raise exception 'session owner, id and source are immutable' using errcode = '42501';
  end if;
  if old.finalized_at is not null and (
       new.distance_m <> old.distance_m or new.active_ms <> old.active_ms
    or new.started_at <> old.started_at or new.accepted_count <> old.accepted_count) then
    raise exception 'finalized journey measurements are immutable' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger yatra_sessions_guard_trg before update on public.yatra_sessions
  for each row execute function public.yatra_sessions_guard();

alter table public.yatra_sessions enable row level security;
create policy yatra_sessions_owner_read on public.yatra_sessions
  for select to authenticated using (user_id = (select auth.uid()));
create policy yatra_sessions_owner_insert on public.yatra_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('cloud_backup'));
create policy yatra_sessions_owner_update on public.yatra_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
-- Deletion is a tombstone via update (deleted_at); hard purge is a server job.

create table public.yatra_segments (
  session_id   uuid not null,
  user_id      uuid not null,
  segment_no   integer not null check (segment_no >= 1),
  break_reason text not null check (break_reason in ('START', 'PAUSE', 'INTERRUPTION', 'GAP', 'JUMP')),
  started_at   timestamptz not null,
  primary key (session_id, segment_no),
  foreign key (session_id, user_id) references public.yatra_sessions (id, user_id) on delete cascade
);

create table public.yatra_points (
  id          uuid primary key,
  session_id  uuid not null,
  user_id     uuid not null,
  segment_no  integer not null,
  seq         integer not null check (seq >= 1),
  latitude    double precision not null check (latitude between -90 and 90),
  longitude   double precision not null check (longitude between -180 and 180),
  captured_at timestamptz not null,
  accuracy_m  double precision not null check (accuracy_m >= 0),
  quality     text not null check (quality in ('good', 'degraded')),
  unique (session_id, seq),
  foreign key (session_id, user_id) references public.yatra_sessions (id, user_id) on delete cascade,
  foreign key (session_id, segment_no) references public.yatra_segments (session_id, segment_no) on delete cascade
);

-- Points and segments are immutable once written and cannot be added after finalization.
create function public.yatra_child_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    raise exception '% rows are immutable', tg_table_name using errcode = '42501';
  end if;
  if exists (select 1 from public.yatra_sessions s where s.id = new.session_id and s.finalized_at is not null) then
    raise exception 'journey already finalized' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger yatra_segments_guard before insert or update on public.yatra_segments
  for each row execute function public.yatra_child_guard();
create trigger yatra_points_guard before insert or update on public.yatra_points
  for each row execute function public.yatra_child_guard();

alter table public.yatra_segments enable row level security;
alter table public.yatra_points enable row level security;
create policy yatra_segments_owner_read on public.yatra_segments
  for select to authenticated using (user_id = (select auth.uid()));
create policy yatra_segments_owner_insert on public.yatra_segments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('cloud_backup'));
create policy yatra_points_owner_read on public.yatra_points
  for select to authenticated using (user_id = (select auth.uid()));
create policy yatra_points_owner_insert on public.yatra_points
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('cloud_backup'));

-- Idempotency ledger for batch uploads (Architecture section 14.3).
create table public.sync_batches (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  session_id      uuid not null,
  client_batch_id uuid not null,
  checksum        text not null check (length(checksum) between 8 and 128),
  point_count     integer not null check (point_count >= 0),
  accepted_count  integer not null check (accepted_count >= 0),
  duplicate_count integer not null check (duplicate_count >= 0),
  created_at      timestamptz not null default now(),
  unique (user_id, session_id, client_batch_id),
  foreign key (session_id, user_id) references public.yatra_sessions (id, user_id) on delete cascade
);
alter table public.sync_batches enable row level security;
create policy sync_batches_owner_read on public.sync_batches
  for select to authenticated using (user_id = (select auth.uid()));
-- Rows are written only by upload_yatra_batch below.

-- Idempotent batch upload. Same (batch id, checksum) returns the original acknowledgement.
-- Same batch id with a different checksum is a conflict. Replayed points are counted as duplicates.
create function public.upload_yatra_batch(
  p_session_id uuid, p_batch_id uuid, p_checksum text, p_segments jsonb, p_points jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_prior public.sync_batches%rowtype;
  v_total int := coalesce(jsonb_array_length(p_points), 0);
  v_new int;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if not public.has_consent('cloud_backup') then
    raise exception 'CONSENT_REQUIRED' using errcode = '42501';
  end if;
  if v_total > 200 then raise exception 'BATCH_TOO_LARGE' using errcode = '22023'; end if;
  if not exists (select 1 from public.yatra_sessions
                  where id = p_session_id and user_id = v_uid and deleted_at is null) then
    raise exception 'SESSION_NOT_FOUND' using errcode = '42501';
  end if;

  select * into v_prior from public.sync_batches
   where user_id = v_uid and session_id = p_session_id and client_batch_id = p_batch_id;
  if found then
    if v_prior.checksum <> p_checksum then
      raise exception 'BATCH_CONFLICT' using errcode = '23505';
    end if;
    return jsonb_build_object('batchId', p_batch_id, 'accepted', v_prior.accepted_count,
                              'duplicates', v_prior.duplicate_count, 'replayed', true);
  end if;

  insert into public.yatra_segments (session_id, user_id, segment_no, break_reason, started_at)
  select p_session_id, v_uid, (s->>'segmentNo')::int, s->>'breakReason', (s->>'startedAt')::timestamptz
    from jsonb_array_elements(coalesce(p_segments, '[]'::jsonb)) s
  on conflict (session_id, segment_no) do nothing;

  with ins as (
    insert into public.yatra_points
      (id, session_id, user_id, segment_no, seq, latitude, longitude, captured_at, accuracy_m, quality)
    select (p->>'id')::uuid, p_session_id, v_uid, (p->>'segmentNo')::int, (p->>'sequence')::int,
           (p->>'latitude')::float8, (p->>'longitude')::float8, (p->>'capturedAt')::timestamptz,
           (p->>'accuracyM')::float8, p->>'quality'
      from jsonb_array_elements(coalesce(p_points, '[]'::jsonb)) p
    on conflict do nothing
    returning 1)
  select count(*) into v_new from ins;

  insert into public.sync_batches
    (user_id, session_id, client_batch_id, checksum, point_count, accepted_count, duplicate_count)
  values (v_uid, p_session_id, p_batch_id, p_checksum, v_total, v_new, v_total - v_new);

  return jsonb_build_object('batchId', p_batch_id, 'accepted', v_new,
                            'duplicates', v_total - v_new, 'replayed', false);
end $$;
revoke all on function public.upload_yatra_batch(uuid, uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.upload_yatra_batch(uuid, uuid, text, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Sankalp: definitions plus an append-only event ledger (progress is always summed, never stored).
-- ---------------------------------------------------------------------------------------------
create table public.sankalp_definitions (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null check (length(title) between 1 and 120),
  kind       text not null check (kind in ('binary', 'count', 'duration')),
  unit       text not null check (length(unit) > 0),
  target     integer not null check (target > 0 and target <= 1000000000),
  cadence    text not null check (cadence in ('daily', 'weekly', 'monthly', 'once')),
  timezone   text not null,
  start_date date not null,
  end_date   date,
  status     text not null default 'active' check (status in ('active', 'paused', 'archived')),
  is_jap     boolean not null default false,
  version    integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create trigger sankalp_defs_updated before update on public.sankalp_definitions
  for each row execute function public.set_updated_at();

create table public.sankalp_events (
  id            uuid primary key,
  goal_id       uuid not null,
  user_id       uuid not null,
  delta         integer not null check (delta <> 0),
  local_date    date not null,
  timezone      text not null,
  occurred_at   timestamptz not null,
  provenance    text not null check (provenance in ('jap', 'manual', 'correction', 'import', 'auto')),
  correction_of uuid references public.sankalp_events (id),
  source_type   text,
  source_id     text,
  created_at    timestamptz not null default now(),
  unique (goal_id, source_type, source_id),
  foreign key (goal_id, user_id) references public.sankalp_definitions (id, user_id) on delete cascade
);
create index sankalp_events_goal_date on public.sankalp_events (goal_id, local_date);
create trigger sankalp_events_append_only before update on public.sankalp_events
  for each row execute function public.forbid_mutation();

alter table public.sankalp_definitions enable row level security;
alter table public.sankalp_events enable row level security;
create policy sankalp_defs_owner_read on public.sankalp_definitions
  for select to authenticated using (user_id = (select auth.uid()));
create policy sankalp_defs_owner_write on public.sankalp_definitions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('cloud_backup'));
create policy sankalp_defs_owner_update on public.sankalp_definitions
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- User-initiated erasure of a goal cascades its private events.
create policy sankalp_defs_owner_delete on public.sankalp_definitions
  for delete to authenticated using (user_id = (select auth.uid()));
create policy sankalp_events_owner_read on public.sankalp_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy sankalp_events_owner_insert on public.sankalp_events
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('cloud_backup'));
