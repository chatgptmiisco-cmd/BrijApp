"""Kokoro-82M (hexgrad, Apache-2.0 weights) Hindi voices -> per-phrase WAVs for assemble.py.
Pinned: hexgrad/Kokoro-82M revision f3ff3571791e39611d31c381e3a41a3af07b4987, kokoro==0.9.4, misaki==0.9.4 (see requirements-kokoro-venv.txt).
Weights are pre-downloaded (snapshot_download, revision pinned, only config.json, kokoro-v1_0.pth, voices/hf_alpha|hf_beta|hm_omega|hm_psi.pt).
Run (scrubbed env, not elevated, offline):
  env -i SYSTEMROOT=... TEMP=C:/bhakti-ml/run TMP=C:/bhakti-ml/run HF_HOME=C:/bhakti-ml/hf PATH=/c/Windows/System32 ... C:/bhakti-ml/venv-kokoro/Scripts/python.exe -E run_kokoro.py
Then: python assemble.py kokoro-hi-hf_alpha ; python assemble.py kokoro-hi-hm_omega ; python make_player.py
Plain Hindi-phonology read of Sanskrit text: NOT Vedic chanting, no svara."""
import json, os, sys, time
os.environ.setdefault("HF_HOME", "C:/bhakti-ml/hf"); os.environ["HF_HUB_OFFLINE"] = "1"; sys.stdout.reconfigure(encoding="utf-8")
# Defence in depth (NOT a sandbox): any attempt to open a network connection from Python raises.
import socket
def _blocked(*a, **k): raise RuntimeError("network access blocked by run_kokoro.py")
socket.socket.connect = _blocked; socket.create_connection = _blocked
import numpy as np, soundfile as sf
from kokoro import KPipeline
H = os.path.dirname(os.path.abspath(__file__)); texts = json.load(open(os.path.join(H, "texts.json"), encoding="utf-8"))
COMPS = sys.argv[1].split(",") if len(sys.argv) > 1 else ["radhe-radhe-naam-jaap", "om-namah-shivaya", "gayatri-mantra", "hare-krishna-mahamantra", "mahamrityunjaya-mantra"]
VOICES = {"female": ["hf_alpha"], "male": ["hm_omega"]}   # hf_beta / hm_psi also downloaded; add here to compare
SPEED = 0.7
pipe = KPipeline(lang_code="h", repo_id="hexgrad/Kokoro-82M")
t0 = time.time()
for g, vs in VOICES.items():
    for v in vs:
        key = f"kokoro-hi-{v}"; raw = os.path.join(H, "..", "audio-poc", "_raw", key)
        for comp in COMPS:
            d = os.path.join(raw, comp, g); os.makedirs(d, exist_ok=True)
            for i, ph in enumerate(texts[comp]["phrases"]):
                a = [np.asarray(x[2]) for x in pipe(ph, voice=v, speed=SPEED)]
                w = np.concatenate(a) if a else np.zeros(2400, np.float32); sf.write(os.path.join(d, f"p{i}.wav"), w, 24000); print(v, comp, i, round(len(w) / 24000, 2), "s")
        json.dump(dict(engine=f"Kokoro-82M Hindi voice {v}", licence="Model + weights Apache-2.0 (hexgrad/Kokoro-82M card, rev f3ff357). Voice-pack / training-data / output-rights statements not separately given: legal review before publication.",
          params=dict(model="hexgrad/Kokoro-82M", revision="f3ff3571791e39611d31c381e3a41a3af07b4987", voice=v, speed=SPEED, lang_code="h", device="cpu"), note="Plain Hindi TTS read; not Vedic chanting."),
          open(os.path.join(raw, "meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("done in", round(time.time() - t0), "s")
