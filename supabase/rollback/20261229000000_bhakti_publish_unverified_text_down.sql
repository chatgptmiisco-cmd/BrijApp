-- Restores the original rule. Run only after unverified prayers are set back to draft (it fails while any exist).
update public.bhakti_compositions set status = 'draft' where status = 'published' and not text_verified;
alter table public.bhakti_compositions drop constraint bhakti_published_needs_text;
alter table public.bhakti_compositions
  add constraint bhakti_published_needs_text check (status <> 'published' or (text_verified and text_original is not null));
