"""Demonstrates the free local mastering chain on a real human recording (CC0 Gayatri by Rameshvar). Output goes to audio-poc/mastering-demo/."""
import os, subprocess, sys, imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe(); H = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(H, "..", "audio-poc")
src = os.path.join(O, "originals", "gayatri-mantra_cc0_rameshvar_2021.wav"); d = os.path.join(O, "mastering-demo"); os.makedirs(d, exist_ok=True)
chain = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.1,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.3,areverse,"
         "highpass=f=70,afftdn=nr=10:nf=-40,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3000:t=q:w=1:g=1.5,"
         "acompressor=threshold=-22dB:ratio=2.2:attack=20:release=250,loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=in:d=0.05")
subprocess.run([FF, "-y", "-loglevel", "error", "-i", src, "-af", chain, "-ac", "1", "-ar", "44100", "-b:a", "64k", os.path.join(d, "gayatri_rameshvar_mastered_64k.mp3")], check=True)
subprocess.run([FF, "-y", "-loglevel", "error", "-i", src, "-ac", "1", "-ar", "44100", "-b:a", "64k", os.path.join(d, "gayatri_rameshvar_unprocessed_64k.mp3")], check=True)
print("done")
