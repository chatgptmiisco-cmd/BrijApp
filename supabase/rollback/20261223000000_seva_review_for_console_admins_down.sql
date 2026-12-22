create or replace function public.is_seva_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.seva_admins a where a.user_id = (select auth.uid()));
$$;
-- admin_moderation_queue(): the extra keys are harmless to older consoles; restore the previous body from 20261221000000 if needed.
