-- Bhakti Sangrah: allow a prayer to be published while its text is still marked unverified.
-- Owner decision 2026-12-29: publish the existing library. The app keeps showing its "text unverified" note for every prayer whose
-- `text_verified` is false, so users are told the wording is not scholar-checked. Text itself is still required to publish.
alter table public.bhakti_compositions drop constraint bhakti_published_needs_text;
alter table public.bhakti_compositions
  add constraint bhakti_published_needs_text check (status <> 'published' or text_original is not null);
