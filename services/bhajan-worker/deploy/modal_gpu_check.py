"""One-off GPU access check (NOT deployed): runs `nvidia-smi` on one L4 for a few seconds, then exits.
Cost is bounded by the 90 s timeout: at most 90 s x $0.000206/s, about $0.019 of free credit.
Run from services/bhajan-worker:  modal run deploy/modal_gpu_check.py"""
import modal

app = modal.App("mera-bhajan-gpu-check")
image = modal.Image.debian_slim(python_version="3.12")


@app.function(image=image, gpu="L4", timeout=90, max_containers=1)
def probe() -> str:
    import subprocess

    return subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader"], capture_output=True, text=True).stdout.strip()


@app.local_entrypoint()
def main():
    import time

    t = time.time()
    print("GPU:", probe.remote())
    print("seconds including cold start:", round(time.time() - t, 1))
