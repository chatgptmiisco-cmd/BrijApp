"""MEASUREMENT ONLY (never deployed): can ACE-Step 1.5 run Mode B on Modal's CPU, using free credit only (no GPU, no card)?

Starts the real `acestep-api` server on CPU (ACESTEP_DEVICE=cpu, language model off), sends ONE short cover request through
our real adapter (bhajan_worker.providers.acestep), and reports model-load time, generation time and peak RAM.

Run from services/bhajan-worker:   modal run deploy/modal_acestep_cpu_probe.py --source <audio file> --lyrics "<text>"
Cost is capped by timeout=2400: 8 cores + 32 GiB for at most 40 minutes is about $0.42 of free credit at Modal's CPU rates
($0.0473/core/h, $0.008/GiB/h). Nothing is stored except the model cache in the Modal Volume `acestep-cpu-weights`
(delete it with `modal volume delete acestep-cpu-weights`). No Supabase key is used."""
import modal

ACESTEP_COMMIT = "ca1e85fe9430179831e6bc6be790c332190a3866"  # pinned so the measurement is reproducible

app = modal.App("mera-bhajan-acestep-cpu-probe")
image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "ffmpeg", "libsndfile1")
    .pip_install("uv", "requests", "psutil")
    .run_commands(
        "git clone https://github.com/ACE-Step/ACE-Step-1.5 /opt/acestep",
        f"cd /opt/acestep && git checkout {ACESTEP_COMMIT} && uv sync",
    )
    .add_local_python_source("bhajan_worker")
)
weights = modal.Volume.from_name("acestep-cpu-weights", create_if_missing=True)


@app.function(image=image, cpu=8, memory=32768, timeout=2400, max_containers=1, volumes={"/ckpt": weights})
def probe(wav: bytes, caption: str, lyrics: str, language: str, duration_s: float, strength: float, steps_note: str) -> dict:
    import os
    import subprocess
    import threading
    import time
    from pathlib import Path

    import psutil
    import requests

    from bhajan_worker.providers import CoverRequest
    from bhajan_worker.providers.acestep import AceStepProvider

    env = dict(os.environ, ACESTEP_DEVICE="cpu", ACESTEP_INIT_LLM="false", ACESTEP_CHECKPOINTS_DIR="/ckpt")
    log_path = Path("/tmp/acestep.log")
    t_start = time.time()
    server = subprocess.Popen(
        ["uv", "run", "acestep-api", "--host", "127.0.0.1", "--port", "8001"], cwd="/opt/acestep", env=env,
        stdout=log_path.open("w"), stderr=subprocess.STDOUT,
    )
    peak = {"rss_gb": 0.0}
    stop = threading.Event()

    def sample() -> None:
        while not stop.is_set():
            try:
                p = psutil.Process(server.pid)
                total = sum(c.memory_info().rss for c in [p, *p.children(recursive=True)])
                peak["rss_gb"] = max(peak["rss_gb"], total / 2**30)
            except psutil.Error:
                pass
            time.sleep(1.5)

    threading.Thread(target=sample, daemon=True).start()
    report: dict = {"device": "cpu", "lm": "off", "cpu_cores": 8, "memory_gib": 32, "acestep_commit": ACESTEP_COMMIT, "steps_note": steps_note}

    def tail() -> str:
        return log_path.read_text(errors="replace")[-3500:]

    try:
        ready = False
        while time.time() - t_start < 1500:
            if server.poll() is not None:
                break
            try:
                if requests.get("http://127.0.0.1:8001/health", timeout=3).ok:
                    ready = True
                    break
            except requests.RequestException:
                pass
            time.sleep(3)
        report["server_ready_seconds"] = round(time.time() - t_start, 1)  # includes the one-off weights download on a first run
        report["peak_ram_gb_after_load"] = round(peak["rss_gb"], 2)
        if not ready:
            report["error"] = "server did not become ready"
            report["server_log_tail"] = tail()
            return report
        weights.commit()
        src = Path("/tmp/src.wav")
        src.write_bytes(wav)
        t_gen = time.time()
        try:
            res = AceStepProvider(base_url="http://127.0.0.1:8001", timeout_s=1500).generate_cover(
                CoverRequest(src, caption, lyrics, language, duration_s, strength, 7), Path("/tmp/out"))
            report["generation_seconds"] = round(time.time() - t_gen, 1)
            report["adapter_settings"] = res.settings
            report["output_bytes"] = res.audio_path.stat().st_size
            report["_audio"] = res.audio_path.read_bytes()
        except Exception as e:  # report the type and the server's own log, never the audio
            report["generation_seconds_until_error"] = round(time.time() - t_gen, 1)
            report["error"] = f"{type(e).__name__}: {str(e)[:300]}"
            report["server_log_tail"] = tail()
        report["peak_ram_gb"] = round(peak["rss_gb"], 2)
        return report
    finally:
        stop.set()
        server.terminate()


@app.local_entrypoint()
def main(source: str, lyrics: str, out: str = "C:/Users/HP/mera-bhajan-listen/modeB_cpu_test.wav", seconds: float = 15.0, strength: float = 0.8, caption: str = "soft gentle devotional voice, traditional Braj bhajan with harmonium and tanpura. Use the supplied lyrics exactly, with no substitutions."):
    import json
    import tempfile
    import time
    from pathlib import Path

    from bhajan_worker.audio_io import SR, load_mono, write_wav

    y = load_mono(source)[: int(seconds * SR)]
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / "src.wav"
        write_wav(wav_path, y)
        wav = wav_path.read_bytes()
    t = time.time()
    r = probe.remote(wav, caption, lyrics, "hi", len(y) / SR, strength, "default turbo steps (8) via our adapter")
    audio = r.pop("_audio", None)
    r["total_wall_seconds_including_container_start"] = round(time.time() - t, 1)
    if audio:
        Path(out).write_bytes(audio)
        r["saved_to"] = out
    print(json.dumps(r, indent=1, ensure_ascii=False))
