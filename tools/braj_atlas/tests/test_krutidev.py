import unittest, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from braj_atlas.krutidev import convert, protect_latin, unmapped


class KrutiDev(unittest.TestCase):
    def check(self, src, want):
        self.assertEqual(convert(src), want)

    def test_title(self):
        self.check('czt fodkl ;kstuk', 'ब्रज विकास योजना')
        self.check('czt {ks=] eFkqjk ftyk] mÙkj çns\'k', 'ब्रज क्षेत्र, मथुरा जिला, उत्तर प्रदेश')

    def test_i_matra_reorder(self):
        self.check('fodkl', 'विकास')
        self.check('fLFkr', 'स्थित')      # i-matra goes after the whole half-form cluster
        self.check('fo\'o', 'विश्व')
        self.check('fMtkbu', 'डिजाइन')

    def test_reph(self):
        self.check('dk;Z', 'कार्य')
        self.check('ekxZ', 'मार्ग')
        self.check('/keZ', 'धर्म')
        self.check('ewfrZ', 'मूर्ति')      # i-matra reorder, then reph before cluster
        self.check('lokZf/kd', 'सर्वाधिक')

    def test_half_forms_and_conjuncts(self):
        self.check('izLrkfor', 'प्रस्तावित')
        self.check('lkaL—frd', 'सांस्कृतिक')
        self.check('mÙkj', 'उत्तर')
        self.check('LVªhV', 'स्ट्रीट')
        self.check('dsaæ', 'केंद्र')
        self.check('mís\';', 'उद्देश्य')

    def test_nukta(self):
        self.check('djksM+', 'करोड़')
        self.check('djksM++', 'करोड़')    # nukta glyph typed twice renders once
        self.check('c<k+us', 'बढ़ाने')

    def test_prefix_composite_glyphs(self):
        self.check('fuÆer', 'निर्मित')
        self.check('Çydst', 'लिंकेज')
        self.check('pkÉtx', 'चार्जिंग')
        self.check('ugÈ', 'नहीं')
        self.check('dk;ks±', 'कार्यों')

    def test_matras_numbers_punct(self):
        self.check('¼:i;k djksM+ esa½', '(रूपया करोड़ में)')
        self.check('Ø- la-', 'क्र. सं.')
        self.check('gSA', 'है।')
        self.check('e‚Mîwyj', 'मॉड्यूलर')
        self.check('}kjk', 'द्वारा')
        self.check('m0iz0', 'उ0प्र0')
        self.check('iqu:i;ksx', 'पुनरूपयोग')

    def test_latin_is_protected(self):
        self.assertEqual(convert('[kaM' + protect_latin(' IV') + ': çLrko'), 'खंड IV: प्रस्ताव')
        self.assertEqual(convert(protect_latin('BDP_Brsn_024 Zone')), 'BDP_Brsn_024 Zone')

    def test_unmapped_reporting(self):
        self.assertEqual(unmapped('कख'), [])
        self.assertEqual(unmapped('कþ'), ['þ'])


if __name__ == '__main__':
    unittest.main()
