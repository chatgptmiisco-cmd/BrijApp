"""The Modal trigger endpoint as a plain ASGI app (standard library only, so `modal deploy` needs no local web framework).
It authenticates the caller with a shared secret (constant-time compare), validates the job id, starts the worker with
`spawn` and returns at once. It has no database access and never logs headers, bodies or secrets."""
from __future__ import annotations

import hmac
import json
import os
import re
from typing import Awaitable, Callable

UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
MAX_BODY = 4096


def make_trigger_app(spawn: Callable[[str], str]):
    """`spawn(job_id)` starts the job and returns a call id (Modal: `process.spawn(job_id).object_id`)."""

    async def reply(send, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json")]})
        await send({"type": "http.response.body", "body": data})

    async def app(scope, receive: Callable[[], Awaitable[dict]], send):
        if scope["type"] != "http":
            return
        if scope["method"] != "POST":
            return await reply(send, 405, {"error": "method_not_allowed"})
        headers = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}
        expected = os.environ.get("WORKER_SECRET", "")
        given = headers.get("x-worker-secret", "")
        if not expected or not hmac.compare_digest(given.encode(), expected.encode()):
            return await reply(send, 401, {"error": "unauthorized"})
        body = b""
        while True:
            msg = await receive()
            body += msg.get("body", b"")
            if len(body) > MAX_BODY:
                return await reply(send, 413, {"error": "too_large"})
            if not msg.get("more_body"):
                break
        try:
            job_id = str(json.loads(body or b"{}").get("job_id", ""))
        except (ValueError, AttributeError):
            return await reply(send, 400, {"error": "bad_json"})
        if not UUID_RE.match(job_id):
            return await reply(send, 400, {"error": "bad_job_id"})
        return await reply(send, 200, {"call_id": spawn(job_id)})

    return app
