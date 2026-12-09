"""Procedural instrument voices (no samples, so no licensing questions). They are simple physical-style
models, NOT recordings of real instruments: tanpura (plucked strings with jawari buzz), harmonium (reeds),
bansuri (breathy flute), tabla/dholak and manjira (percussive). Quality is a limitation, see the report."""
from __future__ import annotations

import numpy as np

from .audio_io import SR


def _env(n: int, a: float, d: float, sustain: float = 0.0, sr: int = SR) -> np.ndarray:
    t = np.arange(n) / sr
    return np.where(t < a, t / max(a, 1e-4), sustain + (1 - sustain) * np.exp(-(t - a) / max(d, 1e-3)))


def tanpura_cycle(sa_hz: float, seconds: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Pa, Sa', Sa', Sa(low) plucked in a slow cycle. Jawari = upper harmonics that bloom after the pluck."""
    out = np.zeros(int(seconds * sr) + sr * 6, dtype=np.float64)
    strings = [sa_hz * 1.5, sa_hz * 2.0, sa_hz * 2.0, sa_hz]
    gap = 1.0
    t = 0.0
    k = 0
    while t < seconds:
        f = strings[k % 4]
        n = int(5.5 * sr)
        tt = np.arange(n) / sr
        s = np.zeros(n)
        for h in range(1, 19):
            amp = 1.0 / h
            bloom = 1.0 + 1.6 * np.exp(-((tt - (0.6 + 0.05 * h)) ** 2) / 0.6) * (h > 3)  # jawari swell
            s += amp * bloom * np.sin(2 * np.pi * f * h * tt * (1 + rng.normal(0, 1e-4)))
        s *= np.exp(-tt / 2.8) * np.minimum(1, tt / 0.01)
        i = int(t * sr)
        out[i : i + n] += s * 0.18
        t += gap
        k += 1
    return out[: int(seconds * sr)].astype(np.float32)


def harmonium_note(hz: float, seconds: float, sr: int = SR) -> np.ndarray:
    n = max(1, int(seconds * sr))
    t = np.arange(n) / sr
    s = np.zeros(n)
    for det in (0.0, 0.0035):  # two slightly detuned reeds give the beating chorus
        f = hz * (1 + det)
        for h, a in enumerate([1.0, 0.5, 0.62, 0.3, 0.35, 0.18, 0.15, 0.08], start=1):
            s += a * np.sin(2 * np.pi * f * h * t)
    s *= np.minimum(1, t / 0.05) * np.minimum(1, (seconds - t) / 0.12)
    return (s / 6).astype(np.float32)


def bansuri_note(hz: float, seconds: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    n = max(1, int(seconds * sr))
    t = np.arange(n) / sr
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.4)
    ph = 2 * np.pi * np.cumsum(hz * vib) / sr
    s = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    breath = rng.normal(0, 1, n)
    # band-limited breath noise
    k = np.ones(40) / 40
    breath = np.convolve(breath, k, mode="same") * 0.35
    s = (s + breath) * np.minimum(1, t / 0.12) * np.minimum(1, (seconds - t) / 0.2)
    return (s * 0.5).astype(np.float32)


def _hit(n: int, f0: float, f1: float, decay: float, noise: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    t = np.arange(n) / sr
    f = f1 + (f0 - f1) * np.exp(-t / 0.04)
    ph = 2 * np.pi * np.cumsum(f) / sr
    tone = np.sin(ph)
    nz = rng.normal(0, 1, n) * noise
    return ((tone + nz) * np.exp(-t / decay)).astype(np.float32)


def tabla_bayan(rng, sr: int = SR):   # "ge": low, pitch-gliding
    return _hit(int(0.35 * sr), 150, 85, 0.12, 0.05, rng, sr)


def tabla_dayan(rng, sr: int = SR):   # "na/tin": higher, ringing
    return _hit(int(0.30 * sr), 330, 300, 0.09, 0.08, rng, sr)


def manjira_hit(rng, sr: int = SR):
    n = int(0.5 * sr)
    t = np.arange(n) / sr
    s = sum(np.sin(2 * np.pi * f * t) for f in (2600, 3900, 5200)) / 3
    return (s * np.exp(-t / 0.12) * 0.5 + rng.normal(0, 0.05, n) * np.exp(-t / 0.03)).astype(np.float32)


def place(buf: np.ndarray, clip: np.ndarray, at_s: float, gain: float = 1.0, sr: int = SR) -> None:
    i = int(at_s * sr)
    if i >= len(buf):
        return
    m = min(len(clip), len(buf) - i)
    buf[i : i + m] += clip[:m] * gain
