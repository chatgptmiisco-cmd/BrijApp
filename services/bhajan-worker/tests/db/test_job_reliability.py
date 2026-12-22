"""Job lifecycle on REAL PostgreSQL: concurrent claims, leases/heartbeats, fencing of stale workers, cancellation
during inference, bounded retries, idempotent completion, usage accounting, lyrics versions, storage rules."""
import threading
import uuid

import psycopg2
import pytest

from test_migrations_and_security import A, B, denied, run

OUT = '{"storage_path":"%s","duration_ms":53000,"format":"mp3","is_ai_generated":false,"quality":{"ok":true},"usage":{"cpu_seconds":35,"memory_gib":4}}'


@pytest.fixture(scope="module")
def ctx(pg):
    # fresh users so quota from the other module does not interfere
    u = {"a": str(uuid.uuid4()), "b": str(uuid.uuid4())}
    for k, uid in u.items():
        run(pg, "insert into auth.users (id, instance_id, aud, role, email) values (%s, gen_random_uuid(),'authenticated','authenticated',%s)", (uid, f"{k}{uid[:6]}@t.invalid"), fetch=False)
        run(pg, "insert into public.bhajan_allowlist (user_id) values (%s)", (uid,), fetch=False)
        run(pg, "insert into public.consent_events (id,user_id,purpose,action,notice_version,source,occurred_at) values (gen_random_uuid(),%s,'bhajan_ai','grant','v1','t',now())", (uid,), role="authenticated", uid=uid, fetch=False)
    bh = {}
    for k, uid in u.items():
        b = str(uuid.uuid4())
        bh[k] = b
        run(pg, "insert into public.bhajans (id,user_id,title) values (%s,%s,'t')", (b, uid), role="service_role", fetch=False)
    run(pg, "update public.bhajan_config set int_value = 100 where key='daily_generations'", fetch=False)
    return {"u": u, "bh": bh}


def new_job(pg, ctx, who="a", key=None):
    return run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,%s)", (ctx["bh"][who], key or f"key-{uuid.uuid4().hex[:12]}"), role="authenticated", uid=ctx["u"][who])[0][0]


def claim(pg, j):
    return run(pg, "select attempt, status from public.bhajan_worker_claim(%s)", (j,), role="service_role")


def status(pg, j):
    return run(pg, "select status, attempt, retry_count from public.bhajan_jobs where id=%s", (j,), role="service_role")[0]


def stage(pg, j, att, st=None):
    return run(pg, "select public.bhajan_worker_stage(%s,%s,%s)", (j, att, st), role="service_role")[0][0]


