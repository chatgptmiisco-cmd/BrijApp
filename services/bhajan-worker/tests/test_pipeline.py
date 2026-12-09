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
    from bhajan_worker.mode_a import INTRO_S
    seg = res.vocal_only[int(INTRO_S * SR): int(INTRO_S * SR) + len(voice)]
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
