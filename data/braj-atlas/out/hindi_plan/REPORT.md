# Hindi plan (Khand IV, UPBTVP / Design Associates Inc) - Kruti Dev recovery

## Diagnosis (page_font_diagnosis.json)
| PDF | pages | legacy Kruti Dev | Unicode text layer (garbled) | Latin/English text | image-only (scanned/maps) | image + few chars |
|---|---|---|---|---|---|---|
| braj_development_hindi.pdf | 266 | 194 (pp 3-195, 214) | 13 (pp 196, 198, 209-213, 216-219, 224-225) | 38 | 14 (pp 1-2, 197, 199-208, 266) | 7 |
| upbtvpbooklets.pdf | 69 | 68 (font "Kruti Dev 010") | 0 | 0 | 1 (p 69) | 0 |
| ब्रज के शोध कार्यो के लेखों का संकलन.pdf | 5 | 0 | 0 | 0 | 5 (no text layer at all) | 0 |

Legacy text is font `CIDFont+F1` (a Kruti Dev subset, 319k chars) and `KrutiDev010`. Other CIDFont+F2..F9/F12 are Latin/digits and are left untouched.
Pages 209-225 are slides (Mangal/Aparajita fonts): the text layer is Unicode but mangled (reph/ra substitutions, e.g. तीर्थ -> तीथध, परिक्रमा -> पररक्रमा, विश्राम -> ववश्राम). Not imported/trusted.
Pages 226-265 are an English-language inventory appendix (the same 881 BDP_* rows as the English Vol IV) in Latin text - no conversion needed.

## Converter
`tools/braj_atlas/krutidev.py` (no maintained PyPI converter exists: krutidev / krutidev-to-unicode / hindi-font-converter all 404). Longest-match glyph table, 'f' i-matra reordering, reph ('Z') reordering, half forms, nukta, prefix composite glyphs (Æ Ç É), plus glyph-order fixes. Only glyphs seen in the PDF and checked against renders are mapped; unmapped glyphs are reported by `unmapped()` (none remain in the Hindi plan; 4 'Ñ' + 2 'º' in the booklets). Font-aware extraction: `hindi_plan_extract.py` (converts only Kruti Dev chars, uses `use_text_flow=True`). Tests: `tools/braj_atlas/tests/test_krutidev.py` (9 tests pass; run from tools/: `python -P -m unittest braj_atlas.tests.test_krutidev`).
Document-specific findings from rendering: ':' glyph = रू; 'W' = ॉ; doubled '++' nukta renders once; "गोर्वधन" (p160) is printed that way in the source.

## Accuracy (validation_samples.csv)
12 passages on 11 legacy pages (3, 12, 24x2, 58, 66, 76, 100, 121, 149, 160, 168) compared by eye against 110 dpi renders (+300/500 dpi crops for disputed glyphs): 1428 words, 21 word errors = **1.5 %** (98.5 % words correct). All errors are spurious spaces inside words (e.g. "मं दिर", "स्टे शन"), a lost anusvara (मार्गो for मार्गों), or one glyph-order slip (ट्रंाजिस्ट). Caveat: sample is mostly prose and simple tables; word-level eyeballing at 110 dpi can miss single-matra slips, so treat the true rate as ~1-3 %. Spacing errors make exact-string matching of names unreliable; use fuzzy matching. Page 216 (Unicode layer) text is unreliable (~30 % of words wrong) - validated only by transcription from the image.

## Priority content
* The Hindi KD pages are the proposed-project tables (ghat, kund, mandir, baithak, parikrama, padav projects), NOT a heritage inventory with coordinates. The only inventory with coordinates is the English appendix pp 226-265.
* padav_and_parikrama_extracts.csv: 105 lines, 14 validated (11 converted lines on pp 24, 66, 160, 168 + 4 visual transcriptions of p216 - the 84 kos facts: 36 padav sthal, 28 in UP, avg 10.5 km apart, 3340 km2, 25 qasbas, 874 villages, 12 vans + 24 upavans; and p66: padav sthal 6 urban / 7 semi-urban / 10 rural). Everything else unvalidated. No individual Padav Sthal name list exists in this PDF (only counts and generic layouts pp 220-223, English).
* Maps (pp 197-208) are English raster maps; scanned pages carry no text layer.

## OCR
`pip install easyocr` succeeded (it also upgraded torch in the user's Python), models downloaded, but CPU OCR did not finish a single page within ~6 min (competing jobs), so no OCR output was produced or used; `hindi_plan_ocr.py` is left unrun. The 5-page research-articles PDF and image-only pp 1-2, 197-208, 266 remain unread. No tesseract installed.

## Coordinate cross-check (coordinate_cross_check.csv)
The Hindi PDF reprints the same table as the English Vol IV: all 881 BDP_ ids present; raw lat/lon strings identical to staging for 881/881 (BDP_Brsn_067 prints 'k' as latitude in both). The 126 Vrindavan rows (minutes/seconds >= 60) and Barsana row are **127 of 127 identical** in the Hindi PDF (BDP_Brsn_067: my automated parse missed the lone letter k, so that cell was filled from the visual check) (renders of BDP_Vdvn_094, BDP_Brsn_067 viewed). The Hindi PDF gives no independent/valid coordinates. No correction applied.

## Files
text/braj_development_hindi_unicode.txt (=====PAGE n), text/upbtvpbooklets_unicode.txt (not validated visually), out/hindi_plan/{page_font_diagnosis.json, validation_samples.csv, padav_and_parikrama_extracts.csv, coordinate_cross_check.csv, REPORT.md}, render/hindi_plan/*.png, tools/braj_atlas/{krutidev,hindi_plan_extract,hindi_plan_coords,hindi_plan_ocr}.py.
