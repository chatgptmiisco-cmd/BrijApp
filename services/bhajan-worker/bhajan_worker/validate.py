"""Automated output checks. These catch technical faults (silence, clipping, loudness, accompaniment louder
than the voice); they cannot judge whether a song sounds good. Human listening is still required."""
from __future__ import annotations

import numpy as np

from . import dsp
from .audio_io import SR


def check_output(mix: np.ndarray, vocal: np.ndarray | None = None, accompaniment: np.ndarray | None = None, expect_s: float | None = None) -> dict:
    res: dict = {"duration_s": round(len(mix) / SR, 2)}
    res["peak_dbfs"] = round(float(20 * np.log10(max(np.max(np.abs(mix)), 1e-9))), 2)
    res["lufs"] = round(dsp.loudness_lufs(mix), 2)
    res["clipped_samples_ratio"] = float(np.mean(np.abs(mix) >= 0.999))
    frame = SR // 2
    rms = np.array([np.sqrt(np.mean(mix[i : i + frame] ** 2)) for i in range(0, len(mix) - frame, frame)])
    db = 20 * np.log10(np.maximum(rms, 1e-7))
    res["silent_half_second_frames"] = float(np.mean(db < -60))
    problems = []
    if res["peak_dbfs"] > -0.5:
        problems.append("peak above -0.5 dBFS")
    if res["clipped_samples_ratio"] > 1e-4:
        problems.append("clipping")
    if not -20 <= res["lufs"] <= -12:
        problems.append(f"loudness {res['lufs']} LUFS outside -20..-12")
    if res["silent_half_second_frames"] > 0.5:
        problems.append("more than half of the file is silent")
    if expect_s is not None and abs(res["duration_s"] - expect_s) > 2.0:
        problems.append("duration differs from expected")
    if vocal is not None and accompaniment is not None:
        act = np.abs(vocal) > 0.02
        if act.any():
            v = np.sqrt(np.mean(vocal[act] ** 2))
            m = np.sqrt(np.mean(accompaniment[act] ** 2))
            res["accompaniment_vs_voice_db"] = round(float(20 * np.log10((m + 1e-9) / (v + 1e-9))), 1)
            if res["accompaniment_vs_voice_db"] > -3:
                problems.append("accompaniment is not clearly below the voice while singing")
    res["problems"] = problems
    res["ok"] = not problems
    return res
