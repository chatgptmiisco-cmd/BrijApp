"""Builds 30/60/120/180/240 s test inputs by repeating a real recording (bench input only). Usage: make-long-wavs.py in.wav outdir"""
import sys, wave, os
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
w = wave.open(src); p = w.getparams(); d = w.readframes(w.getnframes()); w.close()
fr = p.framerate * p.sampwidth * p.nchannels
for secs in (30, 60, 120, 180, 240):
    need = secs * fr
    buf = (d * (need // len(d) + 1))[:need]
    o = wave.open(os.path.join(out, f"in_{secs}s.wav"), "wb"); o.setparams(p); o.writeframes(buf); o.close()
print("ok", p)