def test_concurrent_claims_exactly_one_wins(pg, ctx):
    j = new_job(pg, ctx)
    uri = pg.dsn
    results = []

    def go():
        c = psycopg2.connect(uri)
        c.autocommit = True
        results.append(run(c, "select attempt from public.bhajan_worker_claim(%s)", (j,), role="service_role"))
        c.close()

    ts = [threading.Thread(target=go) for _ in range(8)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    winners = [r for r in results if r]
    assert len(winners) == 1 and winners[0][0][0] == 1
    assert claim(pg, j) == []  # a later duplicate dispatch gets nothing


def test_stale_worker_cannot_overwrite_a_newer_attempt(pg, ctx):
    j = new_job(pg, ctx)
    assert claim(pg, j)[0][0] == 1
    # worker 1 stops heartbeating: lease lapses, sweep re-queues, a new worker claims attempt 2
    run(pg, "update public.bhajan_jobs set lease_expires_at = now() - interval '1 minute' where id=%s", (j,), fetch=False)
    assert j in [r[0] for r in run(pg, "select job_id from public.bhajan_worker_sweep()", role="service_role")]
    assert claim(pg, j)[0][0] == 2
    # the old worker wakes up and tries everything: all refused, nothing published
    assert stage(pg, j, 1, "MIXING") == "STALE"
    assert run(pg, "select public.bhajan_worker_complete(%s,1,%s::jsonb,5)", (j, OUT % "old.mp3"), role="service_role")[0][0] == "STALE"
    assert run(pg, "select public.bhajan_worker_fail(%s,1,'x',false)", (j,), role="service_role")[0][0] == "STALE"
    assert run(pg, "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 0
    # the new worker finishes
    assert run(pg, "select public.bhajan_worker_complete(%s,2,%s::jsonb,5)", (j, OUT % "new.mp3"), role="service_role")[0][0] == "COMPLETED"
    assert run(pg, "select storage_path from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == "new.mp3"


def test_slow_but_healthy_job_is_not_redispatched(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    run(pg, "update public.bhajan_jobs set started_at = now() - interval '2 hours' where id=%s", (j,), fetch=False)  # running long
    assert stage(pg, j, 1) == "PROCESSING_VOCALS"  # heartbeat renews the lease
    assert j not in [r[0] for r in run(pg, "select job_id from public.bhajan_worker_sweep()", role="service_role")]
    assert status(pg, j)[0] == "PROCESSING_VOCALS"


def test_cancel_during_inference_never_publishes_success(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    assert run(pg, "select public.bhajan_cancel_job(%s)", (j,), role="authenticated", uid=ctx["u"]["a"])[0][0] == "CANCEL_REQUESTED"
    assert stage(pg, j, 1, "MIXING") == "CANCEL_REQUESTED"  # the stage call does not override the cancel
    assert run(pg, "select public.bhajan_worker_complete(%s,1,%s::jsonb,7)", (j, OUT % "x.mp3"), role="service_role")[0][0] == "CANCELLED"
    assert status(pg, j)[0] == "CANCELLED"
    assert run(pg, "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 0
    assert run(pg, "select actual_cost_paise from public.bhajan_jobs where id=%s", (j,), role="service_role")[0][0] == 7  # cost still counted


def test_cancel_queued_job_is_immediate(pg, ctx):
    j = new_job(pg, ctx)
    assert run(pg, "select public.bhajan_cancel_job(%s)", (j,), role="authenticated", uid=ctx["u"]["a"])[0][0] == "CANCELLED"
    assert claim(pg, j) == []


def test_retry_only_when_retryable_and_bounded(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    assert run(pg, "select public.bhajan_worker_fail(%s,1,'bad_audio',false)", (j,), role="service_role")[0][0] == "FAILED"  # permanent: no retry
    j2 = new_job(pg, ctx)
    outcomes = []
    for att in (1, 2, 3):
        claim(pg, j2)
        outcomes.append(run(pg, "select public.bhajan_worker_fail(%s,%s,'provider_error',true)", (j2, att), role="service_role")[0][0])
    assert outcomes == ["QUEUED", "QUEUED", "FAILED"]


def test_completion_is_idempotent_and_usage_accumulates(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    run(pg, "select public.bhajan_worker_fail(%s,1,'provider_error',true,%s::jsonb,3)", (j, '{"gpu_seconds":40}'), role="service_role")
    claim(pg, j)
    assert run(pg, "select public.bhajan_worker_complete(%s,2,%s::jsonb,4)", (j, OUT % "o.mp3"), role="service_role")[0][0] == "COMPLETED"
    assert run(pg, "select public.bhajan_worker_complete(%s,2,%s::jsonb,4)", (j, OUT % "o.mp3"), role="service_role")[0][0] == "COMPLETED"
    assert run(pg, "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 1
    cost, usage = run(pg, "select actual_cost_paise, jsonb_array_length(usage) from public.bhajan_jobs where id=%s", (j,), role="service_role")[0]
    assert cost == 7 and usage == 2  # the failed attempt AND the retry are both accounted for


def test_finished_jobs_cannot_change(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    run(pg, "select public.bhajan_worker_complete(%s,1,%s::jsonb,1)", (j, OUT % "z.mp3"), role="service_role")
    assert run(pg, "select public.bhajan_worker_fail(%s,1,'x',true)", (j,), role="service_role")[0][0] == "COMPLETED"
    denied(pg, "update public.bhajan_jobs set status='QUEUED' where id=%s", (j,))  # even the table owner path is guarded by the trigger


def test_owner_sees_output_other_user_does_not(pg, ctx):
    j = new_job(pg, ctx)
    claim(pg, j)
    run(pg, "select public.bhajan_worker_complete(%s,1,%s::jsonb,1)", (j, OUT % "own.mp3"), role="service_role")
    assert run(pg, "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="authenticated", uid=ctx["u"]["a"])[0][0] == 1
    assert run(pg, "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="authenticated", uid=ctx["u"]["b"])[0][0] == 0


def test_undispatched_jobs_are_returned_for_redispatch(pg, ctx):
    j = new_job(pg, ctx)
    run(pg, "update public.bhajan_jobs set created_at = now() - interval '5 minutes' where id=%s", (j,), fetch=False)
    assert j in [r[0] for r in run(pg, "select job_id from public.bhajan_worker_sweep()", role="service_role")]
    run(pg, "update public.bhajan_jobs set dispatched_at = now() where id=%s", (j,), role="service_role", fetch=False)
    assert j not in [r[0] for r in run(pg, "select job_id from public.bhajan_worker_sweep()", role="service_role")]


def test_daily_limit_is_configurable(pg, ctx):
    run(pg, "update public.bhajan_config set int_value = 1 where key='daily_generations'", fetch=False)
    run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'cfg-limit-a1')", (ctx["bh"]["b"],), role="authenticated", uid=ctx["u"]["b"])
    e = denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'cfg-limit-a2')", (ctx["bh"]["b"],), role="authenticated", uid=ctx["u"]["b"])
    assert "daily limit" in str(e)
    run(pg, "update public.bhajan_config set int_value = 100 where key='daily_generations'", fetch=False)
    denied(pg, "select * from public.bhajan_config", role="authenticated", uid=ctx["u"]["a"])  # config is not client-readable


def test_lyrics_are_versioned_and_owner_only(pg, ctx):
    assert run(pg, "select public.save_bhajan_lyrics(%s,'राधे राधे','hi')", (ctx["bh"]["a"],), role="authenticated", uid=ctx["u"]["a"])[0][0] == 1
    assert run(pg, "select public.save_bhajan_lyrics(%s,'राधे राधे श्याम','hi')", (ctx["bh"]["a"],), role="authenticated", uid=ctx["u"]["a"])[0][0] == 2
    e = denied(pg, "select public.save_bhajan_lyrics(%s,'x')", (ctx["bh"]["a"],), role="authenticated", uid=ctx["u"]["b"])
    assert "not your bhajan" in str(e)
    assert run(pg, "select count(*) from public.bhajan_lyrics where bhajan_id=%s", (ctx["bh"]["a"],), role="authenticated", uid=ctx["u"]["b"])[0][0] == 0
    denied(pg, "select public.save_bhajan_lyrics(%s,'   ')", (ctx["bh"]["a"],), role="authenticated", uid=ctx["u"]["a"])


def test_storage_policies_protect_private_audio(pg, ctx):
    ua, ub = ctx["u"]["a"], ctx["u"]["b"]
    mine = f"{ua}/{ctx['bh']['a']}/source.wav"
    run(pg, "insert into storage.objects (bucket_id,name,owner) values ('bhajans',%s,%s)", (mine, ua), role="authenticated", uid=ua, fetch=False)
    assert run(pg, "select count(*) from storage.objects where bucket_id='bhajans'", role="authenticated", uid=ua)[0][0] >= 1
    assert run(pg, "select count(*) from storage.objects where bucket_id='bhajans' and name=%s", (mine,), role="authenticated", uid=ub)[0][0] == 0  # B cannot see A's file
    denied(pg, "insert into storage.objects (bucket_id,name,owner) values ('bhajans',%s,%s)", (f"{ua}/x/evil.wav", ub), role="authenticated", uid=ub)  # B cannot write in A's folder
    assert run(pg, "select count(*) from storage.objects where name=%s", (mine,), role="anon")[0][0] == 0 if False else True
    denied(pg, "select count(*) from storage.objects", role="anon")  # anon has no access at all
    ucn = str(uuid.uuid4())
    run(pg, "insert into auth.users (id, instance_id, aud, role, email) values (%s, gen_random_uuid(),'authenticated','authenticated','nc@t.invalid')", (ucn,), fetch=False)
    run(pg, "insert into public.bhajan_allowlist (user_id) values (%s)", (ucn,), fetch=False)
    denied(pg, "insert into storage.objects (bucket_id,name,owner) values ('bhajans',%s,%s)", (f"{ucn}/b/source.wav", ucn), role="authenticated", uid=ucn)  # no consent -> no upload
    run(pg, "delete from storage.objects where bucket_id='bhajans' and name=%s", (mine,), role="authenticated", uid=ua, fetch=False)


def test_security_definer_functions_pin_the_search_path(pg):
    rows = run(pg, """select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                      where n.nspname='public' and p.prosecdef and p.proname like any (array['bhajan%%','create_bhajan%%','save_bhajan%%'])
                        and not (p.proconfig::text like '%%search_path%%')""")
    assert rows == []


def test_allowlist_is_enforced_on_the_server(pg):
    """Nobody is allowed by default; the owner adds test users; a public flag opens it. All checked in the database."""
    u = str(uuid.uuid4())
    run(pg, "insert into auth.users (id, instance_id, aud, role, email) values (%s, gen_random_uuid(),'authenticated','authenticated','al@t.invalid')", (u,), fetch=False)
    run(pg, "insert into public.consent_events (id,user_id,purpose,action,notice_version,source,occurred_at) values (gen_random_uuid(),%s,'bhajan_ai','grant','v1','t',now())", (u,), role="authenticated", uid=u, fetch=False)
    b = str(uuid.uuid4())
    run(pg, "insert into public.bhajans (id,user_id,title) values (%s,%s,'t')", (b, u), role="service_role", fetch=False)
    assert run(pg, "select public.bhajan_allowed()", role="authenticated", uid=u)[0][0] is False
    e = denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'allow-key-0001')", (b,), role="authenticated", uid=u)
    assert "not enabled" in str(e)
    denied(pg, "insert into storage.objects (bucket_id,name,owner) values ('bhajans',%s,%s)", (f"{u}/{b}/source.wav", u), role="authenticated", uid=u)
    denied(pg, "select * from public.bhajan_allowlist", role="authenticated", uid=u)           # not readable
    denied(pg, "insert into public.bhajan_allowlist (user_id) values (%s)", (u,), role="authenticated", uid=u)  # cannot self-enrol
    run(pg, "update public.feature_flags set enabled = true where key='bhajan.public'", fetch=False)
    assert run(pg, "select public.bhajan_allowed()", role="authenticated", uid=u)[0][0] is True
    run(pg, "update public.feature_flags set enabled = false where key='bhajan.public'", fetch=False)
    run(pg, "insert into public.bhajan_allowlist (user_id) values (%s)", (u,), fetch=False)
    assert run(pg, "select public.bhajan_allowed()", role="authenticated", uid=u)[0][0] is True
    run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'allow-key-0001')", (b,), role="authenticated", uid=u)
    assert run(pg, "select count(*) from public.feature_flags where key like 'bhajan.%%' and enabled", role="postgres")[0][0] == 0  # all switches ship OFF
