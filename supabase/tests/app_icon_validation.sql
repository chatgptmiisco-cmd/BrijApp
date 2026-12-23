-- Remote app-icon configuration: schema, RLS and behaviour tests (migration 20261224000000).
-- Runs in ONE transaction and ROLLS BACK: leaves no users, schedules or settings changes behind.
-- Run (after the migration is applied):  npx supabase db query --remote -f supabase/tests/app_icon_validation.sql
-- Result: a NOTICE per check ("PASS ...") and a final "ALL APP ICON TESTS PASSED". Any failure raises.

begin;

do $$
declare
  admin_id  uuid := '00000000-0000-4000-8000-0000000000e1';
  viewer_id uuid := '00000000-0000-4000-8000-0000000000e2';
  plain_id  uuid := '00000000-0000-4000-8000-0000000000e3';
  n int; res jsonb; sid uuid; sid2 uuid; denied boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
    (admin_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'icon-admin@test.invalid', now(), now()),
    (viewer_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'icon-viewer@test.invalid', now(), now()),
    (plain_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'icon-plain@test.invalid', now(), now());
  insert into public.admin_users (user_id, role) values (admin_id, 'content_manager'), (viewer_id, 'viewer');

  -- ---- catalogue -----------------------------------------------------------------------
  select count(*) into n from public.app_icon_catalogue;                                         assert n = 22, 'catalogue has 22 icons';
  select count(*) into n from public.app_icon_catalogue where category = 'signature';             assert n = 10, '10 signature';
  select count(*) into n from public.app_icon_catalogue where category = 'festival';              assert n = 12, '12 festival';
  select count(*) into n from public.app_icon_catalogue where names ?& array['hi', 'hinglish', 'gu']; assert n = 22, 'every icon has hi/hinglish/gu names';
  select count(*) into n from public.app_icon_settings;                                           assert n = 1, 'one settings row';
  assert (select remote_enabled from public.app_icon_settings) = false, 'remote switching starts OFF';
  raise notice 'PASS catalogue seeded (22 = 10 + 12), settings row present and OFF';

  -- ---- anonymous phone ------------------------------------------------------------------
  set local role anon;
  select count(*) into n from public.app_icon_catalogue;                                          assert n = 22, 'anon reads the catalogue';
  res := public.get_app_icon_config();
  assert (res ->> 'enabled')::boolean = false and res -> 'icon' = 'null'::jsonb, 'off => enabled false, no icon';
  denied := false; begin insert into public.app_icon_schedules (festival_name, icon_id, starts_at, ends_at) values ('Hack', 'holi', now(), now() + interval '1 day');
  exception when insufficient_privilege then denied := true; end; assert denied, 'anon cannot insert schedules';
  denied := false; begin update public.app_icon_settings set remote_enabled = true; exception when insufficient_privilege then denied := true; end; assert denied, 'anon cannot update settings';
  denied := false; begin perform updated_by from public.app_icon_settings; exception when insufficient_privilege then denied := true; end; assert denied, 'updated_by is not readable';
  denied := false; begin perform public.admin_app_icons(); exception when insufficient_privilege then denied := true; end; assert denied, 'anon cannot call admin functions';
  reset role;
  raise notice 'PASS anon: read-only, no direct writes, no admin functions';

  -- ---- signed in, not an admin / read-only admin ------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', plain_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform public.admin_app_icon_settings_set(true, null, null, 'test reason'); exception when insufficient_privilege then denied := true; end; assert denied, 'non-admin refused';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', viewer_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_app_icons();                                                                -- viewers may read
  denied := false; begin perform public.admin_app_icon_settings_set(true, null, null, 'test reason'); exception when insufficient_privilege then denied := true; end; assert denied, 'viewer cannot write';
  reset role;
  raise notice 'PASS non-admins and viewers cannot write; viewers can read the console view';

  -- ---- content_manager: settings and schedules --------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  denied := false; begin perform public.admin_app_icon_settings_set(true, 'no_such_icon', null, 'test reason'); exception when sqlstate '22023' then denied := true; end; assert denied, 'unknown active icon refused';
  denied := false; begin perform public.admin_app_icon_settings_set(true, null, null, ''); exception when sqlstate '22023' then denied := true; end; assert denied, 'reason required';

  res := public.admin_app_icon_settings_set(true, 'divine_bansuri', 'shri_radha', 'enable for test');
  assert (res ->> 'icon') = 'divine_bansuri' and res ->> 'source' = 'pinned', 'pinned icon resolves';
  res := public.admin_app_icon_settings_set(true, null, 'shri_radha', 'default only');
  assert (res ->> 'icon') = 'shri_radha' and res ->> 'source' = 'default', 'default icon resolves';
  res := public.admin_app_icon_settings_set(true, null, null, 'nothing set');
  assert res -> 'icon' = 'null'::jsonb and (res ->> 'enabled')::boolean, 'nothing set => null icon (built-in default)';
  raise notice 'PASS settings: validation, pinned/default resolution';

  -- IST: 2099-03-22 00:00 IST is 2099-03-21 18:30 UTC
  res := public.admin_app_icon_schedule_save(null, 'Holi', 'holi', '2099-03-22 00:00', '2099-03-24 00:00', true, 'future window');
  sid := (res ->> 'id')::uuid;
  assert (res ->> 'startsAt')::timestamptz = '2099-03-21 18:30:00+00'::timestamptz, 'IST start converted to UTC';
  assert (select starts_at from public.app_icon_schedules where id = sid) = '2099-03-21 18:30:00+00'::timestamptz, 'stored as UTC instant';
  assert (select s ->> 'startsIst' from jsonb_array_elements(public.admin_app_icons() -> 'schedules') s where s ->> 'id' = sid::text) = '2099-03-22 00:00', 'console shows IST';
  raise notice 'PASS schedules: Indian Standard Time in, UTC stored, IST out';

  -- conflicts
  denied := false; begin perform public.admin_app_icon_schedule_save(null, 'Clash', 'diwali', '2099-03-23 00:00', '2099-03-25 00:00', true, 'overlap'); exception when sqlstate '23P01' then denied := true; end; assert denied, 'overlap refused';
  perform public.admin_app_icon_schedule_save(null, 'Next', 'diwali', '2099-03-24 00:00', '2099-03-26 00:00', true, 'back to back is allowed');
  perform public.admin_app_icon_schedule_save(null, 'Draft overlap', 'diwali', '2099-03-23 00:00', '2099-03-25 00:00', false, 'drafts may overlap');
  denied := false; begin perform public.admin_app_icon_schedule_save(null, 'Bad', 'diwali', '2099-04-02 00:00', '2099-04-01 00:00', true, 'reversed'); exception when sqlstate '22023' then denied := true; end; assert denied, 'end before start refused';
  denied := false; begin perform public.admin_app_icon_schedule_save(null, 'Long', 'diwali', '2099-05-01 00:00', '2099-08-01 00:00', true, 'too long'); exception when others then denied := true; end; assert denied, '45 day cap enforced';
  -- editing dates of a window must not conflict with itself, but may not run into another
  perform public.admin_app_icon_schedule_save(sid, 'Holi', 'holi', '2099-03-22 06:00', '2099-03-23 12:00', true, 'edit dates');
  denied := false; begin perform public.admin_app_icon_schedule_save(sid, 'Holi', 'holi', '2099-03-22 06:00', '2099-03-24 12:00', true, 'runs into Next'); exception when sqlstate '23P01' then denied := true; end; assert denied, 'edit into neighbour refused';
  -- the database itself also refuses (not only the function): direct overlap through a privileged insert
  reset role;
  denied := false; begin insert into public.app_icon_schedules (festival_name, icon_id, starts_at, ends_at) values ('Direct', 'diwali', '2099-03-22 00:00+00', '2099-03-23 00:00+00'); exception when exclusion_violation then denied := true; end; assert denied, 'exclusion constraint holds';
  raise notice 'PASS conflicts: function message + exclusion constraint, drafts ignored, back-to-back allowed, edits safe';

  -- ---- live window, resolution, automatic restoration -------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_app_icon_settings_set(true, 'divine_bansuri', 'shri_radha', 'pin + default');
  reset role;
  insert into public.app_icon_schedules (festival_name, icon_id, starts_at, ends_at)
    values ('Live now', 'janmashtami', now() - interval '1 hour', now() + interval '1 hour') returning id into sid2;
  set local role anon;
  res := public.get_app_icon_config();
  assert res ->> 'icon' = 'janmashtami' and res ->> 'source' = 'schedule' and res ->> 'festival' = 'Live now', 'live window wins over pinned';
  assert res ->> 'restIcon' = 'divine_bansuri', 'restIcon is what applies after the window';
  assert res -> 'activeUntil' <> 'null'::jsonb and res -> 'updatedAt' <> 'null'::jsonb and res -> 'serverTime' <> 'null'::jsonb, 'timestamps returned';
  reset role;
  update public.app_icon_schedules set starts_at = now() - interval '3 hours', ends_at = now() - interval '1 hour' where id = sid2;  -- the window ends
  set local role anon;
  res := public.get_app_icon_config();
  assert res ->> 'icon' = 'divine_bansuri' and res ->> 'source' = 'pinned', 'after the window ends the pinned icon returns (no job)';
  reset role;
  update public.app_icon_settings set active_icon_id = null;
  set local role anon;
  res := public.get_app_icon_config();
  assert res ->> 'icon' = 'shri_radha' and res ->> 'source' = 'default', 'with nothing pinned the default icon returns';
  reset role;
  raise notice 'PASS resolution: schedule > pinned > default, automatic restoration without a job';

  -- ---- availability ----------------------------------------------------------------------
  update public.app_icon_settings set default_icon_id = 'shri_radha';
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_app_icon_set_available('shri_radha', false, 'withdrawn');
  reset role;
  set local role anon;
  res := public.get_app_icon_config();
  assert res -> 'icon' = 'null'::jsonb, 'an unavailable icon is never returned';
  select count(*) into n from public.app_icon_catalogue;  assert n = 21, 'anon no longer sees an unavailable icon';
  reset role;
  select count(*) into n from public.app_icon_schedules where is_published;  -- drafts stay hidden from phones
  set local role anon;
  assert (select count(*) from public.app_icon_schedules) = (select count(*) from public.app_icon_schedules where is_published), 'anon sees published schedules only';
  reset role;
  raise notice 'PASS availability: unavailable icons are hidden and skipped; drafts hidden';

  -- ---- audit -----------------------------------------------------------------------------
  select count(*) into n from public.audit_logs where action like 'app_icon.%' and actor_id = admin_id;
  assert n >= 6, 'writes are audited';
  raise notice 'PASS audit trail written';

  raise notice 'ALL APP ICON TESTS PASSED';
end $$;

rollback;
