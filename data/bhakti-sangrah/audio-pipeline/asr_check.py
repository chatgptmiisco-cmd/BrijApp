"""Rough intelligibility check: transcribe with openai/whisper-small (Hindi) and compare with the expected text.
import os; os.environ.setdefault("HF_HOME", "C:/bhakti-ml/hf")
This measures whether a machine can recognise the words; it is NOT a pronunciation review and says nothing about devotional quality."""
import json, os, sys, re, difflib, subprocess
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, imageio_ffmpeg
from transformers import pipeline
FF = imageio_ffmpeg.get_ffmpeg_exe()
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "audio-poc")
texts = json.load(open(os.path.join(HERE, "texts.json"), encoding="utf-8"))
def norm(s): return re.sub(r"[^ऀ-ॿ ]", "", s.replace("ॐ", "ओम").replace("।", " ")).replace("  ", " ").strip()
def load(p):
    raw = subprocess.run([FF, "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)
asr = pipeline("automatic-speech-recognition", model="openai/whisper-small", device=-1)
res = []
items = json.load(open(os.path.join(OUT, "manifest.json"), encoding="utf-8"))["items"]
for it in items:
    if not (it["variant"] in ("voice-only_slow-chant", "voice-only_recitation", "jaap-single-repetition") or it["kind"] == "original" and it["compositionId"] in texts and it["durationSec"] < 40): continue
    exp = norm(" ".join(texts[it["compositionId"]]["phrases"]))
    x = load(os.path.join(OUT, it["path"]))
    out = asr({"raw": x, "sampling_rate": 16000}, generate_kwargs={"language": "hi", "task": "transcribe"})["text"]
    ratio = difflib.SequenceMatcher(None, norm(out), exp).ratio()
    res.append(dict(id=it["id"], expected=exp, heard=out, similarity=round(ratio, 2))); print(round(ratio, 2), it["id"], "|", out)
json.dump(res, open(os.path.join(OUT, "asr-check.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
