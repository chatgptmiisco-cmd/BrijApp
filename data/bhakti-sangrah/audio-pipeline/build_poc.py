import json, os, sys, subprocess, hashlib, re, shutil, time
import numpy as np, librosa
sys.stdout.reconfigure(encoding="utf-8")
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
from espeak_synth import synth, write_wav, SR
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "audio-poc"); os.makedirs(OUT, exist_ok=True)
TEXTS = json.load(open(os.path.join(HERE, "texts.json"), encoding="utf-8"))
rng = np.random.default_rng(7)

VOICES = {  # engine voice id, pitch
  "male":   dict(voice="hi+m3", pitch=32),
  "female": dict(voice="hi+f3", pitch=66),
}
STYLE = {"chant": dict(rate=82, rng=0), "recite": dict(rate=115, rng=35), "jaap": dict(rate=105, rng=0)}

def render(comp, voice, style, gap_scale=1.0):
    t = TEXTS[comp]; v = VOICES[voice]; s = STYLE[style]; parts = []
    for ph, pa in zip(t["phrases"], t["pauses"]):
        parts.append(synth(ph, v["voice"], s["rate"], v["pitch"], s["rng"]))
        parts.append(np.zeros(int(SR * pa * gap_scale), np.float32))
    return np.concatenate(parts)

def trim(x, thr=0.01, keep=0.04):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0: return x
    return x[max(0, idx[0] - int(keep * SR)): idx[-1] + int(keep * SR)]

def f0_median(x):
    f, vf, _ = librosa.pyin(x, fmin=70, fmax=400, sr=SR, frame_length=2048)
    f = f[~np.isnan(f)]; return float(np.median(f)) if len(f) else 130.0

def tanpura(dur, sa_hz, sr=SR):
    """Original procedural tanpura-like drone: strings Pa(low), Sa, Sa, Sa(low), plucked in a ~5.6 s cycle with slow bloom."""
    n = int(dur * sr); y = np.zeros(n, np.float32)
    strings = [(sa_hz * 0.75, 0.0), (sa_hz, 1.4), (sa_hz, 2.8), (sa_hz / 2, 4.2)]
    cyc = 5.6
    for k in range(int(dur / cyc) + 1):
        for f, off in strings:
            st = int((k * cyc + off) * sr)
            if st >= n: continue
            L = min(int(4.5 * sr), n - st); tt = np.arange(L) / sr
            env = (1 - np.exp(-tt * 40)) * np.exp(-tt * 0.9)
            tone = sum((1 / (h ** 1.1)) * np.sin(2 * np.pi * f * h * tt + rng.uniform(0, 6.28)) * (1 + 0.15 * np.sin(2 * np.pi * (0.3 + 0.07 * h) * tt)) for h in range(1, 14))
            y[st:st + L] += (env * tone).astype(np.float32) * 0.18
    return y

def manjira(dur, bpm=72, sr=SR):
    n = int(dur * sr); y = np.zeros(n, np.float32); step = 60 / bpm
    hit_t = np.arange(0, 0.5, 1 / sr)
    hit = sum(np.sin(2 * np.pi * f * hit_t) * np.exp(-hit_t * d) for f, d in [(2650, 18), (3920, 26), (5280, 40), (7110, 60)]) * 0.12
    k = 0; t = 0.0
    while t < dur:
        st = int(t * sr); L = min(len(hit), n - st); a = 0.8 if k % 2 == 0 else 0.45
        y[st:st + L] += (hit[:L] * a).astype(np.float32); t += step / 2 * (1 if k % 4 != 3 else 1); k += 1
    return y

def reverb(x, wet=0.16, rt=1.6, sr=SR):
    L = int(rt * sr); tt = np.arange(L) / sr
    ir = rng.standard_normal(L).astype(np.float32) * np.exp(-tt * 3.8); ir[0] = 0
    from scipy.signal import fftconvolve
    w = fftconvolve(x, ir)[: len(x)]; w /= (np.max(np.abs(w)) + 1e-9)
    return (1 - wet) * x + wet * w * np.max(np.abs(x))

