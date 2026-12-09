"""Mode A: the singer's OWN voice, cleaned, with accompaniment arranged FROM their performance.

The recording is never re-sung or time-stretched. It is placed on the timeline after an instrumental
intro, and every instrument is generated from what was analysed: the tanpura from the estimated tonic,
the harmonium from the sung notes, bansuri fills in the pauses, and tabla/manjira only if the singing has
a measurable beat (otherwise the arrangement stays sparse and free-tempo)."""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field

import librosa
import numpy as np

from . import dsp, synth
from .analysis import Analysis, analyse
from .audio_io import SR
from .styles import Style

ENHANCEMENT = {  # denoise strength, compress ratio, presence dB
    "natural": (0.0, 1.0, 0.0),
    "balanced": (0.4, 2.2, 1.5),
    "studio": (0.7, 3.0, 2.5),
}
INTRO_S = 7.0
OUTRO_S = 6.0
SA_RATIOS = [1.0, 9 / 8, 5 / 4, 3 / 2, 5 / 3]  # Sa Re Ga Pa Dha (bhoopali-like, safe over most bhajan keys)


@dataclass
class ModeAResult:
    audio: np.ndarray
    vocal_only: np.ndarray
    accompaniment: np.ndarray
    report: dict = field(default_factory=dict)


def clean_vocal(y: np.ndarray, level: str) -> np.ndarray:
    d, ratio, presence = ENHANCEMENT[level]
    x = dsp.highpass(y, 80)
    x = dsp.denoise(x, d)
    if ratio > 1:
        x = dsp.compress(x, ratio=ratio)
    if presence:
        x = dsp.eq_presence(x, presence)
    return x


def _notes(a: Analysis) -> list[tuple[float, float, float]]:
    """(start_s, end_s, hz) of stable sung notes. A new note starts when pitch moves more than 100 cents."""
    out: list[tuple[float, float, float]] = []
    f0, t = a.f0, a.times
    i, n = 0, len(f0)
    while i < n:
        if np.isnan(f0[i]):
            i += 1
            continue
        j = i
        vals = [f0[i]]
        while j + 1 < n and not np.isnan(f0[j + 1]) and abs(1200 * np.log2(f0[j + 1] / np.median(vals))) < 100:
            j += 1
            vals.append(f0[j])
        if t[j] - t[i] >= 0.25:
            out.append((float(t[i]), float(t[j]), float(np.median(vals))))
        i = j + 1
    return out


def _snap_semitone(hz: float, sa_hz: float) -> float:
    """The harmonium is a fixed-pitch instrument: snap to the nearest semitone ABOVE the singer's Sa."""
    semis = round(12 * np.log2(hz / sa_hz))
    return float(sa_hz * 2 ** (semis / 12))


def _beat_grid(y22: np.ndarray, a: Analysis, start: float, end: float) -> np.ndarray:
    period = 60.0 / a.tempo_bpm
    oenv = librosa.onset.onset_strength(y=y22, sr=22050)
    ft = librosa.times_like(oenv, sr=22050)
    best, best_off = -1.0, 0.0
    for off in np.linspace(0, period, 24, endpoint=False):
        grid = np.arange(off, a.duration, period)
        score = float(np.interp(grid, ft, oenv).sum())
        if score > best:
            best, best_off = score, off
    return np.arange(best_off, end - start, period)


