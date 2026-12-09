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
    return (music * gain).astype(np.float32)


def loudness_lufs(x: np.ndarray, sr: int = SR) -> float:
    return float(pyln.Meter(sr).integrated_loudness(x.astype(np.float64)))


def normalise_lufs(x: np.ndarray, target: float = -16.0, sr: int = SR) -> np.ndarray:
    cur = loudness_lufs(x, sr)
    if not np.isfinite(cur):
        return x
    return (x * 10 ** ((target - cur) / 20)).astype(np.float32)


def limit(x: np.ndarray, ceiling_db: float = -1.0) -> np.ndarray:
    """Soft-knee peak limiter: tanh-shapes only the samples that exceed the ceiling."""
    c = 10 ** (ceiling_db / 20)
    y = x.copy()
    over = np.abs(y) > 0.8 * c
    y[over] = np.sign(y[over]) * (0.8 * c + 0.2 * c * np.tanh((np.abs(y[over]) - 0.8 * c) / (0.2 * c)))
    return np.clip(y, -c, c).astype(np.float32)
