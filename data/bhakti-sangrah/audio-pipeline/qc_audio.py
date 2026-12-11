"""Technical QC only (not quality/pronunciation): decodes each MP3 with ffmpeg, reports duration, peak, clipping, leading/trailing silence. Usage: python qc_audio.py <glob-dir>"""
import sys, glob, subprocess, re, imageio_ffmpeg
ff = imageio_ffmpeg.get_ffmpeg_exe()
for f in sorted(glob.glob(sys.argv[1] + "/**/*.mp3", recursive=True)):
    r = subprocess.run([ff, "-hide_banner", "-i", f, "-af", "volumedetect,silencedetect=n=-50dB:d=0.7", "-f", "null", "-"], capture_output=True, text=True).stderr
    dur = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r); d = int(dur[1]) * 3600 + int(dur[2]) * 60 + float(dur[3]) if dur else -1
    mx = re.search(r"max_volume: (-?[\d.]+)", r); mean = re.search(r"mean_volume: (-?[\d.]+)", r)
    sil = len(re.findall("silence_start", r))
    flag = "CLIP?" if mx and float(mx[1]) > -0.1 else "ok"
    print(f"{flag:5} dur={d:6.2f}s peak={mx[1] if mx else '?':>6}dB mean={mean[1] if mean else '?':>6}dB longsilences={sil}  {f.split('audio-poc/')[-1]}")
