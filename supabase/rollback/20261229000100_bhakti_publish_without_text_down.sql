-- Restores the previous rule (text required to publish). Run only after text-less prayers are set back to draft.
update public.bhakti_compositions set status = 'draft' where status = 'published' and text_original is null;
alter table public.bhakti_compositions
  add constraint bhakti_published_needs_text check (status <> 'published' or text_original is not null);
