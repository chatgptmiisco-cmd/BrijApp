"""Engine-agnostic assembly. Generation scripts write raw per-phrase WAVs:
   audio-poc/_raw/<engineKey>/<composition>/<voice>/p<N>.wav  + audio-poc/_raw/<engineKey>/meta.json (engine label, licence, params)
This script turns them into the listening variants (voice-only, musical, single-repetition jaap clip, continuous 11x),
masters them with ffmpeg, measures them, and writes audio-poc/manifest-<engineKey>.json. Usage: python assemble.py <engineKey>
Music is original procedural (tanpura drone tuned to the voice, soft manjira, one temple-bell strike). The voice stays 14-16 dB above it."""
import json, os, re, sys, subprocess, hashlib
import numpy as np, librosa, soundfile as sf
from scipy.signal import fftconvolve, resample_poly
sys.stdout.reconfigure(encoding="utf-8")
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "audio-poc"); SR = 24000
TEXTS = json.load(open(os.path.join(HERE, "texts.json"), encoding="utf-8")); rng = np.random.default_rng(11)

def load(p):
    x, sr = sf.read(p, dtype="float32"); x = x.mean(axis=1) if x.ndim > 1 else x
    if sr != SR:
        from math import gcd
        g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g).astype(np.float32)
    return x
def trim(x, thr=0.01, keep=0.05):
    i = np.where(np.abs(x) > thr)[0]
    return x[max(0, i[0] - int(keep * SR)): i[-1] + int(keep * SR)] if len(i) else x
def f0_median(x):
    f, _, _ = librosa.pyin(x, fmin=70, fmax=400, sr=SR, frame_length=2048); f = f[~np.isnan(f)]; return float(np.median(f)) if len(f) else 130.0
def tanpura(dur, sa):
    n = int(dur * SR); y = np.zeros(n, np.float32); cyc = 5.6
    for k in range(int(dur / cyc) + 1):
        for f, off in [(sa * .75, 0), (sa, 1.4), (sa, 2.8), (sa / 2, 4.2)]:
            st = int((k * cyc + off) * SR)
            if st >= n: continue
            L = min(int(4.5 * SR), n - st); t = np.arange(L) / SR; env = (1 - np.exp(-t * 40)) * np.exp(-t * .9)
            tone = sum((1 / h ** 1.1) * np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.28)) * (1 + .15 * np.sin(2 * np.pi * (.3 + .07 * h) * t)) for h in range(1, 14))
            y[st:st + L] += (env * tone).astype(np.float32) * .18
    return y
def manjira(dur, bpm=60):
    n = int(dur * SR); y = np.zeros(n, np.float32); t0 = np.arange(0, .5, 1 / SR)
    hit = sum(np.sin(2 * np.pi * f * t0) * np.exp(-t0 * d) for f, d in [(2650, 18), (3920, 26), (5280, 40), (7110, 60)]) * .09
    t = 0.0; k = 0
    while t < dur:
        s = int(t * SR); L = min(len(hit), n - s); y[s:s + L] += (hit[:L] * (.8 if k % 2 == 0 else .45)).astype(np.float32); t += 60 / bpm / 2; k += 1
    return y
def bell(sa):
    t = np.arange(0, 4.0, 1 / SR); base = sa * 4
    return (sum(a * np.sin(2 * np.pi * base * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 1.2), (2.76, .5, 1.8), (5.4, .3, 2.6), (8.9, .15, 3.4)]) * .25).astype(np.float32)
def reverb(x, wet=.14, rt=1.6):
    L = int(rt * SR); t = np.arange(L) / SR; ir = rng.standard_normal(L).astype(np.float32) * np.exp(-t * 3.8); ir[0] = 0
    w = fftconvolve(x, ir)[:len(x)]; w /= np.max(np.abs(w)) + 1e-9; return (1 - wet) * x + wet * w * np.max(np.abs(x))
