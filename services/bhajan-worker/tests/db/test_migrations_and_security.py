"""Executes the REAL migrations on PostgreSQL and attacks them as ordinary users, as the worker, and as anon."""
import json
import uuid

import psycopg2
import pytest

A = "00000000-0000-4000-8000-0000000000a1"
B = "00000000-0000-4000-8000-0000000000b2"


def run(conn, sql, args=None, role="postgres", uid=None, fetch=True):
    """Run one statement as a role (anon/authenticated/service_role/postgres) with an optional JWT subject."""
    with conn.cursor() as c:
        c.execute("begin")
        try:
            c.execute(f"set local role {role}")
            if uid:
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": uid, "role": role}),))
            c.execute(sql, args)
            rows = c.fetchall() if fetch and c.description else []
            c.execute("commit")
            return rows
        except Exception:
            c.execute("rollback")
            raise


def denied(conn, sql, args=None, **kw):
    with pytest.raises(psycopg2.Error) as e:
        run(conn, sql, args, **kw)
    return e.value


@pytest.fixture(scope="module")
def world(pg):
    for uid, em in ((A, "a@test.invalid"), (B, "b@test.invalid")):
        run(pg, "insert into auth.users (id, instance_id, aud, role, email) values (%s, gen_random_uuid(), 'authenticated','authenticated', %s) on conflict do nothing", (uid, em), fetch=False)
        run(pg, "insert into public.bhajan_allowlist (user_id) values (%s) on conflict do nothing", (uid,), fetch=False)
    ba, bb = str(uuid.uuid4()), str(uuid.uuid4())
    # the Edge Function registers bhajans/recordings as service_role
    for u, b in ((A, ba), (B, bb)):
        run(pg, "insert into public.bhajans (id, user_id, title) values (%s,%s,'t')", (b, u), role="service_role", fetch=False)
        run(pg, "insert into public.bhajan_recordings (id, bhajan_id, user_id, storage_path, format, bytes, duration_ms) values (gen_random_uuid(),%s,%s,%s,'wav',1000,30000)", (b, u, f"{u}/{b}/source.wav"), role="service_role", fetch=False)
    return {"ba": ba, "bb": bb}


def test_all_migrations_applied_and_consent_purpose_extended(pg):
    rows = run(pg, "select pg_get_constraintdef(oid) from pg_constraint where conname='consent_events_purpose_check'")
    assert "bhajan_ai" in rows[0][0]
    assert run(pg, "select count(*) from public.feature_flags where key like 'bhajan.%%'")[0][0] == 3


def test_two_users_cannot_see_each_others_rows(pg, world):
    # consent + job for A
    run(pg, "insert into public.consent_events (id,user_id,purpose,action,notice_version,source,occurred_at) values (gen_random_uuid(),%s,'bhajan_ai','grant','v1','test',now())", (A,), role="authenticated", uid=A, fetch=False)
    jid = run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-aaaaaaaa')", (world["ba"],), role="authenticated", uid=A)[0][0]
    assert run(pg, "select count(*) from public.bhajans", role="authenticated", uid=B)[0][0] == 1  # only B's own
    assert run(pg, "select count(*) from public.bhajan_recordings where user_id=%s", (A,), role="authenticated", uid=B)[0][0] == 0
    assert run(pg, "select count(*) from public.bhajan_jobs where id=%s", (jid,), role="authenticated", uid=B)[0][0] == 0
    assert run(pg, "select count(*) from public.bhajan_jobs where id=%s", (jid,), role="authenticated", uid=A)[0][0] == 1
    world["job"] = jid


def test_user_cannot_cancel_or_complete_anothers_job(pg, world):
    assert run(pg, "select public.bhajan_cancel_job(%s)", (world["job"],), role="authenticated", uid=B)[0][0] is None
    assert run(pg, "select status from public.bhajan_jobs where id=%s", (world["job"],), role="service_role")[0][0] == "QUEUED"
    denied(pg, "select public.bhajan_worker_complete(%s,1,'{}'::jsonb,0)", (world["job"],), role="authenticated", uid=A)


def test_worker_functions_are_not_callable_by_users_or_anon(pg, world):
    for fn, args in (("bhajan_worker_claim(%s)", (world["job"],)), ("bhajan_worker_sweep()", None)):
        for role in ("authenticated", "anon"):
            e = denied(pg, f"select * from public.{fn}", args, role=role, uid=A if role == "authenticated" else None)
            assert "permission denied" in str(e)


def test_unauthenticated_cannot_create_jobs_or_read(pg, world):
    denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-anonanon')", (world["ba"],), role="anon")
    denied(pg, "select count(*) from public.bhajan_jobs", role="anon")


def test_no_consent_no_job(pg, world):
    e = denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-noconsent')", (world["bb"],), role="authenticated", uid=B)
    assert "consent required" in str(e)


def test_cannot_create_job_on_someone_elses_bhajan(pg, world):
    e = denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-steal001')", (world["ba"],), role="authenticated", uid=B)
    assert "not your bhajan" in str(e)


def test_direct_table_writes_by_users_are_blocked(pg, world):
    denied(pg, "insert into public.bhajan_jobs (id,bhajan_id,user_id,mode,idempotency_key) values (gen_random_uuid(),%s,%s,'own_voice','direct-insert')", (world["ba"], A), role="authenticated", uid=A)
    denied(pg, "update public.bhajan_jobs set status='COMPLETED' where id=%s", (world["job"],), role="authenticated", uid=A)
    denied(pg, "update public.bhajan_quota_usage set generations=0 where user_id=%s", (A,), role="authenticated", uid=A)
    denied(pg, "insert into public.bhajan_outputs (id,bhajan_id,job_id,user_id,mode,storage_path,duration_ms,format,is_ai_generated) values (gen_random_uuid(),%s,%s,%s,'own_voice','x',1,'mp3',false)", (world["ba"], world["job"], A), role="authenticated", uid=A)


def test_idempotent_job_creation_does_not_double_charge(pg, world):
    j2 = run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-aaaaaaaa')", (world["ba"],), role="authenticated", uid=A)[0][0]
    assert j2 == world["job"]
    assert run(pg, "select generations from public.bhajan_quota_usage where user_id=%s", (A,), role="service_role")[0][0] == 1


def test_daily_quota_is_enforced(pg, world):
    run(pg, "update public.bhajan_config set int_value = 5 where key='daily_generations'", fetch=False)
    for i in range(4):
        run(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,%s)", (world["ba"], f"key-quota-{i:03d}"), role="authenticated", uid=A)
    e = denied(pg, "select public.create_bhajan_job(%s,'own_voice','{}'::jsonb,'key-quota-over')", (world["ba"],), role="authenticated", uid=A)
    assert "daily limit" in str(e)


def test_no_stray_default_privileges_on_bhajan_tables(pg):
    """The real project grants TRUNCATE/REFERENCES/TRIGGER to API roles on new tables; the migrations must strip them."""
    rows = run(pg, """select table_name, grantee, privilege_type from information_schema.role_table_grants
                      where table_schema='public' and table_name like 'bhajan%%' and grantee in ('anon','public','authenticated','service_role')
                        and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN','DELETE')""")
    assert rows == []
    assert run(pg, "select count(*) from information_schema.role_table_grants where table_schema='public' and table_name like 'bhajan%%' and grantee='anon'")[0][0] == 0
