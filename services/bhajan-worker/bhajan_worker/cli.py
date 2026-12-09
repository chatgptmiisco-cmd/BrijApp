"""Command line: python -m bhajan_worker.cli {demo|mode-a|mode-b} ...  Works without the mobile app."""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from . import mode_a, mode_b, validate
from .audio_io import SR, load_mono, write_mp3, write_wav
from .styles import STYLES, get_style


def _peak_mb() -> float | None:
    try:
        import psutil

        return round(psutil.Process().memory_info().rss / 1e6, 1)
    except Exception:  # psutil is optional
        return None


def cmd_demo(a):
    from .demo_vocal import synth_bhajan

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    write_wav(out / "original-recording.wav", synth_bhajan(a.seconds))
    print(out / "original-recording.wav", "(SYNTHETIC test voice, not a real singer)")


def cmd_mode_a(a):
    t0 = time.time()
    y = load_mono(a.input)
    style = get_style(a.style)
    res = mode_a.run(y, style, tuple(a.instruments.split(",")) if a.instruments else None, a.enhancement, tonic_note=a.tonic)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    mp3 = out / "mode-a-original-voice-with-music.mp3"
    write_mp3(mp3, res.audio)
    write_wav(out / "mode-a-accompaniment-only.wav", res.accompaniment)
    check = validate.check_output(res.audio, res.vocal_only, res.accompaniment, expect_s=len(y) / SR + mode_a.INTRO_S + mode_a.OUTRO_S)
    report = {"mode": "A", "style": style.id, "input_duration_s": round(len(y) / SR, 2), "processing_s": round(time.time() - t0, 1), "peak_rss_mb": _peak_mb(), "device": "cpu", "cost_inr": 0, **res.report, "output_checks": check}
    (out / "mode-a-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if check["ok"] else 2


def cmd_mode_b(a):
    from .providers.acestep import AceStepProvider

    lyrics = Path(a.lyrics).read_text(encoding="utf-8")
    style = get_style(a.style)
    provider = AceStepProvider()
    res = mode_b.run(Path(a.input), lyrics, style, provider, a.voice, a.language, a.strength, seed=a.seed)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    write_mp3(out / "mode-b-ai-singing-with-music.mp3", res.audio)
    check = validate.check_output(res.audio)
    report = {"mode": "B", "style": style.id, "peak_rss_mb": _peak_mb(), **res.report, "output_checks": check}
    (out / "mode-b-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if check["ok"] else 2


def cmd_run_job(a):
    """Run one queued job LOCALLY against a real Supabase (needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell)."""
    from .runner import run_job
    from .supabase_backend import SupabaseBackend

    print(run_job(a.job_id, SupabaseBackend(), a.mode))


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="bhajan_worker")
    sub = p.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("demo", help="write a SYNTHETIC test voice")
    d.add_argument("--out", default="out")
    d.add_argument("--seconds", type=float, default=40)
    d.set_defaults(fn=cmd_demo)
    m = sub.add_parser("mode-a")
    m.add_argument("input")
    m.add_argument("--out", default="out")
    m.add_argument("--style", default="braj", choices=sorted(STYLES))
    m.add_argument("--instruments", default="")
    m.add_argument("--enhancement", default="balanced", choices=["natural", "balanced", "studio"])
    m.add_argument("--tonic", choices=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"], help="state Sa instead of estimating it")
    m.set_defaults(fn=cmd_mode_a)
    b = sub.add_parser("mode-b")
    b.add_argument("input")
    b.add_argument("--lyrics", required=True, help="UTF-8 text file with the confirmed lyrics")
    b.add_argument("--out", default="out")
    b.add_argument("--style", default="braj", choices=sorted(STYLES))
    b.add_argument("--voice", default="soft")
    b.add_argument("--language", default="hi")
    b.add_argument("--strength", type=float, default=0.8)
    b.add_argument("--seed", type=int)
    b.set_defaults(fn=cmd_mode_b)
    r = sub.add_parser("run-job", help="process one queued job locally (debugging)")
    r.add_argument("job_id")
    r.add_argument("--mode", required=True, choices=["own_voice", "ai_voice"])
    r.set_defaults(fn=cmd_run_job)
    a = p.parse_args(argv)
    return a.fn(a) or 0


if __name__ == "__main__":
    sys.exit(main())
