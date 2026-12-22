"""Generates per-phrase WAVs with Indic Tiny TTS Hindi (sulabhkatiyar/indic-tiny-tts-hindi, 22.5M params, CPU, ungated).
Licence chain (read 2026-12-10 from the model's LICENSE.md): weights CC-BY-4.0, trained on AI4Bharat Rasa Hindi (CC-BY-4.0), Vocos vocoder MIT (trained on LibriTTS CC-BY-4.0).
=> commercial/redistributable WITH ATTRIBUTION (model + Rasa). Output ownership statement: none found; CC-BY covers the weights, so generated speech is treated as ours with credit (lawyer to confirm).
SAFETY: this imports the model repo's own Python package (MIT, 19k lines, mostly lookup tables). Audited read-only on 2026-12-10: no network, no subprocess/eval/exec in the inference path,
weights loaded with torch.load(weights_only=True). Run it yourself, or tell the assistant to run it.
Run: HF_HOME=C:/bhakti-ml/hf python run_tiny_tts.py   then   python assemble.py indic-tiny-tts-hi
Voices are the model's own two speakers (female/male). No voice cloning."""
import json, os, sys, time
os.environ.setdefault("HF_HOME", "C:/bhakti-ml/hf")
sys.stdout.reconfigure(encoding="utf-8")
from huggingface_hub import snapshot_download
import soundfile as sf
REV = "0ec944736087f6815201c3efc6403e58b24ae091"  # pinned, audited 2026-12-10
H = os.path.dirname(os.path.abspath(__file__)); KEY = "indic-tiny-tts-hi"; RAW = os.path.join(H, "..", "audio-poc", "_raw", KEY)
texts = json.load(open(os.path.join(H, "texts.json"), encoding="utf-8"))
path = snapshot_download("sulabhkatiyar/indic-tiny-tts-hindi", revision=REV, local_files_only=True); sys.path.insert(0, path)
from indic_tiny_tts import TinyTTS
tts = TinyTTS.from_pretrained(path, device="cpu")
SPEED = 0.75; SEED = 0   # slow, clear; fixed seed = reproducible
t0 = time.time()
for comp, t in texts.items():
    if comp.startswith("_"): continue
    for voice in ("male", "female"):
        d = os.path.join(RAW, comp, voice); os.makedirs(d, exist_ok=True)
        for i, ph in enumerate(t["phrases"]):
            w = tts.synthesize(ph, voice=voice, speed=SPEED, seed=SEED); sf.write(os.path.join(d, f"p{i}.wav"), w, 24000); print("wrote", comp, voice, i, round(len(w) / 24000, 2), "s")
json.dump(dict(engine="Indic Tiny TTS Hindi (sulabhkatiyar), 22.5M, CPU", licence="Weights CC-BY-4.0 + AI4Bharat Rasa data CC-BY-4.0 + Vocos MIT: attribution REQUIRED; output-rights wording not stated by the author (legal review)",
  params=dict(model="sulabhkatiyar/indic-tiny-tts-hindi", speed=SPEED, seed=SEED, device="cpu", language="hi (Devanagari; Sanskrit read with Hindi phonology)"), note="Plain Hindi TTS read of the mantra phrases: not Vedic chanting, no svara."),
  open(os.path.join(RAW, "meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("done in", round(time.time() - t0), "s")
