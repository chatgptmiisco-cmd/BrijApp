import asyncio
import json

from bhajan_worker.trigger_asgi import make_trigger_app

JOB = "33333333-3333-4333-8333-333333333333"


def call(app, method="POST", headers=None, body=b"", scope_type="http"):
    sent = []

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(m):
        sent.append(m)

    scope = {"type": scope_type, "method": method, "headers": [(k.encode(), v.encode()) for k, v in (headers or {}).items()]}
    asyncio.run(app(scope, receive, send))
    status = sent[0]["status"] if sent else None
    return status, json.loads(sent[1]["body"]) if len(sent) > 1 else None


def test_authenticated_valid_request_spawns_exactly_once(monkeypatch):
    monkeypatch.setenv("WORKER_SECRET", "s3cret-value")
    spawned = []
    app = make_trigger_app(lambda j: spawned.append(j) or "call-1")
    status, body = call(app, headers={"x-worker-secret": "s3cret-value"}, body=json.dumps({"job_id": JOB}).encode())
    assert (status, body) == (200, {"call_id": "call-1"}) and spawned == [JOB]


def test_rejects_wrong_missing_and_unset_secret_without_spawning(monkeypatch):
    spawned = []
    app = make_trigger_app(lambda j: spawned.append(j) or "x")
    monkeypatch.setenv("WORKER_SECRET", "right")
    assert call(app, headers={"x-worker-secret": "wrong"}, body=b"{}")[0] == 401
    assert call(app, body=b"{}")[0] == 401
    monkeypatch.setenv("WORKER_SECRET", "")
    assert call(app, headers={"x-worker-secret": ""}, body=b"{}")[0] == 401  # an unset secret never matches an empty header
    assert spawned == []


def test_bad_method_json_and_job_id(monkeypatch):
    monkeypatch.setenv("WORKER_SECRET", "k")
    app = make_trigger_app(lambda j: "x")
    h = {"x-worker-secret": "k"}
    assert call(app, method="GET", headers=h)[0] == 405
    assert call(app, headers=h, body=b"not json")[0] == 400
    assert call(app, headers=h, body=json.dumps({"job_id": "1; drop table"}).encode())[0] == 400
    assert call(app, headers=h, body=b"x" * 5000)[0] == 413


def test_worker_auth_headers_match_the_key_style():
    from bhajan_worker.supabase_backend import SupabaseBackend

    new = SupabaseBackend("https://x.supabase.co", "sb_secret_abc")
    assert new.h == {"apikey": "sb_secret_abc"}  # never as a Bearer token
    old = SupabaseBackend("https://x.supabase.co", "eyJ.legacy.jwt")
    assert old.h == {"apikey": "eyJ.legacy.jwt", "Authorization": "Bearer eyJ.legacy.jwt"}
