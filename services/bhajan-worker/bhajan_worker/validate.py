"""Automated output checks. These catch technical faults (silence, clipping, loudness, accompaniment louder
than the voice); they cannot judge whether a song sounds good. Human listening is still required."""
from __future__ import annotations

import numpy as np

from . import dsp
from .audio_io import SR


def _mono(x: np.ndarray) -> np.ndarray:
    return x.mean(axis=1) if x.ndim == 2 else x


def _power(x: np.ndarray) -> np.ndarray:
    """Instantaneous amplitude counting BOTH channels (so a centred voice and a stereo bus are compared fairly)."""
    return np.sqrt(np.sum(x.astype(np.float64) ** 2, axis=1)) if x.ndim == 2 else np.abs(x)


def stereo_report(mix: np.ndarray) -> dict:
    """Measured stereo facts (not opinions): left/right balance, correlation (1 = identical, 0 = unrelated, <0 = out of
    phase, which cancels on a mono phone speaker) and side-to-mid energy (0 dB or more would be very wide)."""
    if mix.ndim != 2:
        return {"channels": 1}
    left, right = mix[:, 0].astype(np.float64), mix[:, 1].astype(np.float64)
    rl, rr = np.sqrt(np.mean(left ** 2)) + 1e-12, np.sqrt(np.mean(right ** 2)) + 1e-12
    corr = float(np.corrcoef(left, right)[0, 1]) if np.std(left) > 0 and np.std(right) > 0 else 1.0
    mid, side = (left + right) / 2, (left - right) / 2
    return {
        "channels": 2,
        "lr_balance_db": round(float(20 * np.log10(rl / rr)), 2),
        "lr_correlation": round(corr, 3),
        "side_to_mid_db": round(float(20 * np.log10((np.sqrt(np.mean(side ** 2)) + 1e-12) / (np.sqrt(np.mean(mid ** 2)) + 1e-12))), 1),
    }


def silence_report(mix: np.ndarray) -> dict:
    """Leading/trailing silence and the share of near-silent half-second frames (below -50 dB)."""
    m = _mono(mix)
    frame = SR // 4
    rms = np.array([np.sqrt(np.mean(m[i : i + frame] ** 2)) for i in range(0, len(m) - frame, frame)])
    db = 20 * np.log10(np.maximum(rms, 1e-7))
    live = np.where(db > -50)[0]
    lead = float(live[0] * 0.25) if len(live) else float(len(m) / SR)
    trail = float((len(db) - 1 - live[-1]) * 0.25) if len(live) else float(len(m) / SR)
    return {"leading_silence_s": round(lead, 2), "trailing_silence_s": round(trail, 2), "near_silent_share": round(float(np.mean(db < -50)), 3)}


def check_output(mix: np.ndarray, vocal: np.ndarray | None = None, accompaniment: np.ndarray | None = None, expect_s: float | None = None) -> dict:
    res: dict = {"duration_s": round(len(mix) / SR, 2)}
    res["peak_dbfs"] = round(float(20 * np.log10(max(np.max(np.abs(mix)), 1e-9))), 2)
    res["true_peak_dbtp"] = round(dsp.true_peak_dbtp(mix), 2)
    res["lufs"] = round(dsp.loudness_lufs(mix), 2)
    res["clipped_samples_ratio"] = float(np.mean(np.abs(mix) >= 0.999))
    mono = _mono(mix)
    frame = SR // 2
    rms = np.array([np.sqrt(np.mean(mono[i : i + frame] ** 2)) for i in range(0, len(mono) - frame, frame)])
    db = 20 * np.log10(np.maximum(rms, 1e-7))
    res["silent_half_second_frames"] = float(np.mean(db < -60))
    res["stereo"] = stereo_report(mix)
    res["silence"] = silence_report(mix)
    problems = []
    if res["true_peak_dbtp"] > -0.9:
        problems.append("true peak above -0.9 dBTP")
    if res["clipped_samples_ratio"] > 1e-4:
        problems.append("clipping")
    if not -20 <= res["lufs"] <= -12:
        problems.append(f"loudness {res['lufs']} LUFS outside -20..-12")
    if res["silent_half_second_frames"] > 0.5:
        problems.append("more than half of the file is silent")
    if expect_s is not None and abs(res["duration_s"] - expect_s) > 2.0:
        problems.append("duration differs from expected")
    st = res["stereo"]
    if st.get("channels") == 2 and st["lr_correlation"] < 0:
        problems.append("left and right are out of phase (would cancel on a mono speaker)")
    if res["silence"]["leading_silence_s"] > 2.0 or res["silence"]["trailing_silence_s"] > 4.0:
        problems.append("long leading or trailing silence")
    if vocal is not None and accompaniment is not None:
        v_, a_ = _power(vocal), _power(accompaniment)
        act = v_ > 0.02
        if act.any():
            v = np.sqrt(np.mean(v_[act] ** 2))
            m = np.sqrt(np.mean(a_[act] ** 2))
            res["accompaniment_vs_voice_db"] = round(float(20 * np.log10((m + 1e-9) / (v + 1e-9))), 1)
            if res["accompaniment_vs_voice_db"] > -3:
                problems.append("accompaniment is not clearly below the voice while singing")
    res["problems"] = problems
    res["ok"] = not problems
    return res
