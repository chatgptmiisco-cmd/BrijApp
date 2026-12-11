-- Bhakti Sangrah: shared deity artwork needs its source/licence credit stored next to the image path (rights evidence + attribution).
-- ADDITIVE: two nullable columns on a Bhakti table created by 20261212000000. Existing grants (select to anon/authenticated) already cover them.
alter table public.bhakti_deities add column if not exists artwork_path text;
alter table public.bhakti_deities add column if not exists artwork_credit jsonb;
