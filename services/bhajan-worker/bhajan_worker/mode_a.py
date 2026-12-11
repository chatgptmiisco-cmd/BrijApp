"""Mode A: the singer's OWN voice, cleaned, with accompaniment arranged FROM their performance, in stereo.

The recording is never re-sung or time-stretched. It is placed on the timeline after a SHORT instrumental intro
(proportional to the recording) and every instrument is generated from what was analysed: the tanpura from the
estimated tonic (tuned to this voice), the harmonium following the sung phrases in legato, the bansuri answering in
the pauses with a phrase shaped by what was just sung, and tabla/manjira only if the singing has a measurable beat
(otherwise the arrangement stays sparse and free-tempo; no beat is ever forced on irregular singing).

Stereo: the vocal is dead centre (identical in both channels); instruments sit at fixed positions around it; the room
reverb is wide (different left/right tails) while the dry voice stays put. Optional, OFF by default: gentle pitch
correction (`tune`), limited to a few cents per note so the singer's natural devotional expression is kept."""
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
SCALE = [0, 2, 4, 7, 9]          # Sa Re Ga Pa Dha, a pentatonic set that is safe over most bhajan keys
PANS = {"harmonium": -0.25, "bansuri": 0.30, "bayan": -0.15, "dayan": 0.20, "manjira": 0.45}
MAX_TUNE_CENTS = 25.0


def intro_outro_seconds(duration_s: float) -> tuple[float, float]:
    """Instrumental lead-in and tail in proportion to the recording: about 18% and 20% of it, never shorter than a
    breath (2.5 s / 3 s) and never long enough to bore (8 s each). A 15 s recording gets about 2.7 s and 3 s."""
    return float(np.clip(0.18 * duration_s, 2.5, 8.0)), float(np.clip(0.20 * duration_s, 3.0, 8.0))


@dataclass
class ModeAResult:
    audio: np.ndarray          # (n, 2) stereo
    vocal_only: np.ndarray     # mono, the voice alone on the final timeline (for balance checks)
    accompaniment: np.ndarray  # (n, 2), the instruments alone on the final timeline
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


def _smooth_notes(notes: list[tuple[float, float, float]], min_len: float = 0.45, join_gap: float = 0.3, join_cents: float = 250.0) -> list[tuple[float, float, float]]:
    """Merges the jitter of one sustained sung note into one note, so an accompanist follows the MELODY instead of every
    wobble: neighbours closer than `join_gap` seconds and `join_cents` cents apart become one note (duration-weighted
    pitch), and a note shorter than `min_len` joins the previous one."""
    out: list[list[float]] = []
    for s, e, hz in notes:
        if out:
            ps, pe, phz = out[-1]
            close = (s - pe) <= join_gap and abs(1200 * np.log2(hz / phz)) <= join_cents
            if close or (e - s) < min_len:
                w1, w2 = pe - ps, e - s
                out[-1] = [ps, e, float(np.exp((w1 * np.log(phz) + w2 * np.log(hz)) / (w1 + w2)))]
                continue
        out.append([s, e, hz])
    return [(a, b, c) for a, b, c in out]


def _snap_semitone(hz: float, sa_hz: float) -> float:
    """The harmonium is a fixed-pitch instrument: snap to the nearest semitone of the singer's own Sa."""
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


def _bansuri_response(last_notes: list[tuple[float, float, float]], sa: float, rng: np.random.Generator, room_s: float) -> tuple[list[float], list[float]] | None:
    """A short answer to the phrase just sung. If the singer ended going UP, the flute comes DOWN to Sa; if the singer
    ended going down or stayed on one note, the flute rises a little and settles on Sa. Notes come from the pentatonic set
    over the singer's own Sa, in the flute's range, with the last note the longest. None when there is no room."""
    if room_s < 1.4:
        return None
    base = synth.fold_into(sa, 330.0, 660.0)
    freqs_in = [hz for _, _, hz in last_notes[-3:]]
    up = len(freqs_in) >= 2 and freqs_in[-1] > freqs_in[0] * 1.03
    if up:
        patterns = [[3, 2, 1, 0], [4, 3, 2, 0]]
    else:
        patterns = [[0, 1, 2, 1, 0], [0, 2, 1, 0]]
    idx = patterns[int(rng.integers(0, len(patterns)))]
    weights = np.array([0.55] * (len(idx) - 1) + [1.2])
    total = min(room_s - 0.5, 3.0, float(weights.sum()))
    durs = list(weights * (total / weights.sum()))
    freqs = [base * 2 ** (SCALE[i] / 12) for i in idx]
    return freqs, durs


