import numpy as np
import pytest

from bhajan_worker import validate
from bhajan_worker.analysis import analyse
from bhajan_worker.audio_io import AudioError, SR, load_mono, write_wav
from bhajan_worker.demo_vocal import synth_bhajan
from bhajan_worker.mode_a import clean_vocal, run
from bhajan_worker.styles import get_style


@pytest.fixture(scope="module")
def voice():
    return synth_bhajan(30.0)


def test_analysis_finds_voice_and_phrases(voice):
    a = analyse(voice)
    assert 0.4 < a.voiced_ratio < 0.95
    assert len(a.phrases) >= 3
    assert a.clipping_ratio == 0


def test_tonic_is_in_the_right_pitch_class(voice):
    a = analyse(voice)
    # The synthetic tune sings Re (E) as often as Sa (D): a histogram cannot tell them apart, so the
    # estimate must at least stay inside the tune's own notes and flag itself unreliable.
    assert a.tonic_name in ("D", "E", "F#", "A")
    assert not a.summary()["tonic_reliable"]


def test_stated_tonic_overrides_the_estimate(voice):
    res = run(voice, get_style("braj"), tonic_note="D")
    assert res.report["analysis"]["tonic"] == "D"


def test_mode_a_keeps_the_original_voice_timeline(voice):
    res = run(voice, get_style("braj"))
    from bhajan_worker.mode_a import intro_outro_seconds
    intro_s, _ = intro_outro_seconds(len(voice) / SR)
    seg = res.vocal_only[int(intro_s * SR): int(intro_s * SR) + len(voice)]
    # the vocal bus is the cleaned original (same length, correlated with the input), not a new voice
    assert len(seg) == len(voice)
    c = np.corrcoef(seg[: SR * 5], voice[: SR * 5])[0, 1]
    assert c > 0.5


def test_free_tempo_gets_no_percussion(voice):
    res = run(voice, get_style("braj"))
    assert "skipped" in res.report["arrangement"].get("percussion", "skipped") or res.report["analysis"]["free_tempo"] is False


def test_output_is_valid(voice):
    res = run(voice, get_style("radha"))
    chk = validate.check_output(res.audio, res.vocal_only, res.accompaniment)
    assert chk["ok"], chk


def test_natural_level_changes_little(voice):
    x = clean_vocal(voice, "natural")
    assert np.corrcoef(x, voice)[0, 1] > 0.95


def test_bad_inputs_are_rejected(tmp_path):
    p = tmp_path / "x.wav"
    p.write_bytes(b"not audio")
    with pytest.raises(AudioError):
        load_mono(p)
    short = tmp_path / "s.wav"
    write_wav(short, np.zeros(SR, np.float32))
    with pytest.raises(AudioError):
        load_mono(short)


def test_intro_and_outro_are_proportional_to_the_recording():
    from bhajan_worker.mode_a import intro_outro_seconds
    i15, o15 = intro_outro_seconds(14.74)
    assert 2.5 <= i15 <= 3.0 and 3.0 <= o15 <= 3.2          # a 15 s recording no longer gets 7 s + 6 s
    i60, o60 = intro_outro_seconds(60.0)
    assert i60 == 8.0 and o60 == 8.0                         # capped, never boring
    assert intro_outro_seconds(3.0) == (2.5, 3.0)            # floor


def test_output_is_stereo_with_the_voice_centred_and_mono_safe(voice):
    res = run(voice, get_style("meditative"))
    assert res.audio.ndim == 2 and res.audio.shape[1] == 2
    chk = validate.check_output(res.audio, res.vocal_only, res.accompaniment)
    st = chk["stereo"]
    assert st["lr_correlation"] > 0.3                        # not out of phase, so it survives a mono speaker
    assert abs(st["lr_balance_db"]) < 1.5                    # nothing shoved to one side
    assert chk["true_peak_dbtp"] <= -0.9


def test_voice_alone_is_exactly_centred():
    from bhajan_worker import dsp
    x = np.random.default_rng(3).normal(0, 0.1, 4000).astype(np.float32)
    st = dsp.pan(x, 0.0)
    assert np.allclose(st[:, 0], st[:, 1])


def test_instruments_sit_away_from_the_centre():
    from bhajan_worker import dsp
    x = np.ones(100, np.float32)
    left, right = dsp.pan(x, -0.25), dsp.pan(x, 0.45)
    assert left[0, 0] > left[0, 1] and right[0, 1] > right[0, 0]


def test_tonic_stays_in_the_singers_octave_when_chanting_on_sa():
    """A singer chanting around G2 (98 Hz) must not get a tonic an octave below (49 Hz), which no phone speaker plays."""
    from bhajan_worker.analysis import _tonic
    rng = np.random.default_rng(5)
    f0 = np.concatenate([rng.normal(98.0, 1.0, 300), rng.normal(103.8, 1.0, 150), rng.normal(92.5, 1.0, 100)])
    hz, name, _ = _tonic(f0)
    assert name == "G"
    assert 95 < hz < 102


def test_bansuri_answer_follows_the_direction_of_the_phrase():
    from bhajan_worker.mode_a import _bansuri_response
    rng = np.random.default_rng(1)
    rising = [(0, 1, 100.0), (1, 2, 112.0), (2, 3, 126.0)]
    f_up, d_up = _bansuri_response(rising, 98.0, rng, 3.0)
    assert f_up[0] > f_up[-1]                                 # ended up: the flute comes down to settle
    assert d_up[-1] == max(d_up)                              # the last note is the longest
    assert _bansuri_response(rising, 98.0, rng, 1.0) is None  # no room, no forced answer


def test_gentle_pitch_correction_is_off_by_default_and_bounded(voice):
    res = run(voice, get_style("meditative"))
    assert res.report["pitch_correction"] == "off"
    tuned = run(voice, get_style("meditative"), tune=0.5)
    assert tuned.report["pitch_correction"]["max_shift_cents"] <= 12.5