def build_accompaniment(y: np.ndarray, a: Analysis, style: Style, instruments: tuple[str, ...], seed_bytes: bytes) -> tuple[np.ndarray, dict]:
    rng = np.random.default_rng(int.from_bytes(hashlib.sha256(seed_bytes).digest()[:8], "little"))
    total = INTRO_S + a.duration + OUTRO_S
    buf = np.zeros(int(total * SR) + SR, dtype=np.float32)
    rendered = {"tanpura", "harmonium", "bansuri", "tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj"}
    notes_log: dict = {"instruments": list(instruments), "not_rendered": sorted(set(instruments) - rendered)}
    sa = a.tonic_hz or 130.8

    if "tanpura" in instruments:
        buf[: int(total * SR)] += synth.tanpura_cycle(sa, total, rng) * 1.0

    # Sung-note-following harmonium, plus a held Sa/Pa chord in the intro and outro.
    if "harmonium" in instruments:
        notes = _notes(a)
        hnotes = 0
        for s, e, hz in notes:
            f = _snap_semitone(hz, sa) / 2  # one octave under the voice so it supports rather than doubles
            f = max(f, 80.0)
            clip = synth.harmonium_note(f, (e - s) + 0.15)
            synth.place(buf, clip, INTRO_S + s + 0.04, 0.55)
            hnotes += 1
        for t0, dur in ((0.8, INTRO_S - 1.2), (INTRO_S + a.duration + 0.3, OUTRO_S - 0.8)):
            for ratio in (1.0, 1.5):
                synth.place(buf, synth.harmonium_note(sa * ratio, dur), t0, 0.35)
        notes_log["harmonium_notes"] = hnotes

    # Bansuri: a short pentatonic phrase in each pause longer than 1.2 s, and one phrase at the end of the intro.
    if "bansuri" in instruments:
        gaps: list[tuple[float, float]] = [(0.5, INTRO_S - 0.3)]
        for p, q in zip(a.phrases, a.phrases[1:]):
            gaps.append((INTRO_S + p.end + 0.15, INTRO_S + q.start - 0.1))
        gaps.append((INTRO_S + a.duration + 0.4, INTRO_S + a.duration + OUTRO_S - 0.6))
        fills = 0
        for g0, g1 in gaps:
            if g1 - g0 < 1.2:
                continue
            t = g0 + 0.15
            idx = int(rng.integers(0, len(SA_RATIOS)))
            while t < g1 - 0.5:
                step = int(rng.choice([-1, 1, 1, 2]))
                idx = int(np.clip(idx + step, 0, len(SA_RATIOS) - 1))
                dur = float(rng.choice([0.45, 0.6, 0.9]))
                dur = min(dur, g1 - t)
                synth.place(buf, synth.bansuri_note(sa * 4 * SA_RATIOS[idx], dur, rng), t, 0.5)
                t += dur * 0.95
                fills += 1
        notes_log["bansuri_notes"] = fills

    # Percussion only when the singing really has a beat.
    percussion = {"tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj"} & set(instruments)
    if percussion and not a.free_tempo and a.tempo_bpm:
        y22 = librosa.resample(y, orig_sr=SR, target_sr=22050)
        grid = _beat_grid(y22, a, 0.0, a.duration)
        pattern = [("B", "D"), ("D",), ("D",), ("B",), ("D",), ("D",), ("B", "D"), ("D",)]  # keherwa-like 8 beats
        bayan, dayan, man = synth.tabla_bayan(rng), synth.tabla_dayan(rng), synth.manjira_hit(rng)
        hits = 0
        end_t = a.duration
        for i, bt in enumerate(grid):
            if bt > end_t:
                break
            for h in pattern[i % 8]:
                synth.place(buf, bayan if h == "B" else dayan, INTRO_S + bt, 0.5 if h == "B" else 0.35)
                hits += 1
            if "manjira" in percussion and i % 2 == 1:
                synth.place(buf, man, INTRO_S + bt, 0.25)
        notes_log["percussion"] = f"keherwa-like at {a.tempo_bpm:.0f} BPM, {hits} strokes"
    elif percussion:
        notes_log["percussion"] = f"skipped: free tempo (rhythm confidence {a.rhythm_confidence:.2f}); a fixed beat would not follow the singing"

    return buf[: int(total * SR)], notes_log


def run(y: np.ndarray, style: Style, instruments: tuple[str, ...] | None = None, enhancement: str = "balanced", reverb_wet: float = 0.16, tonic_note: str | None = None) -> ModeAResult:
    a = analyse(y)
    if tonic_note:  # the singer (or a tester) states Sa: it overrides the estimate
        from .analysis import NOTE_NAMES
        pc = NOTE_NAMES.index(tonic_note)
        low = float(np.nanpercentile(librosa.hz_to_midi(a.f0[~np.isnan(a.f0)]), 15)) if a.voiced_ratio > 0 else 55.0
        m = pc + 12 * np.floor((low - pc) / 12)
        if m > low:
            m -= 12
        a.tonic_hz, a.tonic_name, a.tonic_confidence = float(librosa.midi_to_hz(m)), tonic_note, 1.0
    inst = instruments if instruments else style.instruments
    vocal = clean_vocal(y, enhancement)

    pad_in, pad_out = int(INTRO_S * SR), int(OUTRO_S * SR)
    vocal_tl = np.concatenate([np.zeros(pad_in, np.float32), vocal, np.zeros(pad_out, np.float32)])
    acc, log = build_accompaniment(y, a, style, inst, y[:4096].tobytes())
    acc = acc[: len(vocal_tl)]
    if len(acc) < len(vocal_tl):
        acc = np.pad(acc, (0, len(vocal_tl) - len(acc)))

    # Balance: voice first. Voice at -17 LUFS, instruments about 9 dB under it, ducked a further 5 dB while singing.
    v = dsp.normalise_lufs(vocal_tl, -17.0)
    if np.max(np.abs(acc)) > 0:
        m = dsp.normalise_lufs(acc, -27.0)
    else:
        m = acc
    m = dsp.duck(m, v, 5.0)
    v_fx = dsp.reverb(v, 1.5, reverb_wet)
    m_fx = dsp.reverb(m, 2.2, 0.22)
    mix = v_fx + m_fx
    # fade out the tail
    fade = int(2.5 * SR)
    mix[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    mix = dsp.normalise_lufs(mix, -16.0)
    mix = dsp.limit(mix, -1.0)
    return ModeAResult(mix, v_fx, m_fx, {"analysis": a.summary(), "arrangement": log, "enhancement": enhancement})
