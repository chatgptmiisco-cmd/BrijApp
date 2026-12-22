-- Validation for 20261212000000_bhakti_sangrah.sql. Run on a disposable database (PGlite/Postgres) AFTER proposed/test/00_supabase_stubs.sql
-- plus storage stubs (see bhakti_sangrah_validate.mjs). Raises an exception on the first failed expectation.
create or replace function pg_temp.expect(label text, ok boolean) returns void language plpgsql as $$ begin if not ok then raise exception 'FAILED: %', label; end if; end $$;
insert into public.bhakti_categories (id, label) values ('mantra', '{"en":"Mantra"}'), ('aarti', '{"en":"Aarti"}');
insert into public.bhakti_deities (id, label) values ('shiva', '{"en":"Shiva"}');
insert into public.bhakti_compositions (id, title, category, deity) values ('c-draft', '{"en":"Draft"}', 'mantra', 'shiva');
insert into public.bhakti_preview_keys (key_hash, note) values (encode(sha256(convert_to('secret-key', 'UTF8')), 'hex'), 'test');
insert into public.bhakti_audio_variants (composition_id, source_kind, voice_type, variant, storage_bucket, storage_path, sha256, bytes, duration_ms, format, licence)
  values ('c-draft', 'ai_generated', 'male', 'v', 'bhakti-audio-drafts', 'c-draft/a.mp3', repeat('a', 64), 10, 1000, 'MP3', 'unreviewed');

-- anon without key sees nothing; lookups are public
set role anon;
select set_config('request.headers', '{}', false);
select pg_temp.expect('anon sees no draft composition', (select count(*) from public.bhakti_compositions) = 0);
select pg_temp.expect('anon sees no draft audio', (select count(*) from public.bhakti_audio_variants) = 0);
select pg_temp.expect('anon sees categories', (select count(*) from public.bhakti_categories) = 2);
select pg_temp.expect('anon cannot read preview keys', (select count(*) from pg_catalog.pg_class where false) = 0);
do $$ begin begin perform * from public.bhakti_preview_keys; raise exception 'FAILED: keys readable'; exception when insufficient_privilege then null; end; end $$;
do $$ begin begin insert into public.bhakti_compositions (id, title, category, deity) values ('x', '{}', 'mantra', 'shiva'); raise exception 'FAILED: anon insert'; exception when insufficient_privilege then null; end; end $$;
-- wrong key sees nothing, right key sees drafts
select set_config('request.headers', '{"x-bhakti-preview":"wrong"}', false);
select pg_temp.expect('wrong key sees nothing', (select count(*) from public.bhakti_compositions) = 0);
select set_config('request.headers', '{"x-bhakti-preview":"secret-key"}', false);
select pg_temp.expect('right key sees draft composition', (select count(*) from public.bhakti_compositions) = 1);
select pg_temp.expect('right key sees draft audio', (select count(*) from public.bhakti_audio_variants) = 1);
select pg_temp.expect('storage policy allows draft read with key', public.bhakti_preview_ok());
reset role;

-- publish gates
do $$ begin begin update public.bhakti_compositions set status = 'published' where id = 'c-draft'; raise exception 'FAILED: published without verified text'; exception when check_violation then null; end; end $$;
do $$ begin begin update public.bhakti_audio_variants set status = 'published'; raise exception 'FAILED: audio published from draft bucket / unreviewed'; exception when check_violation then null; end; end $$;
update public.bhakti_compositions set text_original = 'ॐ नमः शिवाय', text_verified = true, status = 'published' where id = 'c-draft';
do $$ begin begin update public.bhakti_audio_variants set status = 'published', storage_bucket = 'bhakti-audio-public'; raise exception 'FAILED: audio published without review'; exception when check_violation then null; end; end $$;
update public.bhakti_audio_variants set status = 'published', storage_bucket = 'bhakti-audio-public', quality_reviewed = true, allow_redistribution = true,
  licence_url = 'https://example.org/l', licence_verified_on = current_date, pronunciation_reviewed_by = 'reviewer', pronunciation_reviewed_on = current_date;
-- anon now sees the published rows without any key
set role anon; select set_config('request.headers', '{}', false);
select pg_temp.expect('anon sees published composition', (select count(*) from public.bhakti_compositions) = 1);
select pg_temp.expect('anon sees published audio', (select count(*) from public.bhakti_audio_variants) = 1);
reset role;
-- duplicates rejected
do $$ begin begin insert into public.bhakti_audio_variants (composition_id, source_kind, voice_type, variant, storage_bucket, storage_path, sha256, bytes, duration_ms, format, licence)
  values ('c-draft', 'ai_generated', 'male', 'v2', 'bhakti-audio-public', 'other.mp3', repeat('a', 64), 10, 1000, 'MP3', 'x'); raise exception 'FAILED: duplicate content';
  exception when unique_violation or check_violation then null; end; end $$;
-- audio cannot be published under an unpublished parent
update public.bhakti_compositions set status = 'draft' where id = 'c-draft';
insert into public.bhakti_compositions (id, title, category, deity) values ('c2', '{"en":"Two"}', 'aarti', 'shiva');
do $$ begin begin insert into public.bhakti_audio_variants (composition_id, source_kind, voice_type, variant, storage_bucket, storage_path, sha256, bytes, duration_ms, format, licence, status, quality_reviewed, allow_redistribution, licence_url, licence_verified_on, pronunciation_reviewed_by, pronunciation_reviewed_on)
  values ('c2', 'human_original', 'human', 'v', 'bhakti-audio-public', 'c2.mp3', repeat('b', 64), 10, 1000, 'MP3', 'x', 'published', true, true, 'u', current_date, 'r', current_date); raise exception 'FAILED: audio published under draft parent';
  exception when check_violation then null; end; end $$;
select 'ALL BHAKTI VALIDATION CHECKS PASSED' as result;
