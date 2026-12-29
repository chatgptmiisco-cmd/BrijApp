-- Bhakti Sangrah: allow a prayer to be published before its text has been collected.
-- Owner decision 2026-12-29: the whole catalogue is shown in production. The detail screen already shows a plain "no text"
-- message for a prayer without text (and "text unverified" for text that is not scholar-checked).
alter table public.bhakti_compositions drop constraint bhakti_published_needs_text;