def with_music(v):
    x = np.concatenate([np.zeros(int(2.5 * SR), np.float32), v, np.zeros(int(3 * SR), np.float32)]); sa = 440 * 2 ** (round(12 * np.log2(f0_median(v) / 440)) / 12)
    sa = sa / 2 if sa > 200 else sa  # keep the drone in a low, warm register
    bed = np.zeros(len(x), np.float32)
    for part in (tanpura(len(x) / SR, sa), manjira(len(x) / SR)): bed += np.pad(part, (0, max(0, len(x) - len(part))))[:len(x)]
    b = bell(sa); bed[:len(b)] += b[:len(bed)] * 1.0
    vx = x / (np.max(np.abs(x)) + 1e-9) * .8; return reverb(vx + bed / (np.max(np.abs(bed)) + 1e-9) * .16), sa
def master(x, p, lufs=-16, kbps=96):
    w = p[:-4] + ".tmp.wav"; sf.write(w, x, SR, subtype="PCM_16")
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", w, "-af", f"highpass=f=70,acompressor=threshold=-24dB:ratio=2.5:attack=20:release=250,loudnorm=I={lufs}:TP=-1.5:LRA=7,afade=t=in:d=0.05", "-ar", "44100", "-ac", "1", "-b:a", f"{kbps}k", p], check=True); os.remove(w)
def measure(p):
    r = subprocess.run([FF, "-hide_banner", "-i", p, "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"\{[^{}]*input_i[^{}]*\}", r.stderr, re.S); j = json.loads(m.group(0)) if m else {}
    d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr); dur = int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3])
    return dict(durationSec=round(dur, 2), lufs=float(j.get("input_i", "nan")), truePeakDb=float(j.get("input_tp", "nan")), lra=float(j.get("input_lra", "nan")))
def sha(p): return hashlib.sha256(open(p, "rb").read()).hexdigest()

def main(key):
    raw = os.path.join(OUT, "_raw", key); meta = json.load(open(os.path.join(raw, "meta.json"), encoding="utf-8")); items = []
    def emit(comp, voice, variant, x, params):
        d = os.path.join(OUT, comp, key, voice); os.makedirs(d, exist_ok=True); p = os.path.join(d, variant + ".mp3"); master(x, p)
        items.append(dict(id=f"{comp}/{key}/{voice}/{variant}", compositionId=comp, kind="generated", engine=meta["engine"], voiceType=voice, variant=variant, path=os.path.relpath(p, OUT).replace("\\", "/"),
            bytes=os.path.getsize(p), sha256=sha(p), format="MP3 96 kbps mono 44.1 kHz", params=dict(meta.get("params", {}), **params), licence=meta["licence"], note=meta.get("note", ""),
            status=dict(audioGenerated=True, licenceVerified=False, textVerified=False, pronunciationReviewed=False, qualityReviewed=False, playbackTestedDevice=False, approvedForProduction=False, rejected=False), **measure(p)))
        print("ok", items[-1]["id"], items[-1]["durationSec"], "s", items[-1]["lufs"], "LUFS")
    for comp in sorted(os.listdir(raw)):
        cd = os.path.join(raw, comp)
        if not os.path.isdir(cd): continue
        t = TEXTS[comp]
        for voice in sorted(os.listdir(cd)):
            vd = os.path.join(cd, voice); files = sorted(os.listdir(vd), key=lambda s: int(re.findall(r"\d+", s)[0]))
            ph = [trim(load(os.path.join(vd, f)), keep=0.04) for f in files]; assert len(ph) == len(t["phrases"]), (comp, voice, len(ph))
            def seq(scale): return np.concatenate([np.concatenate([p, np.zeros(int(SR * q * scale), np.float32)]) for p, q in zip(ph, t["pauses"])])
            slow = trim(seq(1.0), keep=0.05); emit(comp, voice, "voice-only_slow-chant", slow, dict(pauses=t["pauses"]))
            m, sa = with_music(slow); emit(comp, voice, "musical_slow-chant", m, dict(tanpuraSaHz=round(sa, 1), accompaniment="procedural tanpura + manjira + one bell, voice ~14-16 dB above, reverb 14%"))
            emit(comp, voice, "jaap-single-repetition", trim(seq(0.15), thr=0.008, keep=0.03), dict(note="one complete repetition, ~30 ms head/tail"))
            emit(comp, voice, "continuous-11x_musical", with_music(np.concatenate([slow, np.zeros(int(.3 * SR), np.float32)] * 11))[0], dict(repetitions=11))
    json.dump(dict(engineKey=key, items=items), open(os.path.join(OUT, f"manifest-{key}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
if __name__ == "__main__": main(sys.argv[1])
