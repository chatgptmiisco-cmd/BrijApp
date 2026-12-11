"""Vocal clean-up, EQ, compression, reverb, ducking, loudness and peak limiting (numpy/scipy)."""
from __future__ import annotations

import numpy as np
import pyloudnorm as pyln
from scipy import signal

from .audio_io import SR


def highpass(x: np.ndarray, hz: float = 80.0, sr: int = SR) -> np.ndarray:
    sos = signal.butter(2, hz, "highpass", fs=sr, output="sos")
    return signal.sosfilt(sos, x).astype(np.float32)


def eq_presence(x: np.ndarray, gain_db: float = 2.0, sr: int = SR) -> np.ndarray:
    """Gentle lift around 3 kHz for clarity (peaking via band-pass blend)."""
    sos = signal.butter(2, [2000, 4500], "bandpass", fs=sr, output="sos")
    band = signal.sosfilt(sos, x)
    g = 10 ** (gain_db / 20) - 1
    return (x + g * band).astype(np.float32)


def denoise(x: np.ndarray, strength: float, sr: int = SR) -> np.ndarray:
    """Spectral gating. Noise profile = the quietest 10% of frames of THIS recording. Strength 0..1.
    Soft-masks only, with a gain floor, to avoid the watery artifacts that damage sustained notes."""
    if strength <= 0:
        return x
    f, t, Z = signal.stft(x, fs=sr, nperseg=2048, noverlap=1536)
    mag = np.abs(Z)
    frame_e = mag.mean(axis=0)
    quiet = frame_e <= np.percentile(frame_e, 10)
    noise = mag[:, quiet].mean(axis=1, keepdims=True) if quiet.any() else mag.min(axis=1, keepdims=True)
    over = 1.0 + 1.5 * strength
    gain = np.clip(1 - over * noise / (mag + 1e-9), 1.0 - 0.8 * strength, 1.0)
    # smooth across time so the gate does not flutter
    gain = signal.convolve2d(gain, np.ones((1, 3)) / 3, mode="same", boundary="symm")
    _, y = signal.istft(Z * gain, fs=sr, nperseg=2048, noverlap=1536)
    y = y[: len(x)]
    if len(y) < len(x):
        y = np.pad(y, (0, len(x) - len(y)))
    return y.astype(np.float32)


def compress(x: np.ndarray, threshold_db: float = -22, ratio: float = 2.5, attack_ms: float = 15, release_ms: float = 160, sr: int = SR) -> np.ndarray:
    env = np.abs(x)
    a = np.exp(-1 / (attack_ms * 1e-3 * sr))
    r = np.exp(-1 / (release_ms * 1e-3 * sr))
    sm = np.zeros_like(env)
    prev = 0.0
    # vectorised-enough: loop in blocks of 1 sample is slow; use scipy lfilter for the release path approximation
    sm = signal.lfilter([1 - r], [1, -r], env)
    sm = np.maximum(sm, signal.lfilter([1 - a], [1, -a], env))
    db = 20 * np.log10(np.maximum(sm, 1e-7))
    over = np.maximum(db - threshold_db, 0)
    gain_db = -over * (1 - 1 / ratio)
    return (x * 10 ** (gain_db / 20)).astype(np.float32)


def reverb(x: np.ndarray, seconds: float = 1.6, wet: float = 0.18, sr: int = SR, seed: int = 7) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(seconds * sr)
    t = np.arange(n) / sr
    ir = rng.normal(0, 1, n) * np.exp(-t / (seconds / 4.5))
    sos = signal.butter(1, 5500, "lowpass", fs=sr, output="sos")
    ir = signal.sosfilt(sos, ir)
    ir[:int(0.012 * sr)] *= np.linspace(0, 1, int(0.012 * sr))  # pre-delay softening
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    w = signal.fftconvolve(x, ir)[: len(x)]
    return ((1 - wet) * x + wet * w).astype(np.float32)


def duck(music: np.ndarray, vocal: np.ndarray, amount_db: float = 6.0, sr: int = SR) -> np.ndarray:
    """Lower the accompaniment while the singer is active."""
    env = np.abs(vocal)
    sm = signal.lfilter([1 - 0.9995], [1, -0.9995], env)
    peak = np.percentile(sm, 95) + 1e-9
    act = np.clip(sm / (0.35 * peak), 0, 1)
    gain = 10 ** (-amount_db * act / 20)
    gain = signal.lfilter([1 - 0.9990], [1, -0.9990], gain)
    return (music * (gain[:, None] if music.ndim == 2 else gain)).astype(np.float32)


def loudness_lufs(x: np.ndarray, sr: int = SR) -> float:
    return float(pyln.Meter(sr).integrated_loudness(x.astype(np.float64)))


def normalise_lufs(x: np.ndarray, target: float = -16.0, sr: int = SR) -> np.ndarray:
    cur = loudness_lufs(x, sr)
    if not np.isfinite(cur):
        return x
    return (x * 10 ** ((target - cur) / 20)).astype(np.float32)


