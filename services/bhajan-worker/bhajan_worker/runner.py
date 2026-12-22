"""Executes ONE Mera Bhajan job attempt: claim (atomic, numbered attempt + lease) -> download -> process ->
validate -> upload -> complete/fail. Used unchanged by the Modal functions (production) and by
`python -m bhajan_worker.cli run-job` (local debugging).

Safety properties (all enforced by SQL functions, tested on real PostgreSQL in tests/db):
- duplicate dispatch does nothing (the claim is one atomic UPDATE);
- every call after the claim carries the attempt number, so a replaced (stale) worker is refused and cannot
  overwrite a newer attempt; the output path includes the attempt so files never collide either;
- a heartbeat thread renews the lease while a slow job runs, so a healthy job is not given to a second worker;
- a cancel during inference ends CANCELLED, no output row is created and the uploaded file is deleted.
Audio, lyrics and file names are never logged; only job ids, stage names and error categories are."""
from __future__ import annotations

import logging
import math
import os
import tempfile
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

from . import mode_a, mode_b, validate
from .audio_io import SR, AudioError, load_mono, write_mp3
from .providers.acestep import AceStepError, AceStepProvider
from .styles import get_style
from .supabase_backend import Backend

log = logging.getLogger("bhajan_worker")
_PROCESS_START = time.time()
HEARTBEAT_S = 60

# Modal list prices read 2026-12-09, USD per second; INR rate assumed 85. GROSS estimates at list price, not invoices:
# free credits and the billed amount are separate facts that only Modal's billing data can give.
USD_INR = 85
CPU_PER_S = 2 * 0.0000131 + 4 * 0.00000222   # 2 cores, 4 GiB
# Mode B runs ACE-Step on Modal CPU (no GPU, no payment card): 8 cores and 32 GiB, measured peak RAM 19 GiB.
MODE_B_CPU_PER_S = 8 * 0.0000131 + 32 * 0.00000222
MODE_B_RESOURCE = "cpu_8core_32gib"
# Free-credit protection for Mode B. A finished AI song costs roughly $0.04 (15 s) to $0.4 (75 s) of list-price credit.
# The worker refuses new Mode B work once this many AI songs exist in the calendar month (counted from bhajan_outputs, which the
# worker may read). Set MODE_B_MONTHLY_SONGS in the Modal secret to change it; 0 refuses everything.
MODE_B_MONTHLY_SONGS = int(os.environ.get("MODE_B_MONTHLY_SONGS", "60"))


def estimate_cost_paise(mode: str, seconds: float) -> int:
    per_s = MODE_B_CPU_PER_S if mode == "ai_voice" else CPU_PER_S
    return int(math.ceil(per_s * seconds * USD_INR * 100))


def mode_b_budget_ok(db: Backend, cap: int | None = None) -> bool:
    cap = MODE_B_MONTHLY_SONGS if cap is None else cap
    if cap <= 0:
        return False
    start = datetime.now(timezone.utc).strftime("%Y-%m-01T00:00:00Z")
    rows = db.select("bhajan_outputs", {"is_ai_generated": "eq.true", "created_at": f"gte.{start}", "select": "id", "limit": str(cap)}) or []
    return len(rows) < cap


class Cancelled(Exception):
    pass


class Stale(Exception):
    """This attempt was replaced by a newer one; stop without touching anything."""


class _Heartbeat(threading.Thread):
    def __init__(self, db: Backend, job_id: str, attempt: int, every: float):
        super().__init__(daemon=True)
        self.db, self.job_id, self.attempt, self.every = db, job_id, attempt, every
        self.stop_flag = threading.Event()
        self.state = "OK"

    def run(self) -> None:
        while not self.stop_flag.wait(self.every):
            try:
                cur = self.db.rpc("bhajan_worker_stage", {"p_job": self.job_id, "p_attempt": self.attempt, "p_status": None})
                if cur in ("STALE", "CANCEL_REQUESTED", "CANCELLED", "FAILED", "COMPLETED"):
                    self.state = cur
            except Exception:  # a missed heartbeat is retried next tick; the lease is 5 minutes
                log.warning("heartbeat failed for job %s", self.job_id)


