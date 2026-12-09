import pathlib
import re

from bhajan_worker.styles import STYLES

CATALOGUE = pathlib.Path(__file__).resolve().parents[3] / "apps/mobile/src/features/bhajan/bhajan-catalogue.ts"


def test_every_style_the_app_offers_is_known_to_the_worker():
    ts = CATALOGUE.read_text(encoding="utf-8")
    app_ids = set(re.findall(r"^\s+s\('(\w+)'", ts, re.M))
    assert len(app_ids) >= 16
    assert app_ids == set(STYLES), f"app-only: {app_ids - set(STYLES)}, worker-only: {set(STYLES) - app_ids}"


def test_every_style_has_a_caption_without_a_real_singer():
    for s in STYLES.values():
        assert len(s.caption) > 30 and s.instruments
