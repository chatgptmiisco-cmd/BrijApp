"""Checks (inside Modal) that the secret `mera-bhajan-supabase` really lets the worker reach Supabase. Prints HTTP codes only.
  modal run deploy/modal_check_key.py"""
import modal

app = modal.App("mera-bhajan-check")
secret = modal.Secret.from_name("mera-bhajan-supabase", required_keys=["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])


@app.function(image=modal.Image.debian_slim(python_version="3.12").pip_install("requests"), secrets=[secret], timeout=60)
def probe() -> dict:
    import os
    import requests

    from_key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    h = {"apikey": from_key} if from_key.startswith("sb_secret_") else {"apikey": from_key, "Authorization": f"Bearer {from_key}"}
    u = os.environ["SUPABASE_URL"].rstrip("/")
    return {
        "key_style": "sb_secret" if from_key.startswith("sb_secret_") else ("placeholder" if from_key.startswith("PLACEHOLDER") else "other"),
        "rest": requests.get(f"{u}/rest/v1/bhajan_allowlist?select=user_id&limit=1", headers=h, timeout=20).status_code,
        "storage_buckets": requests.get(f"{u}/storage/v1/bucket", headers=h, timeout=20).status_code,
        "rpc_worker_claim": requests.post(f"{u}/rest/v1/rpc/bhajan_worker_claim", json={"p_job": "00000000-0000-4000-8000-000000000000"}, headers=h, timeout=20).status_code,
    }


@app.local_entrypoint()
def main():
    print("probe:", probe.remote())
