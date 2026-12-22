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


def tanpura_stereo(sa_hz: float, seconds: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """The tanpura as (n, 2): each of the four strings sits at its own place in the stereo field, as the strings of a
    real instrument reach the ears slightly apart."""
    from .dsp import pan

    out = np.zeros((int(seconds * sr), 2), dtype=np.float32)
    positions = [-0.35, 0.35, 0.15, -0.15]   # Pa, Sa', Sa', Sa(low)
    strings = [sa_hz * 1.5, sa_hz * 2.0, sa_hz * 2.0, sa_hz]
    gap, t, k = 1.0, 0.0, 0
    while t < seconds:
        # one pluck rendered alone, then placed at its string's position
        one = tanpura_cycle_single(strings[k % 4], rng, sr)
        st = pan(one, positions[k % 4])
        i = int(t * sr)
        m = min(len(st), len(out) - i)
        if m > 0:
            out[i : i + m] += st[:m]
        t += gap
        k += 1
    return out


def tanpura_cycle_single(f: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    n = int(5.5 * sr)
    tt = np.arange(n) / sr
    s = np.zeros(n)
    for h in range(1, 19):
        bloom = 1.0 + 1.6 * np.exp(-((tt - (0.6 + 0.05 * h)) ** 2) / 0.6) * (h > 3)
        s += (1.0 / h) * bloom * np.sin(2 * np.pi * f * h * tt * (1 + rng.normal(0, 1e-4)))
    s *= np.exp(-tt / 2.8) * np.minimum(1, tt / 0.01)
    return (s * 0.18).astype(np.float32)


def fold_into(hz: float, low: float, high: float) -> float:
    """Moves a pitch by whole octaves into [low, high) so an instrument plays in its own comfortable, audible range."""
    while hz < low:
        hz *= 2
    while hz >= high:
        hz /= 2
    return hz


def harmonium_phrase(freqs: list[float], durs: list[float], total: float, sr: int = SR) -> np.ndarray:
    """One legato harmonium phrase: the reeds keep sounding between notes (the player holds the bellows), notes overlap
    slightly and the whole phrase breathes with a slow swell. `freqs`/`durs` describe consecutive notes."""
    n = int(total * sr) + sr
    out = np.zeros(n)
    t = 0.0
    for hz, d in zip(freqs, durs):
        note = harmonium_note(hz, d + 0.16, attack=0.09, release=0.22).astype(np.float64)
        i = int(t * sr)
        m = min(len(note), n - i)
        if m > 0:
            out[i : i + m] += note[:m]
        t += d
    tt = np.arange(n) / sr
    swell = 0.85 + 0.15 * np.sin(2 * np.pi * 0.35 * tt)          # slow bellows breathing
    fade = np.minimum(1, tt / 0.12) * np.minimum(1, np.maximum(0, (t + 0.1 - tt)) / 0.3)
    return (out * swell * fade).astype(np.float32)


def bansuri_line(freqs: list[float], durs: list[float], rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """One continuous bansuri line: pitch glides between notes (the player slides, not steps), vibrato blooms on longer
    notes, breath noise follows the air, and the line rises and falls like one breath."""
    total = float(sum(durs)) + 0.25
    n = int(total * sr)
    t = np.arange(n) / sr
    f = np.zeros(n)
    i = 0
    glide = int(0.07 * sr)
    for k, (hz, d) in enumerate(zip(freqs, durs)):
        j = min(n, i + int(d * sr))
        f[i:j] = hz
        if k > 0 and glide > 0:
            a, b = max(0, i - glide // 2), min(n, i + glide // 2)
            f[a:b] = np.linspace(f[a - 1] if a > 0 else hz, hz, b - a)
        i = j
    f[i:] = freqs[-1]
    note_age = np.zeros(n)
    i = 0
    for d in durs:
        j = min(n, i + int(d * sr))
        note_age[i:j] = np.arange(j - i) / sr
        i = j
    vib = 1 + 0.007 * np.sin(2 * np.pi * 5.0 * t) * np.clip((note_age - 0.25) / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / sr
    tone = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.07 * np.sin(3 * ph)
    breath = np.convolve(rng.normal(0, 1, n), np.ones(40) / 40, mode="same") * 0.3
    swell = np.sin(np.pi * np.clip(t / total, 0, 1)) ** 0.6
    env = np.minimum(1, t / 0.15) * np.minimum(1, np.maximum(0, total - t) / 0.35)
    return ((tone + breath) * swell * env * 0.5).astype(np.float32)


def harmonium_note(hz: float, seconds: float, sr: int = SR, attack: float = 0.05, release: float = 0.12) -> np.ndarray:
    n = max(1, int(seconds * sr))
    t = np.arange(n) / sr
    s = np.zeros(n)
    for det in (0.0, 0.0035):  # two slightly detuned reeds give the beating chorus
        f = hz * (1 + det)
        for h, a in enumerate([1.0, 0.5, 0.62, 0.3, 0.35, 0.18, 0.15, 0.08], start=1):
            s += a * np.sin(2 * np.pi * f * h * t)
    s *= np.minimum(1, t / max(attack, 1e-3)) * np.minimum(1, (seconds - t) / max(release, 1e-3))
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
