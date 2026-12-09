"""Mode A on Modal: CPU only, scales to zero. Independently deployable:  modal deploy services/bhajan-worker/deploy/modal_mode_a.py
Run from services/bhajan-worker. Modal secrets (never in the mobile app):
  mera-bhajan-supabase  {SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY}
  mera-bhajan-trigger   {WORKER_SECRET}    (same value as the Supabase secret MODAL_WORKER_SECRET)

STATUS: NOT deployed yet (needs the Modal secrets). The job code it calls (bhajan_worker.runner) is tested against a real
PostgreSQL in tests/db/test_runner_db.py; the trigger is tested in tests/test_trigger.py."""
import modal

app = modal.App("mera-bhajan-mode-a")
image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libsndfile1")
    .pip_install_from_requirements("requirements.txt")
    .add_local_python_source("bhajan_worker")
)
supabase = modal.Secret.from_name("mera-bhajan-supabase", required_keys=["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])
trigger_secret = modal.Secret.from_name("mera-bhajan-trigger", required_keys=["WORKER_SECRET"])


@app.function(image=image, cpu=2.0, memory=4096, timeout=900, secrets=[supabase], max_containers=5)
def process(job_id: str) -> str:
    from bhajan_worker.runner import run_job
    from bhajan_worker.supabase_backend import SupabaseBackend

    return run_job(job_id, SupabaseBackend(), "own_voice")


web_image = modal.Image.debian_slim(python_version="3.12").add_local_python_source("bhajan_worker")


@app.function(image=web_image, secrets=[trigger_secret])
@modal.asgi_app()
def trigger():
    """Authenticated start-only endpoint (bhajan_worker.trigger_asgi): nothing runs inside the request."""
    from bhajan_worker.trigger_asgi import make_trigger_app

    return make_trigger_app(lambda job_id: process.spawn(job_id).object_id)
