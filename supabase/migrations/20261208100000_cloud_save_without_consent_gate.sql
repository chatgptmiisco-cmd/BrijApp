-- Owner decision (2026-12-08): a signed-in person's own journeys, sankalps and profile are saved to their
-- account directly, with no separate "cloud backup" consent step. This reverses the earlier rule
-- (PRODUCT_SPEC AUTH-04 / privacy design) and is recorded in docs/KNOWN_LIMITATIONS.md.
--
-- Smallest change that does it: the policies and upload_yatra_batch already call has_consent('cloud_backup').
-- For that one purpose the check now means "the caller is signed in". Row ownership is still enforced by
-- every policy (user_id = auth.uid()); nobody can read or write another person's rows. Other purposes
-- (analytics, marketing, hometown sharing) still follow the consent ledger exactly as before.
create or replace function public.has_consent(p_purpose text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select case
    when p_purpose = 'cloud_backup' then (select auth.uid()) is not null
    else coalesce(
      (select e.action = 'grant'
         from public.consent_events e
        where e.user_id = (select auth.uid()) and e.purpose = p_purpose
        order by e.occurred_at desc, e.id desc
        limit 1),
      false)
  end;
$$;
