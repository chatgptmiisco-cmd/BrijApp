-- Brij Shravan stories (devotional listening scripts read aloud by the phone's own voice).
-- ADDITIVE ONLY: one new table, its policy and grants. No existing object is altered or dropped.
-- Same draft/published rule as Bhakti Sangrah: production users (anon / signed-in) read ONLY rows with status = 'published';
-- development / preview builds that carry the preview key (header x-bhakti-preview, see bhakti_preview_ok) also read drafts.
-- Nothing is published by this migration or by the import: every story is imported as a draft and needs a named reviewer.

create table public.brij_stories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),    -- stable slug, e.g. 'govardhan-dharan'
  title jsonb not null,                                           -- {en,hi,hinglish,gu}
  body jsonb not null,                                            -- the narration script, same four languages
  region text not null,                                           -- the place in Brij, e.g. 'Govardhan'
  category text not null check (category in ('leela', 'temple', 'kund', 'saint', 'tradition')),
  source_status text not null default 'traditional'
    check (source_status in ('scripture', 'traditional', 'attributed', 'to_verify')),
  sources jsonb not null default '[]'::jsonb,                     -- [{work, ref, kind}] references behind the retelling
  review_notes text,                                              -- what is scripture and what is local tradition, open doubts
  reviewed_by text,
  reviewed_on date,
  sort_priority int not null default 1000,                        -- lower comes first (the first one is the featured story)
  status text not null default 'draft' check (status in ('draft', 'review', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Publish gate in the database, not only in the app: all four languages, sources and a named reviewer are required.
  constraint brij_stories_published_gate check (status <> 'published' or (
    title ?& array['en', 'hi', 'hinglish', 'gu'] and body ?& array['en', 'hi', 'hinglish', 'gu']
    and jsonb_array_length(sources) > 0 and reviewed_by is not null and reviewed_on is not null))
);
-- No duplicates: the same English title, or the same English text, cannot be stored twice under different ids.
create unique index brij_stories_title_en_uniq on public.brij_stories (lower(title ->> 'en'));
create unique index brij_stories_body_en_uniq on public.brij_stories (md5(body ->> 'en'));
create index brij_stories_list_idx on public.brij_stories (sort_priority, id);
create trigger brij_stories_updated before update on public.brij_stories
  for each row execute function public.set_updated_at();

alter table public.brij_stories enable row level security;
create policy brij_stories_read on public.brij_stories for select
  using (status = 'published' or public.bhakti_preview_ok());
grant select on public.brij_stories to anon, authenticated;       -- writes: service role / the import only
