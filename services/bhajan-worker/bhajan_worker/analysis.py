"""Melody, tonic, phrase and rhythm analysis of an unaccompanied vocal. Honest about confidence:
a free-tempo recording is reported as such and no beat is invented."""
from __future__ import annotations

from dataclasses import dataclass, field

import librosa
import numpy as np

from .audio_io import SR

HOP = 512
NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


@dataclass
class Phrase:
    start: float
    end: float


@dataclass
class Analysis:
    duration: float
    f0: np.ndarray            # Hz per hop, NaN when unvoiced
    times: np.ndarray         # seconds per hop
    rms: np.ndarray           # per hop
    voiced_ratio: float
    tonic_hz: float | None    # estimated Sa (approximate)
    tonic_name: str | None
    tonic_confidence: float   # 0..1 share of voiced time on that pitch class
    tempo_bpm: float | None
    rhythm_confidence: float  # 0..1; low means free tempo
    free_tempo: bool
    phrases: list[Phrase] = field(default_factory=list)
    noise_floor_db: float = -90.0
    clipping_ratio: float = 0.0

    def summary(self) -> dict:
        return {
            "duration_s": round(self.duration, 2),
            "voiced_ratio": round(self.voiced_ratio, 3),
            "tonic": self.tonic_name,
            "tonic_hz": None if self.tonic_hz is None else round(self.tonic_hz, 2),
            "tonic_confidence": round(self.tonic_confidence, 3),
            "tonic_reliable": self.tonic_confidence >= 0.45,
            "tempo_bpm": None if self.tempo_bpm is None else round(self.tempo_bpm, 1),
            "rhythm_confidence": round(self.rhythm_confidence, 3),
            "free_tempo": self.free_tempo,
            "phrases": len(self.phrases),
            "noise_floor_db": round(self.noise_floor_db, 1),
            "clipping_ratio": round(self.clipping_ratio, 5),
        }


def analyse(y: np.ndarray, sr: int = SR) -> Analysis:
    y22 = librosa.resample(y, orig_sr=sr, target_sr=22050)
    sr2 = 22050
    hop = 256
    f0, voiced, _ = librosa.pyin(y22, fmin=librosa.note_to_hz("C2"), fmax=librosa.note_to_hz("C6"), sr=sr2, frame_length=2048, hop_length=hop)
    times = librosa.times_like(f0, sr=sr2, hop_length=hop)
    f0 = np.where(voiced, f0, np.nan)
    rms = librosa.feature.rms(y=y22, frame_length=2048, hop_length=hop)[0][: len(f0)]
    voiced_ratio = float(np.mean(~np.isnan(f0)))

    tonic_hz, tonic_name, tconf = _tonic(f0)
    phrases = _phrases(rms, times, sr2, hop)
    tempo, rconf = _rhythm(y22, sr2)
    free = rconf < 0.5

    db = 20 * np.log10(np.maximum(rms, 1e-7))
    noise_floor = float(np.percentile(db, 10))
    clipping = float(np.mean(np.abs(y) >= 0.999))
    return Analysis(len(y) / sr, f0, times, rms, voiced_ratio, tonic_hz, tonic_name, tconf, tempo, rconf, free, phrases, noise_floor, clipping)


def _tonic(f0: np.ndarray) -> tuple[float | None, str | None, float]:
    """Estimated Sa as (Hz, pitch-class name, confidence).

    1. The pitch CLASS: Sa is sung often, its fifth (Pa) is present, the tritone above it is rare, and an ending note
       is often Sa.
    2. The OCTAVE: the Sa instance nearest to the singer's low pitch (15th percentile), never an octave away. (An older
       rule forced Sa at or below that pitch, which pushed a singer who chants ON Sa a whole octave under their voice.)
    3. The FREQUENCY: the singer's real centre of that note (median of the frames within 70 cents), not the nearest
       equal-tempered note, so a tanpura built on it is in tune with this voice.
    """
    v = f0[~np.isnan(f0)]
    if len(v) < 20:
        return None, None, 0.0
    midi = librosa.hz_to_midi(v)
    pc = np.mod(np.round(midi), 12).astype(int)
    hist = np.bincount(pc, minlength=12).astype(float)
    tail = pc[-max(10, len(pc) // 12):]
    hist += np.bincount(tail, minlength=12) * 1.5
    score = np.array([hist[c] + 0.6 * hist[(c + 7) % 12] - 0.4 * hist[(c + 6) % 12] for c in range(12)])
    best = int(np.argmax(score))
    conf = float(np.clip(score[best] / (hist.sum() + 1e-9), 0, 1))
    low = float(np.percentile(midi, 15))
    m = best + 12 * round((low - best) / 12)
    near = midi[np.abs(midi - m) <= 0.7]
    centre = float(np.median(near)) if len(near) >= 10 else float(m)
    return float(librosa.midi_to_hz(centre)), NOTE_NAMES[best], conf


def _phrases(rms: np.ndarray, times: np.ndarray, sr: int, hop: int) -> list[Phrase]:
    db = 20 * np.log10(np.maximum(rms, 1e-7))
    thr = max(np.percentile(db, 20) + 8, np.max(db) - 40)
    active = db > thr
    out: list[Phrase] = []
    i, n = 0, len(active)
    gap = int(0.45 * sr / hop)
    while i < n:
        if not active[i]:
            i += 1
            continue
        j = i
        last = i
        while j < n and (active[j] or j - last <= gap):
            if active[j]:
                last = j
            j += 1
        if (last - i) * hop / sr >= 0.4:
            out.append(Phrase(float(times[i]), float(times[min(last, n - 1)])))
        i = j
    return out


def _rhythm(y: np.ndarray, sr: int) -> tuple[float | None, float]:
    """Beat regularity from onset strength. Singing without instruments usually has no steady beat:
    confidence is the autocorrelation peak strength of the onset envelope, 0..1."""
    oenv = librosa.onset.onset_strength(y=y, sr=sr)
    if len(oenv) < 50 or np.std(oenv) < 1e-6:
        return None, 0.0
    ac = librosa.autocorrelate(oenv - oenv.mean(), max_size=len(oenv) // 2)
    ac = ac / (ac[0] + 1e-9)
    fps = sr / 512
    lo, hi = int(fps * 60 / 160), int(fps * 60 / 50)  # 50..160 BPM
    seg = ac[lo:hi]
    if len(seg) == 0:
        return None, 0.0
    k = int(np.argmax(seg))
    conf = float(np.clip(seg[k] * 1.6, 0, 1))
    bpm = 60.0 * fps / (lo + k)
    return float(bpm), conf
