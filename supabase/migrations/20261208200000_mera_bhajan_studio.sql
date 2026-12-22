-- Mera Bhajan studio: server-side records for recordings sent for song making, jobs, outputs, lyrics and quotas.
-- NOT used by the app yet: the app keeps recordings on the phone until a studio worker exists and the person
-- consents to upload. Everything is owner-private. Clients can read their own rows; jobs, outputs and
-- quotas are written only by the service role (the worker), never by the app.

create table public.bhajans (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null check (length(title) between 1 and 120),
  language    text check (language is null or language in ('hi', 'en', 'hinglish', 'gu', 'sa', 'braj')),
  favourite   boolean not null default false,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index bhajans_user_created on public.bhajans (user_id, created_at desc);
create unique index bhajans_id_user on public.bhajans (id, user_id);
create trigger bhajans_updated before update on public.bhajans
  for each row execute function public.set_updated_at();

-- The unmodified source recording. storage_path points into a PRIVATE bucket; never a public URL.
create table public.bhajan_recordings (
  id              uuid primary key,
  bhajan_id       uuid not null,
  user_id         uuid not null,
  storage_path    text not null check (length(storage_path) between 1 and 300),
  format          text not null check (format in ('m4a', 'aac', 'mp3', 'wav')),
  bytes           bigint not null check (bytes > 0 and bytes <= 41943040),
  duration_ms     integer not null check (duration_ms between 1000 and 180000),
  analysis        jsonb not null default '{}'::jsonb,  -- measured by the worker (tonic, tempo, levels)
  consent_event_id uuid,                               -- the consent that allowed this upload
  created_at      timestamptz not null default now(),
  foreign key (bhajan_id, user_id) references public.bhajans (id, user_id) on delete cascade
);

create table public.bhajan_lyrics (
  id           uuid primary key,
  bhajan_id    uuid not null,
  user_id      uuid not null,
  version      integer not null check (version >= 1),
  kind         text not null check (kind in ('transcription', 'user')),
  language     text,
  body         text not null check (length(body) <= 20000),
  pronunciation text,
  created_at   timestamptz not null default now(),
  unique (bhajan_id, version),
  foreign key (bhajan_id, user_id) references public.bhajans (id, user_id) on delete cascade
);

create table public.bhajan_jobs (
  id            uuid primary key,
  bhajan_id     uuid not null,
  user_id       uuid not null,
  mode          text not null check (mode in ('own_voice', 'ai_voice')),
  status        text not null default 'QUEUED' check (status in (
    'DRAFT','UPLOADING','UPLOADED','ANALYZING','AWAITING_LYRICS_CONFIRMATION','READY_TO_GENERATE','QUEUED',
    'PROCESSING_VOCALS','GENERATING_ACCOMPANIMENT','GENERATING_AI_VOCALS','MIXING','MASTERING','VALIDATING',
    'COMPLETED','FAILED','CANCEL_REQUESTED','CANCELLED')),
  provider      text,
  provider_job_id text,
  parameters    jsonb not null default '{}'::jsonb,
  estimated_cost_paise integer check (estimated_cost_paise is null or estimated_cost_paise >= 0),
  actual_cost_paise    integer check (actual_cost_paise is null or actual_cost_paise >= 0),
  retry_count   integer not null default 0 check (retry_count between 0 and 5),
  error_category text,
  idempotency_key text not null check (length(idempotency_key) between 8 and 80),
  created_at    timestamptz not null default now(),
  started_at    timestamptz,
  completed_at  timestamptz,
  unique (user_id, idempotency_key),  -- a repeated request never creates a second job or charges quota twice
  foreign key (bhajan_id, user_id) references public.bhajans (id, user_id) on delete cascade
);
create index bhajan_jobs_user_created on public.bhajan_jobs (user_id, created_at desc);
create index bhajan_jobs_open on public.bhajan_jobs (status) where status not in ('COMPLETED','FAILED','CANCELLED');

create table public.bhajan_outputs (
  id            uuid primary key,
  bhajan_id     uuid not null,
  job_id        uuid not null references public.bhajan_jobs (id) on delete cascade,
  user_id       uuid not null,
  mode          text not null check (mode in ('own_voice', 'ai_voice')),
  storage_path  text not null,
  duration_ms   integer not null check (duration_ms > 0),
  format        text not null check (format in ('mp3', 'wav')),
  is_ai_generated boolean not null,           -- AI singing is always labelled as such
  lyrics_version integer,
  model_version text,
  vocal_stem_path text,
  accompaniment_stem_path text,
  quality       jsonb not null default '{}'::jsonb,  -- measured checks only (clipping, silence, loudness)
  created_at    timestamptz not null default now(),
  foreign key (bhajan_id, user_id) references public.bhajans (id, user_id) on delete cascade
);

-- Per-user, per-day usage the worker checks before accepting a job.
create table public.bhajan_quota_usage (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  generations integer not null default 0 check (generations >= 0),
  primary key (user_id, day)
);

alter table public.bhajans enable row level security;
alter table public.bhajan_recordings enable row level security;
alter table public.bhajan_lyrics enable row level security;
alter table public.bhajan_jobs enable row level security;
alter table public.bhajan_outputs enable row level security;
alter table public.bhajan_quota_usage enable row level security;

create policy bhajans_owner_read on public.bhajans for select to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null);
create policy bhajans_owner_update on public.bhajans for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bhajan_recordings_owner_read on public.bhajan_recordings for select to authenticated
  using (user_id = (select auth.uid()));
create policy bhajan_lyrics_owner_read on public.bhajan_lyrics for select to authenticated
  using (user_id = (select auth.uid()));
create policy bhajan_jobs_owner_read on public.bhajan_jobs for select to authenticated
  using (user_id = (select auth.uid()));
create policy bhajan_outputs_owner_read on public.bhajan_outputs for select to authenticated
  using (user_id = (select auth.uid()));
create policy bhajan_quota_owner_read on public.bhajan_quota_usage for select to authenticated
  using (user_id = (select auth.uid()));

-- This project's default privileges hand the API roles TRUNCATE, REFERENCES, TRIGGER and MAINTAIN on every new
-- table (found by running these migrations against the real schema, rolled back). TRUNCATE is not limited by
-- row-level security, so strip everything first and grant back only what is needed.
revoke all on public.bhajans, public.bhajan_recordings, public.bhajan_lyrics, public.bhajan_jobs,
  public.bhajan_outputs, public.bhajan_quota_usage from anon, authenticated, service_role;

-- Explicit, minimal grants. No admin read policy exists: staff cannot browse private recordings.
grant select on public.bhajans, public.bhajan_recordings, public.bhajan_lyrics, public.bhajan_jobs,
  public.bhajan_outputs, public.bhajan_quota_usage to authenticated;
grant update (title, favourite, language) on public.bhajans to authenticated;
