-- Profile photos: a private storage bucket so the signed-in person's own avatar is saved to their
-- account, not just kept on one phone (2026-12-22). ADDITIVE ONLY: one new bucket and its policies.
--
-- One file per person at a fixed path (<user_id>/avatar.jpg): a re-upload overwrites it, so there is
-- nothing to track in a table and nothing to clean up separately on account deletion (the bucket
-- object is removed explicitly by the delete-account Edge Function before the account itself is
-- deleted, same as the existing 'bhajans' bucket).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy avatars_obj_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_obj_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_obj_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_obj_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Private: read it only with a short-lived signed URL made with createSignedUrl, never a public link.
