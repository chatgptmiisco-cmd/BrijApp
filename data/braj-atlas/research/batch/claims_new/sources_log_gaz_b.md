# Sources log: gazetteer pass B (gaz_b), claims_new

Retrieval date: **2026-12-11**. Access: anonymous download from archive.org (generic `Mozilla/5.0` User-Agent, no login, CAPTCHA or paywall met). Text read is the Internet Archive OCR (`_djvu.txt`); scans were not checked against page images, so OCR doubts are in `conflict_note`. All three works were printed 1883-1911 and are public domain in the USA. Claims are paraphrased, no long quotations. Extra fields beyond EXTRACTION_SPEC: `district`, `state`; `leaf_or_pdf` holds the IA identifier plus section/entry.

Outputs: `gaz_mathura_1911_p2.jsonl` (181 claims), `gaz_atkinson_1884.jsonl` (60), `gaz_gurgaon_1884_p2.jsonl` (36), `new_places_gaz_b.csv` (337 rows). Total 277 claims.

**already_known flag in the CSV is automatic**: `yes` = strict spelling-normalised name match in documented_places or the master CSV; `maybe` = loose or fuzzy spelling match, or only the settlement is known (sub-site not itemised); `no` = no strict, loose or fuzzy match. `compared_to` shows the KB id and name matched, so every `yes`/`maybe` should be eyeballed. Bundled claims (e.g. Banjatra stops) are split into one CSV row per named place. Haryana is poorly represented in the KB, so most Haryana rows are `no`.

## 1. gaz_mathura_1911_p2: Muttra: A Gazetteer (DGUP vol. VII, 1911)
- IA `in.ernet.dli.2015.94433`, text `.../2015.94433.Muttraa-Gazetteer-Beingvol7_djvu.txt`. Other IA copies noted: `in.ernet.dli.2015.17383`, `dli.csl.2974`, `dli.ministry.08506`.
- Read this pass: the whole alphabetical Directory (pp. 225-338, all 60+ entries) through a religious/heritage keyword filter and then read in full for Barsana, Bathan, Baldeo, Gobardhan, Gokul, Mahaban, Mat, Nandgaon, Nohjhil, Sadabad, Sahar, Sahpau, Radhakund and Mathura city (pp. 289-306); Brindaban (pp. 240-252) was filtered, not read in full; Chapter III religion section (Hinduism, Banjatra pp. 93-98, Holi, Jains p. 87-88); Chapter II sarais and stone-carving passages; Appendix fairs table (OCR damaged); chapter on Mathura archaeology inside the city entry (pp. 289-294).
- Page numbers are printed Directory numbers recovered from damaged running headers; ranges and "approximate" flags are noted in `conflict_note`. The fairs appendix page number was not identified.
- Not extracted as redundant with Growse or the first pass: Brindaban town paragraphs beyond the sites listed, Mathura city streets/ghat list text (the printed ghat list is recorded once as a sequence), Mahaban history, population and revenue passages.
- Atkinson's table (below) supplies cleaner readings of the same fairs, which should be preferred to the damaged 1911 appendix OCR.
- Still unread: Chapter IV (History) and Chapter V (Administration) were only grepped, not read; Chapter I (physical) read only for hills and jhils; appendix tables other than fairs ignored.

