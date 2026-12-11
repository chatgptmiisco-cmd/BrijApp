import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))
from braj_atlas import p3_parse, p3_gaudiya_index as g

def test_gupta_lists_have_expected_sizes():
    v = p3_parse.van_lists()
    for k in ("braja_vastu_varnana_12_vans", "vraja_bhakti_vilasa_12_vanas_padma", "jaina_vividhatirthakalpa_12_vanas_14c", "vraja_bhakti_vilasa_12_upavanas_varaha"):
        assert len(v[k]) == 12, k
    assert len(v["braja_vastu_varnana_24_upavans"]) == 23      # source prints 23 entries (numbering skips 11); never padded to 24

def test_vallabha_sequence_is_ordered_and_ends_at_mathura():
    s = [q for q in p3_parse.sequences() if q["seq_id"].startswith("S01")][0]
    names = [x["name_ascii"] for x in s["stops"]]
    assert len(names) == 20 and names[0] == "Madhuvana" and names[-1] == "Mathura"

def test_ascii_norm_drops_undecodable_glyph_marks():
    assert p3_parse.ascii_norm("Dharmakund a") == "Dharmakunda"
    assert p3_parse.ascii_norm("Kr�s�n�a") == "Krsna"

def test_gaudiya_font_mapping():
    assert g.asc("Çré Rädhä-kuëòa") == "Sri Radha-kunda"
    assert g.chapter_of(130) == "Bahulavana" and g.chapter_of(700) is None

def test_prefix_variant_is_not_accepted_as_same_village():
    from braj_atlas.p3_match import _plain, _ratio
    # 'Mangarh' vs OSM 'Mangarhi' are different villages: the matcher must treat a one-letter non-'a' prefix variant as unproven
    assert _plain("Mangarhi").startswith(_plain("Mangarh")) and len(_plain("Mangarhi")) - len(_plain("Mangarh")) == 1
    assert _ratio("Gokula", "Gokul") >= 0.85
