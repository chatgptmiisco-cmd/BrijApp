"""Decode any common audio file to mono float32, write WAV/MP3. FFmpeg comes from imageio-ffmpeg
(a pinned static binary) unless FFMPEG_BIN is set, so no system install is needed."""
from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 44100  # internal working rate
MAX_SECONDS = 180
MIN_SECONDS = 3


def ffmpeg_bin() -> str:
    env = os.environ.get("FFMPEG_BIN")
    if env:
        return env
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


class AudioError(ValueError):
    """The input cannot be used (undecodable, too short/long). Message is safe to show."""


def load_mono(path: str | Path, sr: int = SR) -> np.ndarray:
    """Decodes by CONTENT (not file name) through FFmpeg and returns mono float32 at `sr`."""
    path = Path(path)
    if not path.is_file():
        raise AudioError("file not found")
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "d.wav"
        cmd = [ffmpeg_bin(), "-v", "error", "-y", "-i", str(path), "-vn", "-ac", "1", "-ar", str(sr), "-c:a", "pcm_f32le", str(out)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0 or not out.exists():
            raise AudioError("could not decode audio")
        data, _ = sf.read(out, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    seconds = len(data) / sr
    if seconds < MIN_SECONDS:
        raise AudioError("recording too short")
    if seconds > MAX_SECONDS:
        raise AudioError("recording too long")
    if not np.isfinite(data).all():
        raise AudioError("invalid samples")
    return data


def load_stereo(path: str | Path, sr: int = SR) -> np.ndarray:
    """Decodes by content and returns float32 stereo, shape (n, 2). Mono input is duplicated to both channels."""
    path = Path(path)
    if not path.is_file():
        raise AudioError("file not found")
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "d.wav"
        cmd = [ffmpeg_bin(), "-v", "error", "-y", "-i", str(path), "-vn", "-ac", "2", "-ar", str(sr), "-c:a", "pcm_f32le", str(out)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0 or not out.exists():
            raise AudioError("could not decode audio")
        data, _ = sf.read(out, dtype="float32", always_2d=True)
    if data.shape[1] == 1:
        data = np.repeat(data, 2, axis=1)
    if not np.isfinite(data).all():
        raise AudioError("invalid samples")
    return data


def write_wav(path: str | Path, x: np.ndarray, sr: int = SR) -> None:
    sf.write(str(path), x.astype(np.float32), sr, subtype="PCM_16")


def write_mp3(path: str | Path, x: np.ndarray, sr: int = SR, bitrate: str = "192k") -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "m.wav"
        sf.write(str(wav), x.astype(np.float32), sr, subtype="PCM_16")
        cmd = [ffmpeg_bin(), "-v", "error", "-y", "-i", str(wav), "-c:a", "libmp3lame", "-b:a", bitrate, str(path)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            raise AudioError(f"mp3 export failed: {r.stderr[:200]}")
