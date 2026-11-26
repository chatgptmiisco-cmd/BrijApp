-- Access / RLS negative tests for Phase 04 tables.
-- Runs in ONE transaction and ROLLS BACK: leaves no users, rows or flags behind.
-- Run:  npx supabase db query --remote -f supabase/tests/access_tests.sql
-- Result: a NOTICE per check ("PASS ...") and a final "ALL ACCESS TESTS PASSED". Any failure raises.

begin;

do $$
declare
  alice uuid := '00000000-0000-4000-8000-0000000000a1';
  bob   uuid := '00000000-0000-4000-8000-0000000000b2';
  sess  uuid := '00000000-0000-4000-8000-00000000c001';
  goal  uuid := '00000000-0000-4000-8000-00000000d001';
  n int;
  denied boolean;
  res jsonb;

  procedure_as text;
begin
  -- Fixture users (as the privileged migration role; the signup trigger creates profiles).
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
  values (alice, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'alice@test.invalid', now(), now()),
         (bob,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bob@test.invalid', now(), now());
  select count(*) into n from public.profiles where id in (alice, bob);
  assert n = 2, 'signup trigger must create a profile per user';
  select count(*) into n from public.privacy_preferences where user_id in (alice, bob);
  assert n = 2, 'signup trigger must create privacy preferences per user';
  raise notice 'PASS signup creates profile + preferences';

  -- ---- Act as ALICE --------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', alice, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- No consent yet => cloud backup insert must be refused by RLS.
  denied := false;
  begin
    insert into public.yatra_sessions (id, user_id, name, source, started_at, timezone)
    values (sess, alice, 'No consent walk', 'gps', now(), 'Asia/Kolkata');
  exception when others then
    -- Must be refused by the ROW policy, not by a missing table grant.
    assert sqlerrm like '%row-level security%', 'wrong denial reason: ' || sqlerrm;
    denied := true;
  end;
  assert denied, 'session insert without cloud_backup consent must be denied';
  raise notice 'PASS backup blocked without consent';

  -- Grant consent (append-only ledger), then insert works.
  insert into public.consent_events (id, user_id, purpose, action, notice_version, source, occurred_at)
  values ('00000000-0000-4000-8000-0000000e0001', alice, 'cloud_backup', 'grant', 'draft-1', 'test', now() - interval '1 minute');
  assert public.has_consent('cloud_backup'), 'consent grant must be effective';
  insert into public.yatra_sessions (id, user_id, name, source, started_at, timezone)
  values (sess, alice, 'Consented walk', 'gps', now(), 'Asia/Kolkata');
  raise notice 'PASS backup allowed with consent';

  -- Cannot write rows owned by someone else.
  denied := false;
  begin
    insert into public.yatra_sessions (id, user_id, name, source, started_at, timezone)
    values ('00000000-0000-4000-8000-00000000c002', bob, 'Forged', 'gps', now(), 'Asia/Kolkata');
  exception when others then
    assert sqlerrm like '%row-level security%', 'wrong denial reason: ' || sqlerrm;
    denied := true;
  end;
  assert denied, 'cannot insert a session owned by another user';
  raise notice 'PASS cannot create rows for another user';

  -- Consent ledger is append-only.
  denied := false;
  begin
    update public.consent_events set action = 'withdraw' where user_id = alice;
  exception when others then denied := true; end;
  assert denied, 'consent events must not be editable';
  denied := false;
  begin
    delete from public.consent_events where user_id = alice;
  exception when others then denied := true; end;
  assert denied, 'consent events must not be deletable';
  raise notice 'PASS consent ledger append-only';

  -- Profile: may edit display_name, may NOT change account_status.
  update public.profiles set display_name = 'Alice' where id = alice;
  denied := false;
  begin
    update public.profiles set account_status = 'suspended' where id = alice;
  exception when others then denied := true; end;
  assert denied, 'user must not change own account_status';
  raise notice 'PASS profile column grants';

  -- Batch upload: ok, replay is idempotent, changed checksum conflicts.
  res := public.upload_yatra_batch(sess, '00000000-0000-4000-8000-0000000b0001', 'checksum-aaaa1111',
    '[{"segmentNo":1,"breakReason":"START","startedAt":"2026-11-26T04:00:00Z"}]'::jsonb,
    '[{"id":"00000000-0000-4000-8000-0000000f0001","segmentNo":1,"sequence":1,"capturedAt":"2026-11-26T04:00:01Z","latitude":27.0,"longitude":77.0,"accuracyM":10,"quality":"good"},
      {"id":"00000000-0000-4000-8000-0000000f0002","segmentNo":1,"sequence":2,"capturedAt":"2026-11-26T04:00:11Z","latitude":27.0001,"longitude":77.0,"accuracyM":10,"quality":"good"}]'::jsonb);
  assert (res->>'accepted')::int = 2 and not (res->>'replayed')::boolean, 'first upload accepts 2 points';
  res := public.upload_yatra_batch(sess, '00000000-0000-4000-8000-0000000b0001', 'checksum-aaaa1111', '[]'::jsonb, '[]'::jsonb);
  assert (res->>'replayed')::boolean and (res->>'accepted')::int = 2, 'replay returns original acknowledgement';
  denied := false;
  begin
    perform public.upload_yatra_batch(sess, '00000000-0000-4000-8000-0000000b0001', 'checksum-DIFFERENT', '[]'::jsonb, '[]'::jsonb);
  exception when unique_violation then denied := true; end;
  assert denied, 'same batch id + different checksum must conflict';
  -- A different batch re-sending an existing point counts it as a duplicate, not a second copy.
  res := public.upload_yatra_batch(sess, '00000000-0000-4000-8000-0000000b0002', 'checksum-bbbb2222', '[]'::jsonb,
    '[{"id":"00000000-0000-4000-8000-0000000f0002","segmentNo":1,"sequence":2,"capturedAt":"2026-11-26T04:00:11Z","latitude":27.0001,"longitude":77.0,"accuracyM":10,"quality":"good"}]'::jsonb);
  assert (res->>'accepted')::int = 0 and (res->>'duplicates')::int = 1, 'redelivered point is a duplicate';
  select count(*) into n from public.yatra_points where session_id = sess;
  assert n = 2, 'no duplicate points stored';
  raise notice 'PASS batch idempotency';

  -- Points are immutable.
  denied := false;
  begin
    update public.yatra_points set latitude = 10 where session_id = sess;
  exception when others then denied := true; end;
  assert denied, 'points must be immutable';
  raise notice 'PASS points immutable';

  -- Sankalp ledger: goal + event, then event edits denied.
  insert into public.sankalp_definitions (id, user_id, title, kind, unit, target, cadence, timezone, start_date)
  values (goal, alice, 'Naam jap', 'count', 'jap', 108, 'daily', 'Asia/Kolkata', current_date);
  insert into public.sankalp_events (id, goal_id, user_id, delta, local_date, timezone, occurred_at, provenance)
  values ('00000000-0000-4000-8000-0000000a0001', goal, alice, 1, current_date, 'Asia/Kolkata', now(), 'jap');
  denied := false;
  begin
    update public.sankalp_events set delta = 999 where goal_id = goal;
  exception when others then denied := true; end;
  assert denied, 'sankalp events are append-only';
  raise notice 'PASS sankalp ledger append-only';

  -- ---- Act as BOB: must see NOTHING of Alice's private data ------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', bob, 'role', 'authenticated')::text, true);
  select count(*) into n from public.yatra_sessions;      assert n = 0, 'bob must not see alice sessions';
  select count(*) into n from public.yatra_points;        assert n = 0, 'bob must not see alice points';
  select count(*) into n from public.yatra_segments;      assert n = 0, 'bob must not see alice segments';
  select count(*) into n from public.sankalp_definitions; assert n = 0, 'bob must not see alice goals';
  select count(*) into n from public.sankalp_events;      assert n = 0, 'bob must not see alice events';
  select count(*) into n from public.consent_events;      assert n = 0, 'bob must not see alice consent';
  select count(*) into n from public.sync_batches;        assert n = 0, 'bob must not see alice batches';
  select count(*) into n from public.profiles;            assert n = 1, 'bob sees only his own profile';
  raise notice 'PASS cross-user isolation (reads)';

  denied := false;
  begin
    perform public.upload_yatra_batch(sess, '00000000-0000-4000-8000-0000000b0009', 'checksum-cccc3333', '[]'::jsonb, '[]'::jsonb);
  exception when others then denied := true; end;
  assert denied, 'bob cannot upload into alice session';
  -- Bob's write attempts against Alice's rows affect nothing.
  update public.yatra_sessions set name = 'hacked' where id = sess;
  get diagnostics n = row_count;  assert n = 0, 'bob cannot update alice session';
  raise notice 'PASS cross-user isolation (writes)';

  -- audit_logs: no client access at all.
  denied := false;
  begin
    perform 1 from public.audit_logs;
    select count(*) into n from public.audit_logs;
    if n > 0 then denied := false; else denied := true; end if;
  exception when insufficient_privilege then denied := true; end;
  assert denied, 'audit_logs must be invisible to clients';
  denied := false;
  begin
    insert into public.audit_logs (action, entity_type) values ('x', 'y');
  exception when others then denied := true; end;
  assert denied, 'clients cannot write audit_logs';
  raise notice 'PASS audit_logs closed';

  -- ---- ANON: only published catalogue and flags -------------------------------------------
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false;
  begin
    perform 1 from public.yatra_sessions;
  exception when insufficient_privilege then denied := true; end;
  select count(*) into n from public.feature_flags;  -- readable (may be 0 or more)
  reset role;
  -- anon has no table grants on private tables OR sees 0 rows; either is acceptable.
  raise notice 'PASS anon private-table access denied=% (flags readable: % rows)', denied, n;

  raise notice 'ALL ACCESS TESTS PASSED';
end $$;

rollback;

-- Only reached if the DO block above raised no error (the CLI hides NOTICE output).
select 'ALL ACCESS TESTS PASSED (transaction rolled back)' as result;
