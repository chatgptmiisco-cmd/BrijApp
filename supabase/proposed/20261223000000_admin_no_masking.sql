-- Admin console: nothing is hidden from signed-in admins.
--   * admin_me returns the signed-in admin's real email (it was shown as a***@domain, which also fed the dashboard greeting)
--   * the content revision list and the audit list show who acted (email), not an 8-character hash
-- Additive: create or replace of three read functions. No table or data changes.

create or replace function public.admin_me() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r text := public._ag();
begin
  return jsonb_build_object('role', r, 'email', (select email from auth.users where id = (select auth.uid())),
    'can', jsonb_build_object(
      'users', r in ('owner', 'support'), 'usersManage', r in ('owner', 'support'), 'usersExport', r = 'owner',
      'contentWrite', r in ('owner', 'content_manager'), 'notify', r in ('owner', 'content_manager'),
      'flags', r = 'owner', 'team', r = 'owner', 'audit', r in ('owner', 'support'), 'purge', r = 'owner', 'health', true));
end $$;

create or replace function public.admin_revisions(p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select c.id, c.field, c.old_value, c.new_value, c.reason, c.created_at, coalesce(u.email, 'system') as actor
    from public.content_revisions c left join auth.users u on u.id = c.actor
    where c.kind = p_kind and c.item_id = p_id order by c.id desc limit 30) x), '[]'::jsonb);
end $$;

create or replace function public.admin_audit_search(p_action text default null, p_q text default null, p_limit integer default 30, p_cursor integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim int := least(greatest(coalesce(p_limit, 30), 1), 100); off int := greatest(coalesce(p_cursor, 0), 0); total int; items jsonb; q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public._ag(array['owner', 'support']);
  select count(*)::int into total from public.audit_logs a left join auth.users u on u.id = a.actor_id
    where (p_action is null or a.action = p_action) and (q = '' or position(q in lower(coalesce(a.entity_id, '') || ' ' || coalesce(a.reason, '') || ' ' || coalesce(u.email, ''))) > 0);
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select a.id, coalesce(u.email, 'system') as actor, a.actor_role, a.action, a.entity_type, a.entity_id, a.reason, a.metadata, a.created_at
    from public.audit_logs a left join auth.users u on u.id = a.actor_id
    where (p_action is null or a.action = p_action) and (q = '' or position(q in lower(coalesce(a.entity_id, '') || ' ' || coalesce(a.reason, '') || ' ' || coalesce(u.email, ''))) > 0)
    order by a.created_at desc, a.id offset off limit lim) x;
  return jsonb_build_object('items', items, 'total', total, 'next', case when off + lim < total then off + lim else null end,
    'actions', coalesce((select jsonb_agg(distinct action) from public.audit_logs), '[]'::jsonb));
end $$;

revoke all on function public.admin_me(), public.admin_revisions(text, text), public.admin_audit_search(text, text, integer, integer) from public;
grant execute on function public.admin_me(), public.admin_revisions(text, text), public.admin_audit_search(text, text, integer, integer) to authenticated;