def with_music(voice_x, music=True):
    pad = int(2.0 * SR); x = np.concatenate([np.zeros(pad, np.float32), voice_x, np.zeros(int(2.5 * SR), np.float32)])
    f0 = f0_median(voice_x); sa = 440 * 2 ** (round(12 * np.log2(f0 / 440)) / 12)
    bed = np.zeros(len(x), np.float32)
    for part in (tanpura(len(x) / SR, sa), manjira(len(x) / SR)):
        bed += np.pad(part, (0, max(0, len(x) - len(part))))[:len(x)]
    vx = x / (np.max(np.abs(x)) + 1e-9) * 0.8
    mix = vx + bed / (np.max(np.abs(bed)) + 1e-9) * 0.16      # accompaniment ~ -16 dB below the voice peak
    return reverb(mix, 0.14), sa

def master(x, path_mp3, lufs=-16, kbps=96):
    wav = path_mp3[:-4] + ".tmp.wav"; write_wav(wav, x)
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", wav, "-af",
        f"highpass=f=70,acompressor=threshold=-24dB:ratio=2.5:attack=20:release=250,loudnorm=I={lufs}:TP=-1.5:LRA=7,afade=t=in:d=0.05",
        "-ar", "44100", "-ac", "1", "-b:a", f"{kbps}k", path_mp3], check=True); os.remove(wav)

def measure(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path, "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"\{[^{}]*input_i[^{}]*\}", r.stderr, re.S); j = json.loads(m.group(0)) if m else {}
    d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr); dur = int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3]) if d else None
    return dict(durationSec=round(dur, 2), lufs=float(j.get("input_i", "nan")), truePeakDb=float(j.get("input_tp", "nan")), lra=float(j.get("input_lra", "nan")))

def sha256(p):
    h = hashlib.sha256(); h.update(open(p, "rb").read()); return h.hexdigest()

manifest = []
def emit(comp, voice, variant, x, params):
    d = os.path.join(OUT, comp, "espeak-ng-hi", voice); os.makedirs(d, exist_ok=True)
    p = os.path.join(d, f"{variant}.mp3"); master(x, p)
    m = measure(p)
    manifest.append(dict(id=f"{comp}/espeak-ng-hi/{voice}/{variant}", compositionId=comp, kind="generated", engine="eSpeak-NG 1.52 (espeakng-loader), formant synthesis, Hindi voice",
        voiceType=voice, variant=variant, path=os.path.relpath(p, OUT).replace("\\", "/"), bytes=os.path.getsize(p), sha256=sha256(p), format="MP3 96 kbps mono 44.1 kHz",
        params=params, **m, licence="Original synthetic output; engine GPL-3.0 (output not restricted by engine licence, legal sign-off pending)",
        status=dict(audioGenerated=True, licenceVerified=False, textVerified=False, pronunciationReviewed=False, qualityReviewed=False, playbackTestedDevice=False, approvedForProduction=False, rejected=False),
        note="BASELINE ONLY. Formant synthesis is robotic; not authentic chanting; no Vedic svara."))
    print("ok", manifest[-1]["id"], m["durationSec"], "s", m["lufs"], "LUFS")

for comp in [k for k in TEXTS if not k.startswith("_")]:
    for voice in ("male", "female"):
        base = dict(voice=VOICES[voice]["voice"], pitch=VOICES[voice]["pitch"])
        chant = trim(render(comp, voice, "chant"), keep=0.05)
        emit(comp, voice, "voice-only_slow-chant", chant, dict(base, **STYLE["chant"], pauses=TEXTS[comp]["pauses"]))
        mus, sa = with_music(chant); emit(comp, voice, "musical_slow-chant", mus, dict(base, **STYLE["chant"], tanpuraSaHz=round(sa, 1), accompaniment="procedural tanpura + manjira, ~-16 dB, reverb 14%"))
        if voice == "male":
            emit(comp, voice, "voice-only_recitation", trim(render(comp, voice, "recite")), dict(base, **STYLE["recite"]))
            one = trim(render(comp, voice, "jaap", gap_scale=0.0), thr=0.008, keep=0.03)
            emit(comp, voice, "jaap-single-repetition", one, dict(base, **STYLE["jaap"], note="one complete repetition, no leading/trailing silence beyond 30 ms"))
            rep = np.concatenate([chant, np.zeros(int(0.3 * SR), np.float32)] * 11)
            emit(comp, voice, "continuous-11x_musical", with_music(rep)[0], dict(base, **STYLE["chant"], repetitions=11))
json.dump(dict(generatedBy="build_poc.py", generated=time.strftime("%Y-%m-%d"), items=manifest), open(os.path.join(OUT, "manifest-generated.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(manifest), "files")
