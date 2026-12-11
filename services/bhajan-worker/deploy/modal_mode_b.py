"""Mode B on Modal CPU (no GPU, no payment card): ACE-Step 1.5 'cover' with the language model off, scaling to zero.
Independently deployable:  modal deploy deploy/modal_mode_b.py   (run from services/bhajan-worker)

Modal secrets (never in the mobile app):
  mera-bhajan-supabase  {SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY}
  mera-bhajan-trigger   {WORKER_SECRET}    (same value as the Supabase secret MODAL_WORKER_SECRET)

Measured 2026-12-09 on this configuration (15 s recording): about 107 s to generate, 148 s for the whole job, 19 GiB peak
RAM, about $0.04 of list-price credit. Roughly 7x real time, so the app/worker refuse recordings over 75 s.

Free-credit protection (strict, in layers):
  1. CPU only: Modal refuses GPU functions without a payment method, and none is on file; this app never asks for one.
  2. max_containers=1: one job at a time, so cost cannot multiply.
  3. timeout=1800: a stuck job is killed after 30 minutes (at most about $0.32 of list-price credit).
  4. The worker refuses recordings over 75 s (`too_long`) and, once MODE_B_MONTHLY_SONGS AI songs exist in the month
     (default 60), refuses new Mode B work (`budget_exhausted`); both before any model time is spent.
  5. The server keeps `bhajan.mode_b` OFF for everyone and only the allowlisted test account can create jobs; the daily
     per-person limit applies as well.
  6. Idle cost is zero: scaledown_window=60 s.
ACE-Step runs INSIDE the container (`acestep-api` on 127.0.0.1:8001) and its log goes to a file in the container, never to
Modal's log stream, because it can echo lyrics. Nothing is exposed publicly."""
import modal

ACESTEP_COMMIT = "ca1e85fe9430179831e6bc6be790c332190a3866"  # the version that was measured

app = modal.App("mera-bhajan-mode-b")
image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "ffmpeg", "libsndfile1")
    .pip_install("uv")
    .run_commands(
        "git clone https://github.com/ACE-Step/ACE-Step-1.5 /opt/acestep",
        f"cd /opt/acestep && git checkout {ACESTEP_COMMIT} && uv sync",
    )
    .pip_install_from_requirements("requirements.txt")
    .add_local_python_source("bhajan_worker")
)
weights = modal.Volume.from_name("acestep-cpu-weights", create_if_missing=True)
supabase = modal.Secret.from_name("mera-bhajan-supabase", required_keys=["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])
trigger_secret = modal.Secret.from_name("mera-bhajan-trigger", required_keys=["WORKER_SECRET"])

_server = None


def _ensure_acestep() -> None:
    """Start the ACE-Step server once per container and wait until it answers (it loads the model on the first request)."""
    global _server
    import os
    import subprocess
    import time

    import requests

    if _server is None:
        env = dict(os.environ, ACESTEP_DEVICE="cpu", ACESTEP_INIT_LLM="false", ACESTEP_CHECKPOINTS_DIR="/ckpt")
        log = open("/tmp/acestep.log", "w")  # container-local only: may echo lyrics, so never sent to Modal's logs
        _server = subprocess.Popen(["uv", "run", "acestep-api", "--host", "127.0.0.1", "--port", "8001"], cwd="/opt/acestep", env=env, stdout=log, stderr=subprocess.STDOUT)
    for _ in range(300):
        if _server.poll() is not None:
            raise RuntimeError("ACE-Step server exited")
        try:
            if requests.get("http://127.0.0.1:8001/health", timeout=2).ok:
                return
        except requests.RequestException:
            pass
        time.sleep(2)
    raise RuntimeError("ACE-Step server did not start")


@app.function(image=image, cpu=8, memory=32768, timeout=1800, secrets=[supabase], volumes={"/ckpt": weights}, max_containers=1, scaledown_window=60)
def process(job_id: str) -> str:
    from bhajan_worker.providers.acestep import AceStepProvider
    from bhajan_worker.runner import run_job
    from bhajan_worker.supabase_backend import SupabaseBackend

    _ensure_acestep()
    try:
        return run_job(job_id, SupabaseBackend(), "ai_voice", AceStepProvider(base_url="http://127.0.0.1:8001", timeout_s=1500))
    finally:
        weights.commit()  # keeps the downloaded model for the next cold start


web_image = modal.Image.debian_slim(python_version="3.12").add_local_python_source("bhajan_worker")


@app.function(image=web_image, secrets=[trigger_secret])
@modal.asgi_app()
def trigger():
    """Authenticated start-only endpoint (bhajan_worker.trigger_asgi): nothing runs inside the request."""
    from bhajan_worker.trigger_asgi import make_trigger_app

    return make_trigger_app(lambda job_id: process.spawn(job_id).object_id)
