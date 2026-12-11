"""Mode B: an AI-SUNG version built from the person's recording and CONFIRMED lyrics.

Singing synthesis is delegated to a provider that really sings (ACE-Step 'cover'). Text-to-speech is never used. The
result is always labelled AI-generated. Whether the original tune is followed is a property of the provider and is
reported as 'unverified' until measured; it is never promised to the user.

Output stays STEREO; leading and trailing dead air is trimmed; loudness is -16 LUFS (the same as Mode A) with a
-1 dBTP true-peak ceiling."""
from __future__ import annotations

import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from . import dsp
from .audio_io import SR, AudioError, load_mono, load_stereo
from .providers import CoverProvider, CoverRequest
from .styles import Style

VOICE_WORDS = {
    "male": "male devotional singer",
    "female": "female devotional singer",
    "duet": "male and female duet",
    "group": "group kirtan chorus with call and response",
    "soft": "soft gentle devotional voice",
    "classical": "classical-inspired devotional voice with slow ornaments",
    "energetic": "energetic devotional voice",
}
INSTRUMENT_WORDS = {
    "harmonium": "harmonium", "bansuri": "bansuri bamboo flute", "tabla": "tabla", "tanpura": "tanpura drone",
    "manjira": "manjira", "dholak": "dholak", "kartal": "kartal", "mridangam": "mridangam", "sarangi": "sarangi",
}
MAX_SOURCE_S = 75.0   # CPU generation is slow (about 7x real time): longer recordings are refused up front, not half-run


@dataclass
class ModeBResult:
    audio: np.ndarray       # (n, 2) stereo
    report: dict = field(default_factory=dict)


def build_caption(style: Style, voice: str, instruments: tuple[str, ...] | None = None) -> str:
    inst = instruments if instruments else style.instruments
    words = ", ".join(INSTRUMENT_WORDS[i] for i in inst if i in INSTRUMENT_WORDS)
    return (
        f"natural Indian devotional singing with clear Hindi pronunciation, {VOICE_WORDS.get(voice, VOICE_WORDS['soft'])}, "
        f"{style.caption}, with {words}. Use the supplied lyrics exactly, with no substitutions."
    )


def run(source: Path, lyrics: str, style: Style, provider: CoverProvider, voice: str = "soft", language: str = "hi", cover_strength: float = 0.8, work: Path | None = None, seed: int | None = None, instruments: tuple[str, ...] | None = None, steps: int | None = None) -> ModeBResult:
    if not lyrics.strip():
        raise ValueError("Mode B needs confirmed lyrics")
    if not provider.capabilities.cover:
        raise ValueError(f"{provider.capabilities.name} cannot follow a recording")
    y = load_mono(source)  # validates by decoding
    dur = len(y) / SR
    if dur > MAX_SOURCE_S:
        raise ValueError("recording too long for AI voice")
    work = work or Path(tempfile.mkdtemp(prefix="bhajan-b-"))
    req = CoverRequest(source, build_caption(style, voice, instruments), lyrics, language, dur, cover_strength, seed, steps)
    t0 = time.time()
    res = provider.generate_cover(req, work)
    try:
        out = load_stereo(res.audio_path)
    except AudioError as e:
        raise ValueError(f"provider returned unusable audio: {e}") from e
    out = np.stack([dsp.highpass(out[:, 0], 40), dsp.highpass(out[:, 1], 40)], axis=1)
    out, trimmed = dsp.trim_silence(out)
    out = dsp.normalise_lufs(out, -16.0)
    out = dsp.limit(out, -1.0)
    return ModeBResult(out, {
        "provider": res.provider, "model": res.model, "task": "cover", "settings": res.settings, "trim": trimmed,
        "input_duration_s": round(dur, 2), "output_duration_s": round(len(out) / SR, 2),
        "provider_seconds": round(res.elapsed_s, 1), "total_seconds": round(time.time() - t0, 1),
        "ai_generated": True, "keeps_source_vocal": provider.capabilities.keeps_source_vocal,
        "melody_fidelity": provider.capabilities.melody_fidelity,
        "verified_by_execution": provider.capabilities.verified_by_execution,
    })
