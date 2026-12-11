import unittest, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from braj_atlas.ingest_upbtvp import dms
from braj_atlas.names import skeleton, similarity, disc_marks, token_compare
from braj_atlas.classify import classify

class Dms(unittest.TestCase):
    def test_valid(self):
        self.assertAlmostEqual(dms("27°34'56.36\"N"), 27.5823222, 6)
        self.assertAlmostEqual(dms("77°42'9.41\"E"), 77.7026139, 6)
    def test_malformed_source_is_not_repaired(self):
        self.assertIsNone(dms("27°58'65.36\"N"))      # seconds >= 60 in the government PDF
        self.assertIsNone(dms("77°69'52.93\"E"))      # minutes >= 60
        self.assertIsNone(dms("k"))
    def test_south_west_negative(self):
        self.assertLess(dms("10°0'0\"S"), 0)

class Names(unittest.TestCase):
    def test_spelling_variants_match(self):
        self.assertGreaterEqual(similarity("Braj Teerth", "Brij Tirth"), 0.8)
        self.assertEqual(skeleton("Barsana"), skeleton("Barsānā"))
        self.assertGreaterEqual(similarity("Barsana", "बरसाना"), 0.85)
    def test_different_temples_do_not_match(self):
        self.assertLess(similarity("Radha Raman Temple", "Radha Vallabh Temple"), 0.88)
        self.assertLess(similarity("Govind Dev Temple", "Banke Bihari Temple"), 0.6)
    def test_numbered_kunds_have_discriminators(self):
        self.assertNotEqual(disc_marks("Ram Kund 1"), disc_marks("Ram Kund 2"))
        self.assertNotEqual(disc_marks("BDP 001a"), disc_marks("BDP 001b"))

class TokenRules(unittest.TestCase):
    def test_chc_phc_conflict(self):
        m, oa, ob = token_compare("CHC, Lodha", "PHC Lodha"); self.assertTrue(oa and ob)
    def test_spelling_variant_no_leftover(self):
        m, oa, ob = token_compare("Madhusudana Kund", "Madsūdan Kund"); self.assertFalse(oa or ob)
    def test_masjid_mosque_synonym(self):
        m, oa, ob = token_compare("Jama Masjid", "Jama Mosque"); self.assertFalse(oa or ob)
    def test_chhatri_is_not_the_sarovar(self):
        self.assertEqual(classify({"source": "upbtvp_bdp", "name_raw": "Chhatri Kusum Sarovar", "category_raw": "other", "tags": {}})["category"], "heritage_structure")
        m, oa, ob = token_compare("Chhatri Kusum Sarovar", "Kusum Sarovar"); self.assertTrue(oa)

class Classify(unittest.TestCase):
    def rec(self, **k): return {"source": "osm", "name_raw": k.pop("name", None), "category_raw": None, "tags": k}
    def test_osm_hindu_temple(self):
        self.assertEqual(classify(self.rec(amenity="place_of_worship", religion="hindu", name="X Mandir"))["category"], "temple")
    def test_mosque_not_temple(self):
        self.assertEqual(classify(self.rec(amenity="place_of_worship", religion="muslim"))["category"], "other_place_of_worship")
    def test_wikidata_gas_station_excluded(self):
        r = {"source": "wikidata", "name_raw": "x", "category_raw": "gas station", "tags": {}}
        self.assertIsNotNone(classify(r)["excluded_reason"])

if __name__ == "__main__":
    unittest.main()