def pan(x: np.ndarray, position: float) -> np.ndarray:
    """Constant-power pan of a mono signal: -1 hard left, 0 centre, +1 hard right. Returns (n, 2)."""
    theta = (float(np.clip(position, -1, 1)) + 1) * np.pi / 4
    return np.stack([x * np.cos(theta), x * np.sin(theta)], axis=1).astype(np.float32)


def true_peak_dbtp(x: np.ndarray) -> float:
    """Inter-sample (true) peak estimate: 4x oversampled, in dB relative to full scale."""
    a = x if x.ndim == 2 else x[:, None]
    up = signal.resample_poly(a, 4, 1, axis=0)
    return float(20 * np.log10(max(np.max(np.abs(up)), 1e-9)))


def limit(x: np.ndarray, ceiling_db: float = -1.0) -> np.ndarray:
    """Soft-knee peak limiter with a TRUE-PEAK guard. Stereo is limited with one linked gain so the image does not
    shift; the final step lowers the whole file if the oversampled peak still exceeds the ceiling."""
    c = 10 ** (ceiling_db / 20)
    mag = np.max(np.abs(x), axis=1) if x.ndim == 2 else np.abs(x)
    shaped = np.where(mag > 0.8 * c, 0.8 * c + 0.2 * c * np.tanh((mag - 0.8 * c) / (0.2 * c)), mag)
    gain = np.where(mag > 1e-9, shaped / np.maximum(mag, 1e-9), 1.0).astype(np.float32)
    y = (x * (gain[:, None] if x.ndim == 2 else gain)).astype(np.float32)
    tp = true_peak_dbtp(y)
    if tp > ceiling_db:
        y = (y * 10 ** ((ceiling_db - tp - 0.05) / 20)).astype(np.float32)
    return y


def _ir(seconds: float, seed: int, sr: int = SR) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(seconds * sr)
    t = np.arange(n) / sr
    ir = rng.normal(0, 1, n) * np.exp(-t / (seconds / 4.5))
    ir = signal.sosfilt(signal.butter(1, 5500, "lowpass", fs=sr, output="sos"), ir)
    ir[: int(0.012 * sr)] *= np.linspace(0, 1, int(0.012 * sr))
    return ir / (np.sqrt(np.sum(ir ** 2)) + 1e-9)


def reverb_tail_stereo(x: np.ndarray, seconds: float, sr: int = SR) -> np.ndarray:
    """Wet reverb of a mono signal as (n, 2) with two DIFFERENT tails, so the room is wide while the dry signal stays put."""
    left = signal.fftconvolve(x, _ir(seconds, 7, sr))[: len(x)]
    right = signal.fftconvolve(x, _ir(seconds, 8, sr))[: len(x)]
    return np.stack([left, right], axis=1).astype(np.float32)


def reverb_stereo_bus(x: np.ndarray, seconds: float, wet: float, sr: int = SR) -> np.ndarray:
    """Reverb for a stereo bus: each channel gets its own tail (decorrelated), mixed with the dry bus."""
    out = np.empty_like(x)
    for ch, seed in ((0, 11), (1, 12)):
        out[:, ch] = (1 - wet) * x[:, ch] + wet * signal.fftconvolve(x[:, ch], _ir(seconds, seed, sr))[: len(x)]
    return out.astype(np.float32)


def trim_silence(x: np.ndarray, sr: int = SR, threshold_db: float = -50.0, keep_lead: float = 0.25, keep_tail: float = 1.0, max_lead: float = 0.4, max_tail: float = 1.5) -> tuple[np.ndarray, dict]:
    """Cuts dead air at the start and end only (never inside the song): leading silence beyond `max_lead` seconds and
    trailing silence beyond `max_tail` are shortened to `keep_lead` / `keep_tail`, and the cut ends fade in/out."""
    m = x.mean(axis=1) if x.ndim == 2 else x
    frame = sr // 20
    n = len(m) // frame
    if n < 4:
        return x, {"trimmed_lead_s": 0.0, "trimmed_tail_s": 0.0}
    rms = np.array([np.sqrt(np.mean(m[i * frame : (i + 1) * frame] ** 2)) for i in range(n)])
    live = np.where(20 * np.log10(np.maximum(rms, 1e-7)) > threshold_db)[0]
    if len(live) == 0:
        return x, {"trimmed_lead_s": 0.0, "trimmed_tail_s": 0.0}
    lead_s, tail_s = live[0] * frame / sr, (n - 1 - live[-1]) * frame / sr
    start = int(max(0.0, lead_s - keep_lead) * sr) if lead_s > max_lead else 0
    end = len(x) - int(max(0.0, tail_s - keep_tail) * sr) if tail_s > max_tail else len(x)
    out = x[start:end].copy()
    f = min(int(0.02 * sr), len(out) // 4)
    ramp = np.linspace(0, 1, f, dtype=np.float32)
    if start > 0 and f:
        out[:f] *= ramp[:, None] if out.ndim == 2 else ramp
    if end < len(x) and f:
        out[-f:] *= ramp[::-1][:, None] if out.ndim == 2 else ramp[::-1]
    return out, {"trimmed_lead_s": round(start / sr, 2), "trimmed_tail_s": round((len(x) - end) / sr, 2)}
