"""The REAL runner against the REAL database functions (PostgreSQL). Only Supabase Storage is in memory."""
import io
import threading
import time
import uuid

import pytest
import soundfile as sf

from bhajan_worker import mode_b, runner
from bhajan_worker.audio_io import SR
from bhajan_worker.demo_vocal import synth_bhajan
from bhajan_worker.providers import Capabilities, CoverResult
from test_migrations_and_security import run


def wav(seconds=12.0):
    b = io.BytesIO()
    sf.write(b, synth_bhajan(seconds), SR, format="WAV", subtype="PCM_16")
    return b.getvalue()


class PgBackend:
    """Backend implemented on the real database (as service_role) with in-memory object storage."""

    def __init__(self, pg):
        self.pg, self.files = pg, {}
        self.fail_upload = False
        self.on_upload = None  # hook: runs right after upload, before complete (simulates cancel mid-flight)

    def rpc(self, name, payload):
        keys = list(payload)
        args = [payload[k] for k in keys]
        import json
        args = [json.dumps(a) if isinstance(a, dict) else a for a in args]
        placeholders = ", ".join(f"{k}:=%s" + ("::jsonb" if isinstance(payload[k], dict) else "") for k in keys)
        rows = run(self.pg, f"select * from public.{name}({placeholders})", args, role="service_role")
        if name == "bhajan_worker_claim":
            cols = [d for d in run(self.pg, "select column_name from information_schema.columns where table_name='bhajan_jobs' order by ordinal_position")]
            return [dict(zip([c[0] for c in cols], r)) for r in rows]
        return rows[0][0] if rows else None

    def select(self, table, params):
        flt = {k: v[3:] for k, v in params.items() if isinstance(v, str) and v.startswith("eq.")}
        where = " and ".join(f"{k} = %s" for k in flt) or "true"
        cols = params.get("select", "*")
        order = params.get("order", "created_at.desc").replace(".", " ")
        rows = run(self.pg, f"select row_to_json(t) from (select {cols} from public.{table} where {where} order by {order} limit 1) t", list(flt.values()), role="service_role")
        return [r[0] for r in rows]

    def download(self, path):
        return self.files[path]

    def upload(self, path, data, ct):
        if self.fail_upload:
            raise OSError("storage down")
        self.files[path] = data
        if self.on_upload:
            self.on_upload(path)

    def delete(self, path):
        self.files.pop(path, None)


@pytest.fixture()
def env(pg):
    uid, bh = str(uuid.uuid4()), str(uuid.uuid4())
    run(pg, "insert into auth.users (id, instance_id, aud, role, email) values (%s, gen_random_uuid(),'authenticated','authenticated',%s)", (uid, f"r{uid[:6]}@t.invalid"), fetch=False)
    run(pg, "insert into public.bhajan_allowlist (user_id) values (%s)", (uid,), fetch=False)
    run(pg, "insert into public.consent_events (id,user_id,purpose,action,notice_version,source,occurred_at) values (gen_random_uuid(),%s,'bhajan_ai','grant','v1','t',now())", (uid,), role="authenticated", uid=uid, fetch=False)
    run(pg, "insert into public.bhajans (id,user_id,title) values (%s,%s,'t')", (bh, uid), role="service_role", fetch=False)
    run(pg, "update public.bhajan_config set int_value = 1000 where key='daily_generations'", fetch=False)
    db = PgBackend(pg)
    path = f"{uid}/{bh}/source.wav"
    db.files[path] = wav()
    run(pg, "insert into public.bhajan_recordings (id,bhajan_id,user_id,storage_path,format,bytes,duration_ms) values (gen_random_uuid(),%s,%s,%s,'wav',1000,12000)", (bh, uid, path), role="service_role", fetch=False)

    def make_job(mode="own_voice", params="{}"):
        return run(pg, "select public.create_bhajan_job(%s,%s,%s::jsonb,%s)", (bh, mode, params, f"k-{uuid.uuid4().hex[:12]}"), role="authenticated", uid=uid)[0][0]

    return {"pg": pg, "db": db, "uid": uid, "bh": bh, "job": make_job, "path": path}


def row(pg, j):
    return run(pg, "select status, attempt, retry_count, actual_cost_paise, jsonb_array_length(usage), error_category from public.bhajan_jobs where id=%s", (j,), role="service_role")[0]


def test_mode_a_end_to_end_on_the_real_database(env):
    j = env["job"]()
    assert runner.run_job(j, env["db"], "own_voice") == "COMPLETED"
    st, att, _, cost, nuse, _ = row(env["pg"], j)
    assert (st, att, nuse) == ("COMPLETED", 1, 1) and cost >= 1
    out = run(env["pg"], "select storage_path, is_ai_generated, duration_ms from public.bhajan_outputs where job_id=%s", (j,), role="authenticated", uid=env["uid"])[0]
    assert out[0].endswith(f"{j}-a1.mp3") and out[1] is False and out[2] > 10000
    assert env["db"].files[out[0]][:2] in (b"\xff\xfb", b"ID") or env["db"].files[out[0]][0] == 0xFF


