"""A SYNTHETIC test voice (formant-filtered glottal pulse with vibrato and pitch glides). It is NOT a real
singer and says nothing about how real bhajans will sound; it exists only to exercise the pipeline when no
authorised real recording is available. Replace with a real, authorised recording for any quality judgement."""
from __future__ import annotations

import numpy as np
from scipy import signal

from .audio_io import SR


def _vowel(x: np.ndarray) -> np.ndarray:
    out = np.zeros_like(x)
    for f, bw, g in ((700, 110, 1.0), (1150, 120, 0.5), (2600, 160, 0.25)):
        sos = signal.butter(2, [f - bw, f + bw], "bandpass", fs=SR, output="sos")
        out += g * signal.sosfilt(sos, x)
    return out


def synth_bhajan(seconds: float = 40.0, sa_hz: float = 146.83, seed: int = 3, noise_db: float = -52.0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    ratios = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 4, 9 / 8, 1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 3 / 2, 5 / 4, 9 / 8, 1]
    y = np.zeros(int(seconds * SR))
    t = 0.6
    i = 0
    while t < seconds - 2:
        phrase_len = int(rng.integers(4, 8))
        for _ in range(phrase_len):
            if t >= seconds - 2:
                break
            r = ratios[i % len(ratios)]
            i += 1
            dur = float(rng.choice([0.5, 0.7, 1.0, 1.4]))
            n = int(dur * SR)
            tt = np.arange(n) / SR
            f = sa_hz * r * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt / 0.3))
            glide = np.minimum(1, tt / 0.12)  # meend: slide up into the note
            f = f * (0.95 + 0.05 * glide)
            ph = 2 * np.pi * np.cumsum(f) / SR
            src = signal.sawtooth(ph, 0.2)
            env = np.minimum(1, tt / 0.06) * np.minimum(1, (dur - tt) / 0.1)
            seg = _vowel(src * env)
            a = int(t * SR)
            y[a : a + n] += seg[: len(y) - a]
            t += dur
        t += float(rng.uniform(1.4, 2.6))  # breath / pause
    y /= np.max(np.abs(y)) + 1e-9
    y *= 0.6
    y += rng.normal(0, 10 ** (noise_db / 20), len(y))
    return y.astype(np.float32)
