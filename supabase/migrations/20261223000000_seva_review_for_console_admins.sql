-- My Seva: organisation requests reach the admin console and can be reviewed there.
-- A submitted registration already lands in public.seva_applications and in admin_moderation_queue(); but approve / reject
-- (seva_admin_review_application and the other seva_admin_* functions) only accepted people listed in public.seva_admins, a list
-- nobody maintains, so the console buttons were refused. Console admins with the owner, content_manager or support role may now review
-- as well. Analyst and viewer stay read-only. seva_admins keeps working. Additive: two function replacements, no table change.

create or replace function public.is_seva_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.seva_admins a where a.user_id = (select auth.uid()))
      or coalesce(public.admin_role() in ('owner', 'content_manager', 'support'), false);
$$;

-- The queue now carries what a reviewer needs to decide (the old keys are unchanged).
create or replace function public.admin_moderation_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'reports', coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id, r.org_id, o.name as org, r.reason, left(coalesce(r.note, ''), 240) as note, r.created_at from public.seva_reports r left join public.seva_orgs o on o.id = r.org_id where r.status = 'open' order by r.created_at limit 50) x), '[]'::jsonb),
    'applications', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select a.id, a.kind, o.name as org, coalesce(a.payload ->> 'name', o.name) as name, a.created_at, cardinality(a.documents) as documents,
             a.payload ->> 'org_type' as org_type, a.payload ->> 'city' as city, a.payload ->> 'district' as district, a.payload ->> 'state' as state,
             a.payload ->> 'phone' as phone, a.payload ->> 'email' as email, a.payload ->> 'website' as website,
             a.payload ->> 'reg_number' as reg_number, left(coalesce(a.payload ->> 'description', ''), 400) as description,
             left(coalesce(a.applicant_note, ''), 400) as note
        from public.seva_applications a left join public.seva_orgs o on o.id = a.org_id
       where a.status = 'submitted' order by a.created_at limit 50) x), '[]'::jsonb),
    'changes', coalesce((select jsonb_agg(to_jsonb(x)) from (select c.id, c.org_id, o.name as org, (select array_agg(k) from jsonb_object_keys(c.patch) k) as fields, c.created_at from public.seva_org_changes c left join public.seva_orgs o on o.id = c.org_id where c.status = 'submitted' order by c.created_at limit 50) x), '[]'::jsonb));
end $$;
