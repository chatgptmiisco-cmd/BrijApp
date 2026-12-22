-- Bhakti Sangrah (devotional library): catalogue, audio metadata, publication gate, private draft access, storage buckets.
-- ADDITIVE ONLY: new tables, functions, policies and buckets. No existing table, policy, function or bucket is altered or dropped.
-- Production users (anon / signed-in) can read ONLY rows with status = 'published'. Drafts are readable only with the development
-- preview key (header x-bhakti-preview, hash stored in bhakti_preview_keys). Nothing is published by this migration or by the import.

-- 1. Lookup tables: labels in the four app languages (hi/en/gu/hinglish). Labels are display text, not scripture.
create table public.bhakti_categories (
  id text primary key, label jsonb not null, sort_order int not null default 1000
);
create table public.bhakti_deities (
  id text primary key, label jsonb not null, sort_order int not null default 1000
);

-- 2. Compositions. Translations of the title/description/meaning stay separate from the original text.
create table public.bhakti_compositions (
  id text primary key,                                   -- stable slug, e.g. 'gayatri-mantra'
  title jsonb not null,                                  -- {en,hi,gu,hinglish}; a missing language is simply absent
  description jsonb not null default '{}'::jsonb,
  category text not null references public.bhakti_categories (id),
  deity text not null references public.bhakti_deities (id),
  tags text[] not null default '{}',
  occasion text[] not null default '{}',
  jaap_compatible boolean not null default false,
  traditional_source text,
  source_status text not null default 'to_verify'
    check (source_status in ('scripture', 'attributed', 'traditional', 'disputed', 'to_verify')),
  text_original text,                                    -- the prayer text in its own script; null until collected
  text_script text,
  transliteration text,
  meaning jsonb,                                         -- {en,hi,gu,hinglish}; null until reviewed
  text_source_refs text[] not null default '{}',
  text_review_status text not null default 'not_started',
  text_verified boolean not null default false,
  artwork_path text,                                     -- object path in bucket bhakti-artwork; null = none yet
  sort_priority int not null default 1000,
  status text not null default 'draft' check (status in ('draft', 'review', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Publish gate in the database, not only in the app: unverified text cannot be published.
  constraint bhakti_published_needs_text check (status <> 'published' or (text_verified and text_original is not null))
);
create index bhakti_compositions_category_idx on public.bhakti_compositions (category);
create index bhakti_compositions_deity_idx on public.bhakti_compositions (deity);
create trigger bhakti_compositions_updated before update on public.bhakti_compositions
  for each row execute function public.set_updated_at();

-- 3. Audio recordings (metadata). The file lives in Storage; sha256 makes re-uploads detectable (no duplicates).
create table public.bhakti_audio_variants (
  id uuid primary key default gen_random_uuid(),
  composition_id text not null references public.bhakti_compositions (id) on delete cascade,
  source_kind text not null check (source_kind in ('ai_generated', 'human_original', 'human_processed')),
  voice_type text not null check (voice_type in ('male', 'female', 'human', 'mixed')),
  variant text not null,                                 -- e.g. voice-only_slow-chant, musical_slow-chant, jaap-single-repetition
  engine text,                                           -- model / recording source label
  params jsonb not null default '{}'::jsonb,             -- generation parameters or processing chain
  storage_bucket text not null check (storage_bucket in ('bhakti-audio-drafts', 'bhakti-audio-public')),
  storage_path text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  bytes bigint not null check (bytes > 0),
  duration_ms int not null check (duration_ms > 0),
  format text not null,
  -- rights and review facts. Unknown stays NULL/false; nothing is assumed.
  licence text not null,
  licence_url text,
  attribution text,
  rights_note text,
  allow_redistribution boolean not null default false,
  allow_offline boolean not null default false,
  allow_modification boolean not null default false,
  licence_verified_on date,
  pronunciation_reviewed_by text,
  pronunciation_reviewed_on date,
  quality_reviewed boolean not null default false,
  rejected boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'review', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bhakti_audio_unique_object unique (storage_bucket, storage_path),
  constraint bhakti_audio_unique_content unique (composition_id, sha256),
  -- Published audio must live in the public bucket and have passed every review; drafts must stay private.
  constraint bhakti_audio_bucket_matches_status check (
    (status = 'published' and storage_bucket = 'bhakti-audio-public') or (status <> 'published' and storage_bucket = 'bhakti-audio-drafts')),
  constraint bhakti_audio_published_needs_review check (status <> 'published' or (
    not rejected and quality_reviewed and allow_redistribution and licence_url is not null
    and licence_verified_on is not null and pronunciation_reviewed_by is not null and pronunciation_reviewed_on is not null))
);
create index bhakti_audio_composition_idx on public.bhakti_audio_variants (composition_id);
create trigger bhakti_audio_updated before update on public.bhakti_audio_variants
  for each row execute function public.set_updated_at();

-- Audio can be published only under a published composition.
create function public.bhakti_audio_parent_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and not exists (
       select 1 from public.bhakti_compositions c where c.id = new.composition_id and c.status = 'published') then
    raise exception 'publish the composition (verified text) before its audio' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger bhakti_audio_parent_gate before insert or update on public.bhakti_audio_variants
  for each row execute function public.bhakti_audio_parent_gate();

-- 4. Private draft access for development builds only: a random preview key (kept in the developer's local .env, never in a
--    production build). Only its SHA-256 is stored. The function takes no argument and returns only true/false.
create table public.bhakti_preview_keys (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  note text,
  created_at timestamptz not null default now()
);
revoke all on public.bhakti_preview_keys from anon, authenticated, service_role;
alter table public.bhakti_preview_keys enable row level security;       -- no policy, no grant: unreadable by any client

create function public.bhakti_preview_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bhakti_preview_keys k
    where k.key_hash = encode(sha256(convert_to(coalesce(
      (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-bhakti-preview'),
      nullif(current_setting('request.header.x-bhakti-preview', true), ''), ''), 'UTF8')), 'hex'));
$$;
revoke all on function public.bhakti_preview_ok() from public;
grant execute on function public.bhakti_preview_ok() to anon, authenticated;

-- 5. Row-level security and explicit grants (read only; writes happen with the service role in the import / future admin tool).
alter table public.bhakti_categories enable row level security;
alter table public.bhakti_deities enable row level security;
alter table public.bhakti_compositions enable row level security;
alter table public.bhakti_audio_variants enable row level security;
create policy bhakti_categories_read on public.bhakti_categories for select using (true);
create policy bhakti_deities_read on public.bhakti_deities for select using (true);
create policy bhakti_compositions_read on public.bhakti_compositions for select
  using (status = 'published' or public.bhakti_preview_ok());
create policy bhakti_audio_read on public.bhakti_audio_variants for select
  using (status = 'published' or public.bhakti_preview_ok());
grant select on public.bhakti_categories, public.bhakti_deities, public.bhakti_compositions, public.bhakti_audio_variants
  to anon, authenticated;

-- 6. Storage. Drafts: private, readable (signed URL) only with the preview key. Public: world-readable, ONLY for audio that passed
--    the publish gate. Artwork: public (decorative, rights-cleared images only). Uploads are done with the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('bhakti-audio-drafts', 'bhakti-audio-drafts', false, 52428800, array['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav']),
  ('bhakti-audio-public', 'bhakti-audio-public', true, 52428800, array['audio/mpeg', 'audio/mp4', 'audio/ogg']),
  ('bhakti-artwork', 'bhakti-artwork', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy bhakti_drafts_preview_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'bhakti-audio-drafts' and public.bhakti_preview_ok());
