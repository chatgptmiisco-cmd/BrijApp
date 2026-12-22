# Sources log: new gazetteer sources (claims_new)

Retrieval date for every item: **2026-12-10**. Access: anonymous download from archive.org (generic browser-style User-Agent, no login, CAPTCHA or paywall met). Text was the Internet Archive OCR (`_djvu.txt`), read directly; scans were not re-checked against page images, so OCR doubts are in `conflict_note`. Rights: all four works were published 1878-1911, before 1930, so they are public domain in the USA and long out of copyright elsewhere; author death dates were not checked. The scans are plain reproductions. Claims are paraphrased, no long quotations.

Extra fields in the claim JSONL beyond EXTRACTION_SPEC: `district` and `state` (modern, for the summary CSV). `leaf_or_pdf` holds the IA identifier plus the line number in the OCR text file.

## Processed / partly processed

### 1. gaz_bharatpur_1905: "A Gazetteer of Eastern Rajputana (medico-topographical)", Major H. B. Drake-Brockman, I.M.S., Ajmer, Scottish Mission Industries Co. (Bharatpur, Dholpur, Karauli)
- Year: IA catalogue says 1906; the OCR title page is undated, and the text cites the 1901 census. Source id kept as `gaz_bharatpur_1905` as requested; treat the edition year as about 1905-06.
- URL: https://archive.org/details/dli.csl.3312 (text: https://archive.org/download/dli.csl.3312/3312_djvu.txt). A second copy exists as `dli.ministry.08162`.
- Rights: public domain (pre-1930). Note the IA file is a mixed scan whose later part contains unrelated modern material (e.g. a 1971 Banswara district gazetteer); **none of that was used**.
- Read: Bharatpur State pp. 1-22 (chief towns: Bharatpur, Dig, Goberdhan, Kama, Biana, Bhusawar, Weir, Kumher, Rupbas, Paharsar, Akheygarh, Gopalgarh, Sikri, Nagar, Pahari, Ballabgarh) and p. 44 (fairs); Dholpur State pp. 230-231 (chief towns); Karauli State pp. 298-308 (religion, chief towns, tehsils) and pp. 388-392 (fairs and festivals). The fairs table (pp. 44-45) and the village lists are garbled by OCR and were not used.
- Status: **partly processed** (place sections read; history, flora/fauna, medical and revenue chapters skipped as outside scope).
- Claims: 70.

### 2. gaz_gurgaon_1884: "Gazetteer of the Gurgaon District 1883-84" (Punjab District Gazetteers, Ibbetson series)
- URL: https://archive.org/details/gazetteer-gurgaon-1883 (text: https://archive.org/download/gazetteer-gurgaon-1883/GazetteerGurgaon1883_djvu.txt). Google-digitised copy from a library scan.
- Rights: public domain (1884).
- Read: Chapter III B pp. 42-45 (village shrines, fairs and melas) and Chapter VI pp. 138-148 (Farrukhnagar, Sohna, Gurgaon, Firozpur Jhirka, Nuh, Palwal, Hodal; Rewari read but not extracted, as it lies outside Braj).
- The brief named the 1910 edition. A search of archive.org found only this 1883-84 edition and a 1983 Haryana gazetteer (modern, not used); the 1910 edition was **not found**.
- Status: **partly processed**. Claims: 28.

### 3. gaz_ulwur_1878: "Gazetteer of Ulwur", Major P. W. Powlett, London, Trubner 1878
- URL: https://archive.org/details/gazetteerofulwur00powliala (text: https://archive.org/download/gazetteerofulwur00powliala/gazetteerofulwur00powliala_djvu.txt). IA flags it NOT_IN_COPYRIGHT.
- Read: Religion pp. 51-56, fairs p. 70-72, Tijara p. 129, Indor p. 135, Mandawar p. 139, Ramgarh/Sherpur/Charaonda pp. 152-153, Alwar city p. 156, Tahla/Nilkanth pp. 164-165, Bhangarh p. 167. Page numbers are from the printed "( N )" markers; a few markers are OCR-damaged (e.g. "130" for 136), so the Kishengarh temple passage (about pp. 136-137) was not extracted.
- Status: **partly processed**, Alwar/Mewat religious places only (most are outside Braj proper; Nilkanth and Bhangarh are flagged in `conflict_note`). Claims: 15.

### 4. gaz_mathura_1911: "Muttra: A Gazetteer, being vol. VII of the District Gazetteers of the United Provinces", D. L. Drake-Brockman, I.C.S., Allahabad 1911
- URL: https://archive.org/details/in.ernet.dli.2015.94433 (text: https://archive.org/download/in.ernet.dli.2015.94433/2015.94433.Muttraa-Gazetteer-Beingvol7_djvu.txt). Digital Library of India scan.
- Rights: public domain (1911).
- Read: the alphabetical Directory (about pp. 225-338) for about 45 village and town entries (Aring to Sonkh). Directory page numbers are reconstructed from damaged OCR headers (digits such as "281" for 231, "380" for 330); each is marked +/-1 where inferred. Brindaban, Mathura city, Mahaban and Gobardhan entries, already thoroughly covered by Growse, were **not** extracted. The chapters (history, people, agriculture) were skipped.
- This is a different author from the Eastern Rajputana volume (similar names).
- Status: **partly processed**. Claims: 44 (most villages and kunds are already known from Growse; see summary CSV).

## Located but not processed in this pass

| Source | Where found | Status |
|---|---|---|
| Aligarh: A Gazetteer (DGUP vol. VI, 1909) | IA `in.ernet.dli.2015.13275`, `dli.csl.3045` | accessible; **not processed** (time) |
| Agra: A Gazetteer (DGUP, 1905) | IA `dli.csl.2960` | accessible; **not processed** |
| Etah: A Gazetteer (DGUP vol. XII, 1911) | IA `in.ernet.dli.2015.13314` | accessible; **not processed** |
| Bulandshahr: A Gazetteer (1922) | IA `in.ernet.dli.2015.1361` | accessible; **not processed** |
| Gazetteer of the NWP, Aligarh 1879 / Bulandshahr 1875 | IA `dli.ernet.523334`, `dli.ernet.523459` | accessible; **not processed** |
| Rajputana Gazetteer vols. 1879-80 (Erskine / Powlett editions) | IA `dli.csl.3371`, `wbsl.15419`, `india.history.resource.85100` | accessible; **not processed** |
| Cunningham ASI Reports (Mathura / Agra / Kaman volumes); Carlleyle; Growse in Indian Antiquary | searched IA; only Carlleyle's Gorakhpur volumes (outside Braj) turned up | **not located**, not processed |
| Statistical, Descriptive and Historical Account of the NWP, Muttra (Atkinson 1884) | IA `wbsl.15506` | accessible; not processed |

No source was blocked by a login, CAPTCHA or paywall. HathiTrust, Wikisource and Google Books were not tried.
