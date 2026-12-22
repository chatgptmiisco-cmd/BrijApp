-- Registers the development preview key (hash only). The key itself lives only in apps/mobile/.env (EXPO_PUBLIC_BHAKTI_PREVIEW_KEY).
insert into public.bhakti_preview_keys (key_hash, note) values ('3ee484b5f4cfba6a40a69f8d78d238f85f7b47d588b2d3e69271e4892b627759', 'dev builds, created 2026-12-10') on conflict do nothing;