def test_duplicate_dispatch_runs_once(env):
    j = env["job"]()
    results = []
    ts = [threading.Thread(target=lambda: results.append(runner.run_job(j, env["db"], "own_voice"))) for _ in range(3)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert sorted(results) == ["COMPLETED", "NOT_CLAIMED", "NOT_CLAIMED"]
    assert run(env["pg"], "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 1


def test_undecodable_audio_is_permanent_no_retry(env):
    env["db"].files[env["path"]] = b"not audio at all"
    j = env["job"]()
    assert runner.run_job(j, env["db"], "own_voice") == "FAILED"
    assert row(env["pg"], j)[5] == "bad_audio" and row(env["pg"], j)[2] == 0


def test_cancel_during_inference_discards_the_output(env):
    j = env["job"]()
    env["db"].on_upload = lambda p: run(env["pg"], "select public.bhajan_cancel_job(%s)", (j,), role="authenticated", uid=env["uid"])
    assert runner.run_job(j, env["db"], "own_voice") == "CANCELLED"
    assert row(env["pg"], j)[0] == "CANCELLED"
    assert run(env["pg"], "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 0
    assert [p for p in env["db"].files if p.endswith(".mp3")] == []  # the uploaded file was removed


def test_stale_worker_is_fenced_and_cleans_up(env):
    j = env["job"]()

    def replaced(path):  # while worker 1 is between upload and publish, its lease lapses and attempt 2 takes over
        run(env["pg"], "update public.bhajan_jobs set lease_expires_at = now() - interval '1 minute' where id=%s", (j,))
        run(env["pg"], "select * from public.bhajan_worker_sweep()", role="service_role")
        run(env["pg"], "select * from public.bhajan_worker_claim(%s)", (j,), role="service_role")

    env["db"].on_upload = replaced
    assert runner.run_job(j, env["db"], "own_voice") == "STALE"
    assert row(env["pg"], j)[1] == 2  # attempt 2 owns the job now
    assert run(env["pg"], "select count(*) from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0][0] == 0
    assert [p for p in env["db"].files if p.endswith("-a1.mp3")] == []


class FlakyProvider:
    capabilities = Capabilities("fake", True, False, "unverified", ("hi",), False)

    def __init__(self, fails):
        self.fails = fails
        self.calls = 0

    def generate_cover(self, req, out_dir):
        self.calls += 1
        if self.fails > 0:
            self.fails -= 1
            from bhajan_worker.providers.acestep import AceStepError
            raise AceStepError("down")
        p = out_dir / "gen.wav"
        sf.write(p, synth_bhajan(12.0) * 0.5, SR, subtype="PCM_16")
        return CoverResult(p, "fake", "fake-1", {"task_type": "cover"}, 1.0)


def test_mode_b_needs_confirmed_lyrics_then_retries_provider_outage(env):
    j = env["job"]("ai_voice")
    assert runner.run_job(j, env["db"], "ai_voice", FlakyProvider(0)) == "FAILED"
    assert row(env["pg"], j)[5] == "no_confirmed_lyrics"
    j = env["job"]("ai_voice")
    run(env["pg"], "select public.save_bhajan_lyrics(%s,'राधे राधे','hi')", (env["bh"],), role="authenticated", uid=env["uid"])
    prov = FlakyProvider(1)
    assert runner.run_job(j, env["db"], "ai_voice", prov) == "QUEUED"          # outage: retried
    assert runner.run_job(j, env["db"], "ai_voice", prov) == "COMPLETED"       # second attempt succeeds
    st, att, retries, cost, nuse, _ = row(env["pg"], j)
    assert (att, retries, nuse) == (2, 1, 2)                                   # both attempts accounted
    out = run(env["pg"], "select is_ai_generated, lyrics_version, model_version from public.bhajan_outputs where job_id=%s", (j,), role="service_role")[0]
    assert out == (True, 1, "fake:fake-1")


def test_heartbeat_keeps_a_slow_job_alive(env):
    j = env["job"]()
    slow = threading.Event()
    env["db"].on_upload = lambda p: slow.wait(1.0)
    seen = {}

    def watcher():
        time.sleep(0.5)
        run(env["pg"], "update public.bhajan_jobs set lease_expires_at = now() + interval '1 second' where id=%s", (j,))
        time.sleep(1.2)  # heartbeats (every 0.2 s here) must have renewed it past the old expiry
        seen["swept"] = [r[0] for r in run(env["pg"], "select job_id from public.bhajan_worker_sweep()", role="service_role")]
        slow.set()

    t = threading.Thread(target=watcher)
    t.start()
    assert runner.run_job(j, env["db"], "own_voice", heartbeat_s=0.2) == "COMPLETED"
    t.join()
    assert j not in seen.get("swept", [])


def test_mode_b_refuses_too_long_recordings_before_spending_model_time(env, monkeypatch):
    run(env["pg"], "select public.save_bhajan_lyrics(%s,'राधे राधे','hi')", (env["bh"],), role="authenticated", uid=env["uid"])
    monkeypatch.setattr(mode_b, "MAX_SOURCE_S", 1.0)
    j = env["job"]("ai_voice")
    prov = FlakyProvider(0)
    assert runner.run_job(j, env["db"], "ai_voice", prov) == "FAILED"
    assert row(env["pg"], j)[5] == "too_long"
    assert prov.calls == 0                      # the model was never asked


def test_mode_b_monthly_free_credit_cap_refuses_new_work(env, monkeypatch):
    run(env["pg"], "select public.save_bhajan_lyrics(%s,'राधे राधे','hi')", (env["bh"],), role="authenticated", uid=env["uid"])
    monkeypatch.setattr(runner, "MODE_B_MONTHLY_SONGS", 0)
    j = env["job"]("ai_voice")
    prov = FlakyProvider(0)
    assert runner.run_job(j, env["db"], "ai_voice", prov) == "FAILED"
    assert row(env["pg"], j)[5] == "budget_exhausted"
    assert prov.calls == 0