## 2. gaz_atkinson_1884: Statistical, Descriptive and Historical Account of the NWP, Part I Muttra (Conybeare, Fisher, Hewett; 1884)
- IA `wbsl.15506` (text `15506_djvu.txt`; the file bundles Muttra, Allahabad and Fatehpur; only Muttra, OCR lines 1-13090, was used). Other IA copies: `india.history.resource.107170`, `in.ernet.dli.2015.523414`.
- Read: Part IV gazetteer entries (pp. 171-231; filtered for religious/heritage content, Mathura city and Brindaban sections read in more detail), Part III archaeology and architecture (pp. 88-95), the fairs table (pp. 141-143), Jain/religious orders notes.
- Part IV is largely the source Growse-derived text that the 1911 Gazetteer later reuses, so only places with something new (Gyan Gudari, Mathura temple list with dates and builders, Brindaban quarters, Giroi/Hatana/Kursanda temples, Akbar 1573 visit story, Sati Burj, Jami Masjid dates 1661 vs 1662, fairs table with purposes, Panch Tirath route) were recorded.
- OCR here is poorer than in the 1911 volume (entry headings damaged, e.g. Jarau for Jawara, Pachawar for Paigaon); attributions are flagged in `conflict_note`. Page numbers in Part III are reconstructed from running page markers.
- Still unread: Part I (history of administration), Part II (physical features, agriculture), Part III (population, castes, history) except the passages above, and all Atkinson entries not matching a religious or heritage keyword; Part IV entries Arua, Barauli, Jait, Surir and Jarau read only as headings.

## 3. gaz_gurgaon_1884_p2: Gazetteer of the Gurgaon District 1883-84 (Punjab)
- IA `gazetteer-gurgaon-1883` (text `GazetteerGurgaon1883_djvu.txt`). A second scan of the same edition exists as `wbsl.15069` (not needed). Previously done and not repeated: pp. 42-45 shrine and fair summaries, pp. 138-148 town sections (Farrukhnagar, Sohna, Gurgaon, Firozpur, Nuh, Palwal, Hodal).
- New this pass: Rewari town section (pp. 147-149, which the first pass read but did not extract); itemised the small-fair villages named on p. 45; village shrine types (Bhumiya, Chanwand, Hardaul, pita, Paththarwali, Rojka Gujar sati); Kotla and Ghasera forts; Jharsa tombs; nazul forts list. Also scanned Chapters I, II, III and V by keyword. The Gurgaon Gazetteer is thin on religious sites outside the sections already read; the keyword scan returned nothing further for Hodal, Palwal or Nuh.
- The **1910 Gurgaon Gazetteer was not found**: archive.org searches for titles "gurgaon", "gazetteer gurgaon", "mewat", "palwal" returned only the 1883-84 scans (`gazetteer-gurgaon-1883`, `wbsl.15069`) plus modern material. Mewat items found but not used: `dli.ministry.18177` (The oral tradition of Mewat, 1988), `the-meos-of-mewat`, `themeosofmewathashimamiraliskmbookno2568`, `tazkira-e-sufiya-e-mewat` (1985), `firishta-and-barani-on-mewat`. These may carry shrine and pir names for Mewat and are worth a later pass (rights not checked; most are modern).
- Rewari entries record the Braj-fringe district boundary only; they are outside Braj proper.
- Still unread: Gurgaon tables (Chapters V-VII statistical tables), Chapter IV (production), full Ch. II history narrative.

## Other IA items located this pass (not processed)
- `reportonsettlem00whitgoog`: Whiteway, Report on the Settlement of the Muttra District (1879).
- `illustrationsbu00colegoog`: Illustrations of buildings near Muttra and Agra (Growse, 1873).
- Curzon Museum of Archaeology (Mathura) handbooks and annual reports 1931-39: `in.ernet.dli.2015.107008`, `in.gov.ignca.22464`, `in.gov.ignca.19861`, `dli.ministry.09596/09597`, `in.ernet.dli.2015.282150`.
- `dli.csl.4214` / `dli.ministry.09961`: Assessment report of tahsil Mahaban (1922).

## Caveats
- Dates are given exactly as printed; where OCR read a date clearly wrongly (Dwarkadhis temple "1315"), the OCR reading is recorded as doubtful and no corrected year is asserted. Atkinson gives 1815 for the same temple.
- No coordinates were recorded or invented.
- Entries recorded outside the study region (Nathdwara, Karauli, Kaman cave sites in Bharatpur, Nagarkot) are flagged in `conflict_note` and carry their actual state.
