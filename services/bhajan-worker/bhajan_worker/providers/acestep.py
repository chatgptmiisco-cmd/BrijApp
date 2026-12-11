"""ACE-Step 1.5 adapter (REST server: `uv run acestep-api`, default port 8001; MIT code and weights).

STATUS: executed against the real ACE-Step 1.5 server on Modal CPU on 2026-12-09 (see docs/MERA_BHAJAN_MODE_B_REPORT.md):
POST /release_task, POST /query_result and GET /v1/audio worked as documented, so request and result handling are verified.
Musical quality is NOT verified by any test; only listening can do that."""
from __future__ import annotations

import json
import os
import time
import uuid
from pathlib import Path
from urllib.parse import quote

import requests

from . import Capabilities, CoverRequest, CoverResult


class AceStepError(RuntimeError):
    pass


class AceStepProvider:
    capabilities = Capabilities(
        name="acestep-1.5",
        cover=True,
        keeps_source_vocal=False,
        melody_fidelity="unverified",
        languages=("hi", "en", "gu"),  # Hindi is named by the project's guide; Gujarati/Braj quality is unknown
        verified_by_execution=True,
    )

    def __init__(self, base_url: str | None = None, api_key: str | None = None, model: str = "acestep-v15-turbo", timeout_s: int = 900):
        self.base = (base_url or os.environ.get("ACESTEP_URL", "")).rstrip("/")
        if not self.base:
            raise AceStepError("ACESTEP_URL is not set: no ACE-Step server is configured")
        self.key = api_key or os.environ.get("ACESTEP_API_KEY")
        self.model = model
        self.timeout_s = timeout_s

    def _h(self) -> dict:
        return {"Authorization": f"Bearer {self.key}"} if self.key else {}

    def generate_cover(self, req: CoverRequest, out_dir: Path) -> CoverResult:
        out_dir.mkdir(parents=True, exist_ok=True)
        t0 = time.time()
        settings = {
            "task_type": "cover",
            "caption": req.caption[:512],
            "lyrics": req.lyrics[:4096],
            "vocal_language": req.language,
            "audio_duration": req.duration_s,
            "audio_cover_strength": req.cover_strength,
            "model": self.model,
            "batch_size": 1,                # one song: the server default of 2 would double the GPU time
            "audio_format": "wav",          # lossless in, the worker encodes the final MP3 once
            "use_random_seed": "true" if req.seed is None else "false",
        }
        if req.seed is not None:
            settings["seed"] = req.seed
        if req.steps:
            settings["inference_steps"] = int(req.steps)
        elif "turbo" in self.model:
            settings["inference_steps"] = 8  # the turbo checkpoint is built for 8 steps
        with req.source_audio.open("rb") as f:
            r = requests.post(f"{self.base}/release_task", data={k: str(v) for k, v in settings.items()}, files={"src_audio": f}, headers=self._h(), timeout=120)
        if r.status_code != 200:
            raise AceStepError(f"release_task failed: HTTP {r.status_code}")
        task_id = _find(r.json(), "task_id")
        if not task_id:
            raise AceStepError("server did not return a task id")
        deadline = time.time() + self.timeout_s
        while time.time() < deadline:
            q = requests.post(f"{self.base}/query_result", json={"task_id_list": [task_id]}, headers=self._h(), timeout=60)
            state, file = parse_query_result(q.json())
            if state == "failed":
                raise AceStepError("generation failed on the server")
            if state == "done":
                url = f"{self.base}{file}" if file.startswith("/") else f"{self.base}/v1/audio?path={quote(file, safe='')}"
                a = requests.get(url, headers=self._h(), timeout=300)
                a.raise_for_status()
                out = out_dir / f"acestep-{uuid.uuid4().hex[:8]}.audio"
                out.write_bytes(a.content)
                return CoverResult(out, "acestep-1.5", self.model, settings, time.time() - t0)
            time.sleep(3)
        raise AceStepError("generation timed out")


def parse_query_result(body: dict) -> tuple[str, str]:
    """('running'|'done'|'failed', audio file reference). Shape per API.md: data[0] = {status: 0|1|2, result: '<json>'}."""
    items = body.get("data") if isinstance(body, dict) else None
    if not items:
        return "running", ""
    item = items[0]
    status = item.get("status")
    if status == 2:
        return "failed", ""
    if status != 1:
        return "running", ""
    result = item.get("result")
    if isinstance(result, str):
        try:
            result = json.loads(result)
        except ValueError as e:
            raise AceStepError("unreadable result from the server") from e
    first = result[0] if isinstance(result, list) and result else result
    file = first.get("file") if isinstance(first, dict) else None
    if not isinstance(file, str) or not file:
        raise AceStepError("the server finished but returned no audio file")
    return "done", file


def _find(obj, key):
    """First value for `key` anywhere in a nested JSON value (the server nests results in data/result lists)."""
    if isinstance(obj, dict):
        if key in obj:
            return obj[key]
        for v in obj.values():
            r = _find(v, key)
            if r is not None:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = _find(v, key)
            if r is not None:
                return r
    elif isinstance(obj, str) and obj.startswith("{"):
        try:
            return _find(json.loads(obj), key)
        except ValueError:
            return None
    return None


def _find_audio_path(obj):
    for k in ("file", "audio_path", "path"):
        v = _find(obj, k)
        if isinstance(v, str) and v:
            return v
    return None
