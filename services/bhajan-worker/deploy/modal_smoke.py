"""Smoke test on Modal with NO Supabase and no secrets: builds the Mode A CPU image, runs the pipeline on the
SYNTHETIC demo voice inside Modal, and returns the report + the MP3 bytes.  modal run deploy/modal_smoke.py"""
import modal

app = modal.App("mera-bhajan-smoke")
image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libsndfile1")
    .pip_install_from_requirements("requirements.txt")
    .add_local_python_source("bhajan_worker")
)


@app.function(image=image, cpu=2.0, memory=4096, timeout=600)
def run_mode_a() -> dict:
    import tempfile
    import time
    from pathlib import Path

    from bhajan_worker import mode_a, validate
    from bhajan_worker.audio_io import write_mp3
    from bhajan_worker.demo_vocal import synth_bhajan
    from bhajan_worker.styles import get_style

    t0 = time.time()
    y = synth_bhajan(40.0)
    res = mode_a.run(y, get_style("braj"), tonic_note="D")
    chk = validate.check_output(res.audio, res.vocal_only, res.accompaniment)
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "o.mp3"
        write_mp3(p, res.audio)
        mp3 = p.read_bytes()
    return {"seconds": round(time.time() - t0, 1), "checks": chk, "mp3_bytes": len(mp3), "mp3": mp3}


@app.local_entrypoint()
def main():
    r = run_mode_a.remote()
    mp3 = r.pop("mp3")
    open("out/modal-mode-a.mp3", "wb").write(mp3)
    print(r)
