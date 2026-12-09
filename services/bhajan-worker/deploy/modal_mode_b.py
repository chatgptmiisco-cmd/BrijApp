"""Mode B on Modal: ACE-Step 1.5 on one L4 GPU, scales to zero. Independently deployable:  modal deploy services/bhajan-worker/deploy/modal_mode_b.py
Run from services/bhajan-worker. Modal secrets (never in the mobile app):
  mera-bhajan-supabase  {SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY}
  mera-bhajan-trigger   {WORKER_SECRET}    (same value as the Supabase secret MODAL_WORKER_SECRET)
  Optional Modal Volume `acestep-weights` caches model weights between cold starts.
ACE-Step runs INSIDE the GPU container (`acestep-api` on 127.0.0.1:8001); nothing is exposed publicly.
STATUS: NOT deployed yet (needs the Modal secrets). The job code it calls (bhajan_worker.runner) is tested against a real
PostgreSQL in tests/db/test_runner_db.py; the trigger is tested in tests/test_trigger.py."""
import modal

app = modal.App("mera-bhajan-mode-b")
image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "ffmpeg", "libsndfile1")
    .pip_install("uv")
    .run_commands("git clone https://github.com/ACE-Step/ACE-Step-1.5 /opt/acestep", "cd /opt/acestep && uv sync")
    .pip_install_from_requirements("requirements.txt")
    .add_local_python_source("bhajan_worker")
)
weights = modal.Volume.from_name("acestep-weights", create_if_missing=True)
supabase = modal.Secret.from_name("mera-bhajan-supabase", required_keys=["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])
trigger_secret = modal.Secret.from_name("mera-bhajan-trigger", required_keys=["WORKER_SECRET"])


_server = None


def _ensure_acestep() -> None:
    """Start the ACE-Step REST server once per container and wait until it answers."""
    global _server
    import subprocess
    import time

    import requests

    if _server is None:
        _server = subprocess.Popen("cd /opt/acestep && uv run acestep-api --host 127.0.0.1 --port 8001", shell=True)
    for _ in range(300):
        try:
            if requests.get("http://127.0.0.1:8001/health", timeout=2).ok:
                return
        except requests.RequestException:
            pass
        time.sleep(2)
    raise RuntimeError("ACE-Step server did not start")


@app.function(image=image, gpu="L4", timeout=1800, secrets=[supabase], volumes={"/root/.cache": weights}, max_containers=2, scaledown_window=60)
def process(job_id: str) -> str:
    from bhajan_worker.providers.acestep import AceStepProvider
    from bhajan_worker.runner import run_job
    from bhajan_worker.supabase_backend import SupabaseBackend

    _ensure_acestep()
    return run_job(job_id, SupabaseBackend(), "ai_voice", AceStepProvider(base_url="http://127.0.0.1:8001"))


web_image = modal.Image.debian_slim(python_version="3.12").add_local_python_source("bhajan_worker")


@app.function(image=web_image, secrets=[trigger_secret])
@modal.asgi_app()
def trigger():
    """Authenticated start-only endpoint (bhajan_worker.trigger_asgi): nothing runs inside the request."""
    from bhajan_worker.trigger_asgi import make_trigger_app

    return make_trigger_app(lambda job_id: process.spawn(job_id).object_id)