def run_job(job_id: str, db: Backend, expected_mode: str, provider: AceStepProvider | None = None, heartbeat_s: float = HEARTBEAT_S) -> str:
    """Returns the final status ('COMPLETED', 'FAILED', 'QUEUED' (will retry), 'CANCELLED'), 'STALE' or 'NOT_CLAIMED'."""
    t0 = time.time()
    claimed = db.rpc("bhajan_worker_claim", {"p_job": job_id}) or []
    if not claimed:
        log.info("job %s not claimed (already taken, cancelled or finished)", job_id)
        return "NOT_CLAIMED"
    job = claimed[0]
    attempt = int(job["attempt"])
    container_age = round(t0 - _PROCESS_START, 1)
    hb = _Heartbeat(db, job_id, attempt, heartbeat_s)
    hb.start()
    uploaded: str | None = None

    def check(status: str | None) -> None:
        if status == "STALE" or hb.state == "STALE":
            raise Stale()
        if status == "CANCEL_REQUESTED" or hb.state in ("CANCEL_REQUESTED", "CANCELLED"):
            raise Cancelled()

    def stage(name: str) -> None:
        check(db.rpc("bhajan_worker_stage", {"p_job": job_id, "p_attempt": attempt, "p_status": name}))

    def usage(extra: dict | None = None) -> tuple[dict, int]:
        secs = time.time() - t0
        gross = estimate_cost_paise(job["mode"], secs)
        return {"resource": MODE_B_RESOURCE if job["mode"] == "ai_voice" else "cpu_2core_4gib", "wall_seconds": round(secs, 1),
                "container_age_s_at_start": container_age, "attempt": attempt, "estimated_gross_cost_paise": gross,
                "basis": "list price estimate, not billed amount", **(extra or {})}, gross

    def fail(category: str, retryable: bool) -> str:
        u, gross = usage()
        return db.rpc("bhajan_worker_fail", {"p_job": job_id, "p_attempt": attempt, "p_category": category, "p_retryable": retryable, "p_usage": u, "p_cost_paise": gross})

    try:
        if job["mode"] != expected_mode:
            return fail("wrong_worker", False)
        rec = (db.select("bhajan_recordings", {"bhajan_id": f"eq.{job['bhajan_id']}", "order": "created_at.desc", "limit": "1", "select": "storage_path,format"}) or [None])[0]
        if not rec:
            return fail("no_recording", False)

        params = job.get("parameters") or {}
        style = get_style(params.get("style", "braj"))
        with tempfile.TemporaryDirectory(prefix="bhajan-job-") as tmp:
            src = Path(tmp) / f"source.{rec['format']}"
            src.write_bytes(db.download(rec["storage_path"]))
            source = load_mono(src)  # decodes by content; rejects bad / too short / too long audio
            if job["mode"] == "ai_voice":
                if len(source) / SR > mode_b.MAX_SOURCE_S:
                    return fail("too_long", False)       # refused before any model time is spent
                if not mode_b_budget_ok(db):
                    return fail("budget_exhausted", False)
            out_mp3 = Path(tmp) / "out.mp3"
            lyrics_version = None

            if job["mode"] == "own_voice":
                stage("PROCESSING_VOCALS")
                inst = tuple(params["instruments"]) if params.get("instruments") else None
                res = mode_a.run(source, style, inst, params.get("enhancement", "balanced"), tonic_note=params.get("tonic"), tune=float(params.get("tune", 0.0)))
                stage("VALIDATING")
                quality = validate.check_output(res.audio, res.vocal_only, res.accompaniment)
                audio, ai, model = res.audio, False, "bhajan-hybrid-0.2-stereo"
            else:
                row = (db.select("bhajan_lyrics", {"bhajan_id": f"eq.{job['bhajan_id']}", "kind": "eq.user", "order": "version.desc", "limit": "1", "select": "body,version,language"}) or [None])[0]
                if not row or not row["body"].strip():
                    return fail("no_confirmed_lyrics", False)
                lyrics_version = row["version"]
                stage("GENERATING_AI_VOCALS")
                prov = provider or AceStepProvider()
                res_b = mode_b.run(src, row["body"], style, prov, params.get("voice", "soft"), row.get("language") or "hi", float(params.get("strength", 0.8)), Path(tmp), params.get("seed"), tuple(params["instruments"]) if params.get("instruments") else None, params.get("steps"))
                stage("VALIDATING")
                quality = validate.check_output(res_b.audio)
                audio, ai, model = res_b.audio, True, f"{res_b.report['provider']}:{res_b.report['model']}"

            if not quality["ok"]:
                return fail("output_invalid", False)
            stage("MASTERING")
            write_mp3(out_mp3, audio)
            path = f"{job['user_id']}/{job['bhajan_id']}/{job_id}-a{attempt}.mp3"
            db.upload(path, out_mp3.read_bytes(), "audio/mpeg")
            uploaded = path
            check(None)

        u, gross = usage()
        final = db.rpc("bhajan_worker_complete", {
            "p_job": job_id, "p_attempt": attempt,
            "p_output": {"storage_path": path, "duration_ms": int(len(audio) / SR * 1000), "format": "mp3", "is_ai_generated": ai,
                         "lyrics_version": lyrics_version, "model_version": model, "quality": quality, "usage": u},
            "p_cost_paise": gross,
        })
        if final != "COMPLETED":  # cancelled during inference, or replaced: the result must not stay in storage
            _discard(db, uploaded)
        return final
    except Stale:
        _discard(db, uploaded)
        return "STALE"
    except Cancelled:
        _discard(db, uploaded)
        return fail("cancelled", False)
    except AudioError:
        return fail("bad_audio", False)
    except ValueError:
        return fail("invalid_request", False)
    except (AceStepError, requests.RequestException):
        return fail("provider_error", True)
    except Exception as e:  # noqa: BLE001  unexpected: retried, bounded by the SQL retry limit
        # Only the exception TYPE is logged: messages and tracebacks can carry storage paths, URLs or response bodies.
        log.error("job %s crashed: %s", job_id, type(e).__name__)
        return fail("internal", True)
    finally:
        hb.stop_flag.set()


def _discard(db: Backend, path: str | None) -> None:
    if path:
        try:
            db.delete(path)
        except Exception:  # noqa: BLE001
            log.warning("could not delete a discarded output (the sweep of orphan files is a TODO)")