def _tune_vocal(y: np.ndarray, a: Analysis, sa_hz: float, strength: float) -> tuple[np.ndarray, dict]:
    """OPTIONAL gentle pitch correction. Each stable sung note is moved toward the nearest semitone of the singer's own
    Sa by at most MAX_TUNE_CENTS x strength (usually a few cents), with short crossfades. Notes already within 8 cents
    are left alone. Nothing is quantised or re-timed, so ornaments and the natural wobble of devotional singing stay."""
    out = y.copy()
    changed = 0
    pad = int(0.05 * SR)
    for s, e, hz in _notes(a):
        tgt = sa_hz * 2 ** (round(12 * np.log2(hz / sa_hz)) / 12)
        err = 1200 * np.log2(tgt / hz)
        shift = float(np.clip(err * strength, -MAX_TUNE_CENTS * strength, MAX_TUNE_CENTS * strength))
        if abs(shift) < 8 * max(strength, 0.01):
            continue
        i0, i1 = max(0, int(s * SR) - pad), min(len(y), int(e * SR) + pad)
        seg = y[i0:i1]
        if len(seg) < 4096:
            continue
        sh = librosa.effects.pitch_shift(seg, sr=SR, n_steps=shift / 100.0)
        w = np.ones(len(seg))
        w[:pad] = np.linspace(0, 1, pad)
        w[-pad:] = np.linspace(1, 0, pad)
        out[i0:i1] = seg * (1 - w) + sh[: len(seg)] * w
        changed += 1
    return out.astype(np.float32), {"tuned_notes": changed, "max_shift_cents": MAX_TUNE_CENTS * strength}


def build_accompaniment(y: np.ndarray, a: Analysis, style: Style, instruments: tuple[str, ...], seed_bytes: bytes, intro_s: float, outro_s: float) -> tuple[np.ndarray, dict]:
    """The instruments alone as (n, 2) stereo on the final timeline, plus a log of what was and was not played."""
    rng = np.random.default_rng(int.from_bytes(hashlib.sha256(seed_bytes).digest()[:8], "little"))
    total = intro_s + a.duration + outro_s
    n = int(total * SR) + SR
    stereo = np.zeros((n, 2), dtype=np.float32)
    rendered = {"tanpura", "harmonium", "bansuri", "tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj"}
    log: dict = {"instruments": list(instruments), "not_rendered": sorted(set(instruments) - rendered)}
    sa = a.tonic_hz or 130.8
    end_voice = intro_s + a.duration

    def add_mono(name: str, buf: np.ndarray, gain: float) -> None:
        st = dsp.pan(buf[:n], PANS[name]) * gain
        stereo[: len(st)] += st

    if "tanpura" in instruments:
        tp = synth.tanpura_stereo(sa, total, rng)
        stereo[: len(tp)] += tp[:n]

    if "harmonium" in instruments:
        hbuf = np.zeros(n, dtype=np.float32)
        merged = _smooth_notes(_notes(a))
        # Phrase by phrase: smoothed notes as one legato line an octave-folded into the harmonium's own range.
        used = 0
        for ph in a.phrases or []:
            seq = [(s, e, hz) for s, e, hz in merged if s >= ph.start - 0.05 and s <= ph.end]
            if not seq:
                continue
            freqs = [synth.fold_into(_snap_semitone(hz, sa), 116.0, 311.0) for _, _, hz in seq]
            durs = [max(0.3, (seq[i + 1][0] if i + 1 < len(seq) else seq[i][1]) - seq[i][0]) for i in range(len(seq))]
            clip = synth.harmonium_phrase(freqs, durs, sum(durs))
            synth.place(hbuf, clip, intro_s + seq[0][0] + 0.03, 0.5)
            used += len(seq)
        base = synth.fold_into(sa, 116.0, 311.0)
        for t0, dur in ((0.3, max(1.0, intro_s - 0.5)), (end_voice + 0.15, max(1.2, outro_s - 0.6))):
            for ratio in (1.0, 1.5):
                synth.place(hbuf, synth.harmonium_note(base * ratio, dur, attack=0.25, release=0.5), t0, 0.28)
        add_mono("harmonium", hbuf, 1.0)
        log["harmonium_notes"] = used

    if "bansuri" in instruments:
        bbuf = np.zeros(n, dtype=np.float32)
        spans = [(ph.start, ph.end) for ph in a.phrases]
        merged = _smooth_notes(_notes(a))
        answers = 0
        for k, (ps, pe) in enumerate(spans):
            nxt = spans[k + 1][0] if k + 1 < len(spans) else a.duration + outro_s
            gap_start = pe + 0.2
            resp = _bansuri_response([m for m in merged if m[0] <= pe][-3:] or merged[-3:], sa, rng, nxt - gap_start - 0.1)
            if resp is None:
                continue
            freqs, durs = resp
            synth.place(bbuf, synth.bansuri_line(freqs, durs, rng), intro_s + gap_start, 0.5)
            answers += 1
        add_mono("bansuri", bbuf, 1.0)
        log["bansuri_responses"] = answers

    percussion = {"tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj"} & set(instruments)
    if percussion and not a.free_tempo and a.tempo_bpm:
        y22 = librosa.resample(y, orig_sr=SR, target_sr=22050)
        grid = _beat_grid(y22, a, 0.0, a.duration)
        pattern = [("B", "D"), ("D",), ("D",), ("B",), ("D",), ("D",), ("B", "D"), ("D",)]  # keherwa-like 8 beats
        bayan, dayan, man = synth.tabla_bayan(rng), synth.tabla_dayan(rng), synth.manjira_hit(rng)
        bb, db_, mb = (np.zeros(n, dtype=np.float32) for _ in range(3))
        hits = 0
        for i, bt in enumerate(grid):
            if bt > a.duration:
                break
            for h in pattern[i % 8]:
                synth.place(bb if h == "B" else db_, bayan if h == "B" else dayan, intro_s + bt, 0.5 if h == "B" else 0.35)
                hits += 1
            if "manjira" in percussion and i % 2 == 1:
                synth.place(mb, man, intro_s + bt, 0.25)
        add_mono("bayan", bb, 1.0)
        add_mono("dayan", db_, 1.0)
        add_mono("manjira", mb, 1.0)
        log["percussion"] = f"keherwa-like at {a.tempo_bpm:.0f} BPM, {hits} strokes"
    elif percussion:
        log["percussion"] = f"skipped: free tempo (rhythm confidence {a.rhythm_confidence:.2f}); a fixed beat would not follow the singing"

    log["pan"] = {k: v for k, v in PANS.items()} | {"voice": 0.0, "tanpura": "strings spread -0.35..+0.35"}
    return stereo[: int(total * SR)], log


