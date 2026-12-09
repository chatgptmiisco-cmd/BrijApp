"""Recovery sweep scheduler: a Modal scheduled function that calls the Supabase Edge Function `bhajan-sweep` every 5 minutes.
No new infrastructure: Supabase has no pg_cron/pg_net here, and this runs only as short serverless compute.
The sweep itself lives in Supabase (SQL + Edge Function); this only rings its doorbell, authenticated by a shared secret.
Secret `mera-bhajan-sweep`: {SWEEP_URL, SWEEP_SECRET}. It holds NO database or storage credential.
  Validate once without a schedule:  modal run deploy/modal_sweep.py::sweep_once
  Start the schedule:                modal deploy deploy/modal_sweep.py
  Stop the schedule:                 modal app stop mera-bhajan-sweep
Cost: ~2 s of a 0.125-core container per run, 288 runs a day (about $0.001 a day at list price)."""
import modal

app = modal.App("mera-bhajan-sweep")
image = modal.Image.debian_slim(python_version="3.12")
sweep = modal.Secret.from_name("mera-bhajan-sweep", required_keys=["SWEEP_URL", "SWEEP_SECRET"])


def _call() -> dict:
    import json
    import os
    import urllib.error
    import urllib.request

    req = urllib.request.Request(
        os.environ["SWEEP_URL"], data=b"{}", method="POST",
        headers={"content-type": "application/json", "x-sweep-secret": os.environ["SWEEP_SECRET"]},
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return {"status": r.status, "body": json.loads(r.read() or b"{}")}
    except urllib.error.HTTPError as e:  # status only: never echo headers or bodies that could carry secrets
        return {"status": e.code}


@app.function(image=image, secrets=[sweep], cpu=0.125, memory=128, timeout=40, schedule=modal.Period(minutes=5))
def sweep_scheduled() -> dict:
    result = _call()
    print("sweep", result.get("status"), result.get("body"))
    return result


@app.function(image=image, secrets=[sweep], cpu=0.125, memory=128, timeout=40)
def sweep_once() -> dict:
    return _call()


@app.local_entrypoint()
def check():
    """`modal run deploy/modal_sweep.py` : one authenticated sweep call, prints only the HTTP status and counts."""
    print("sweep result:", sweep_once.remote())
