# Sources log (gaz_a): second pass on two gazetteers

Retrieval date: 2026-12-11. Anonymous download from archive.org (generic User-Agent, no login). OCR text read directly; scans not re-checked. Output: `gaz_bharatpur_1905_p2.jsonl` (46 claims), `gaz_ulwur_1878_p2.jsonl` (64 claims), `new_places_gaz_a.csv` (110 places, one per claim). Extra fields as in the first pass: `district`, `state`; `leaf_or_pdf` = IA id plus OCR line number. Claims are paraphrased; page refs follow printed page numbers, reconstructed from damaged headers where noted in `conflict_note`. `already_known` was judged by searching `documented_places.jsonl`, `braj_master_locations_corrected.csv` and the first-pass claim files (spelling variants tried); many "no" rows are Alwar/Bharatpur items outside the Mathura-centred KB.

## 1. Eastern Rajputana gazetteer (dli.csl.3312, text `3312_djvu.txt`), source id gaz_bharatpur_1905_p2
Read this pass (in addition to pass 1: Bharatpur pp. 1-22 towns, p. 44; Dholpur pp. 230-231; Karauli pp. 298-308, 388-392):
- Bharatpur city pp. 7-9 (fort bastions, Kamra palace, bunds, founding and name); siege history pp. 23-29 (place-relevant parts only); fairs table pp. 44-46 (partly legible rows); latitude table p. 22 (not used).
- Dholpur: geography p. 228 (Parbati), chief towns pp. 230-231 (Shergarh/Sagapara, Kesar Bagh, Baseri, Rajakhera), fairs list p. 287.
- Karauli: pp. 294 (Panchana), 299-301 (city quarters, Jerota, Sapotra), 303-308 re-read for Chambal ghats and Mandrail, village list (Kailagaon), Jadon descent legend pp. 317-318.

Still unread or not extracted:
- Bharatpur: the remaining fairs-table rows (about 40 rows are too garbled to read place and fair names; only about 16 legible groups were extracted); the Bharatpur village list (approx. lines 15214-20500, a table, not read); the Dholpur and Karauli village lists (lines 46406-53000, 57844-60000), which are tables with a nearly empty "other information" column (Kailagaon remark is the only shrine note found); Dholpur religion and caste text and Karauli caste text (grep for temple, shrine, fair, tomb found nothing further); Bharatpur chapters on history before 1805 (pp. 23-35 only partly read), Uchain, Sikri villages (pass 1 covered the town paragraphs).
- No Hindaun, Mahawar or Shrimathura (Sri Mahavirji) text exists in this volume (searched); Hindaun appears only as an iron-ore source (pp. 301, 304).
- The file also holds a 1971 Banswara gazetteer (line 12000 onward in the first half); none was used.

OCR problems: the fairs table (pp. 45-46) has columns misaligned and many misreads (e.g. "Pounchhri", "Nakti Devi", "Chhat Ooga"); all such claims carry a conflict_note. Page numbers for the Karauli village list could not be recovered. Sikri latitude "37" and Rupbas "26 69" are misprints/OCR.

## 2. Powlett, Gazetteer of Ulwur (gazetteerofulwur00powliala), source id gaz_ulwur_1878_p2
Page markers are the printed "( N )" at the top of pages; some are OCR-damaged (e.g. "no" for 146, "78" for 117, "GO" for 60) and missing markers were reconstructed from neighbours (noted where used).
Read this pass: Religion pp. 52-60, 69-72 (sects, Lal Das and Charan Das shrines, Jain temples, Meo/Muslim places, fairs list); p. 109, 111 (temple grants, Lachmangarh dole); p. 117 (Teej fair); p. 123 (Narainpur, Kama Gosain); Tijara tahsil pp. 129-135 (Alawalpur, Balwant Singh's fort, villages with tombs and mosques); Kishengarh pp. 137; Govindgarh p. 143; Mandan p. 142; Ramgarh pp. 145, 153; Alwar city pp. 156-157; Rajgarh pp. 163-165; Talbirich p. 160; Ajabgarh, Baldeogarh, Partapgarh pp. 168-169.

Still unread: the early history chapter (pp. 1-50, only the Kama jagir note p. 14 seen, not extracted), Laxmangarh and Bansur tahsil villages beyond Talbirich/Narainpur (pp. 158-162), Bahror, Kotkasim, Mundawar tahsil text (pp. 138-141, 170-188), Thana Ghazi towns other than Ajabgarh/Baldeogarh/Partapgarh, the Meo castes chapter (pp. 18-50) for religious practice, and the agricultural, mineral and revenue chapters (skipped as out of scope). Bhiwadi did not appear in the OCR; Govindgarh, Ramgarh and Lachmangarh villages appear only as listed.

OCR problems: place names with accented letters (Tijdra, Bhindihi/Bhindusi, Alaora/Aldora, Jewano/Jewdno, Talbirich/Tdlbirich) are flagged; Indor, Mandawar, Charaonda and Nilkanth were done in pass 1.