def run(y: np.ndarray, style: Style, instruments: tuple[str, ...] | None = None, enhancement: str = "balanced", reverb_wet: float = 0.16, tonic_note: str | None = None, tune: float = 0.0) -> ModeAResult:
    a = analyse(y)
    if tonic_note:  # the singer (or a tester) states Sa: it overrides the estimate
        from .analysis import NOTE_NAMES
        pc = NOTE_NAMES.index(tonic_note)
        voiced = a.f0[~np.isnan(a.f0)]
        low = float(np.percentile(librosa.hz_to_midi(voiced), 15)) if len(voiced) else 55.0
        m = pc + 12 * round((low - pc) / 12)
        a.tonic_hz, a.tonic_name, a.tonic_confidence = float(librosa.midi_to_hz(m)), tonic_note, 1.0
    inst = instruments if instruments else style.instruments
    intro_s, outro_s = intro_outro_seconds(a.duration)
    vocal = clean_vocal(y, enhancement)
    tune_log: dict = {}
    if tune > 0 and a.tonic_hz:
        vocal, tune_log = _tune_vocal(vocal, a, a.tonic_hz, float(np.clip(tune, 0.0, 1.0)))

    pad_in, pad_out = int(intro_s * SR), int(outro_s * SR)
    vocal_tl = np.concatenate([np.zeros(pad_in, np.float32), vocal, np.zeros(pad_out, np.float32)])
    acc, log = build_accompaniment(y, a, style, inst, y[:4096].tobytes(), intro_s, outro_s)
    acc = acc[: len(vocal_tl)]
    if len(acc) < len(vocal_tl):
        acc = np.pad(acc, ((0, len(vocal_tl) - len(acc)), (0, 0)))

    # Balance: voice first. Voice at -17 LUFS, instruments about 8 dB under it, ducked a further 4.5 dB while singing so
    # the accompaniment comes forward between phrases and in the intro/outro, then settles behind the voice.
    v = dsp.normalise_lufs(vocal_tl, -17.0)
    m = dsp.normalise_lufs(acc, -25.0) if np.max(np.abs(acc)) > 0 else acc
    m = dsp.duck(m, v, 4.5)
    v_dry = dsp.pan(v, 0.0) * (1 - reverb_wet)                 # centre: identical in both channels
    v_fx = v_dry + reverb_wet * dsp.reverb_tail_stereo(v, 1.5)  # the dry voice stays centred; only the room is wide
    m_fx = dsp.reverb_stereo_bus(m, 2.2, 0.22)
    mix = v_fx + m_fx
    fade = min(int(0.6 * outro_s * SR), len(mix))
    mix[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    mix = dsp.normalise_lufs(mix, -16.0)
    mix = dsp.limit(mix, -1.0)

    report = {
        "analysis": a.summary(), "arrangement": log, "enhancement": enhancement,
        "timeline": {"intro_s": round(intro_s, 2), "voice_s": round(a.duration, 2), "outro_s": round(outro_s, 2)},
        "stereo": "voice centred; instruments panned; wide reverb tail",
        **({"pitch_correction": tune_log} if tune_log else {"pitch_correction": "off"}),
    }
    return ModeAResult(mix, v, m_fx, report)
