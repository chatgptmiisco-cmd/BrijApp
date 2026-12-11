# Bhagavata Purana (Sanskrit): sources and rights

Checked 2026-12-10. Each page was fetched once with a generic User-Agent and no identity. No login, CAPTCHA or bot wall was bypassed.

## Summary

| Source | Printed edition stated | Transcribed by | Licence / terms | Bulk download |
|---|---|---|---|---|
| GRETIL `sa_bhAgavatapurANa` | **No.** `<sourceDesc>` is empty. The legacy header reads "Input by ..." | Ulrich Stiehl (data entry and contribution). R. Grünendahl normalized it and M. Mehner converted it to TEI. | **CC BY-NC-SA 4.0** plus a "good faith" takedown clause | **Yes.** The whole file can be downloaded and the portal has "Download All Sanskrit Texts". There is no robots.txt (404). |
| library.livingbliss.org/puranas/bhagavata | No: "Printed edition not identified in the GRETIL header" | It is GRETIL's text (Stiehl) with machine-made Devanagari | **CC BY-NC-SA 4.0**, inherited from GRETIL | Yes in practice: "Download original TEI XML (.gz)". robots.txt allows /puranas. |
| wisdomlib.org/hinduism/book/bhagavata-purana-sanskrit | Only partly: "Source 1: motilalbanarsidass.com, Source 2: sa.wikisource.org". No edition details are given. | Not stated | **No licence stated** on the book page | **No.** Chapter pages return HTTP 403 with a Cloudflare "Just a moment..." challenge. robots.txt disallows `/print-chapter.php*`. |
| gita.srimadbhagavatam.org/downloads/SB-Sanskrit.html | No | Not stated. The site is maintained by Anand Aadhar (R. P. B. A. Meijer). | **None for the Sanskrit.** The Creative Commons statement on the site covers its English translation. | Technically yes (PDF/EPUB links, robots.txt `Crawl-delay: 1`), but no licence covers the text |

**Chosen source: GRETIL.** It names its transcriber, states an explicit licence that allows research use, and allows bulk download. The Living Bliss copy is the same GRETIL text, so it adds no independent witness.

## Details and exact terms

### 1. GRETIL (selected)
- URLs: `https://gretil.sub.uni-goettingen.de/gretil/corpustei/sa_bhAgavatapurANa.xml` is the canonical TEI file. The HTML transformation is at `.../corpustei/transformations/html/sa_bhAgavatapurANa.htm`.
- Header, quoted from the file:
  - "This e-text was provided to GRETIL in good faith that no copyright rights have been infringed. If anyone wishes to assert copyright over this file, please contact the GRETIL management at gretil(at)sub(dot)uni-goettingen(dot)de. The file will be immediately removed pending resolution of the claim."
  - "Distributed under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License."
  - Legacy header: "Bhagavata-Puranam (Skandhas 1 - 12) / Input by ... / (contributed by Ulrich Stiehl) / CURRENTLY UNDER REVISION! (24.2.2006)".
- Edition: the printed edition is **not identified**. The verse numbering covers 90 chapters in Skandha 10, with 69 verses in ch. 1 and 69 in ch. 47. This looks like the common vulgate, but GRETIL does not say which printed edition was used.
- Known artefacts in the file:
  - Long-metre verses are labelled `*`, and 207 of them in Skandha 10 repeat their first half-line.
  - 10.15.11 and 10.33.3 are split into `_1` and `_2`.
  - Some `&amp;` entity residue appears inside long-metre verses.
  - Chapter colophons are not printed.

### 2. Living Bliss Digital Library
- Its own page states: "This text and our script conversion are available under CC BY-NC-SA 4.0, including attribution, noncommercial use and share-alike requirements. This licence applies to the text, independently of the site design."
- Edition: "Printed edition not identified in the GRETIL header. The legacy header marks the electronic text as under revision (24 February 2006)." The page also says its "Devanāgarī is generated from IAST and awaits proofreading."
- This is a derivative of GRETIL. It is useful as a reader but has no separate provenance.

### 3. Wisdom Library
- The book page says: "The full text of the Bhagavata Purana [sanskrit] is available here and publically accesible (free to read online). Of course, I would always recommend buying the book so you get the latest edition."
- It lists its sources as motilalbanarsidass.com and sa.wikisource.org. Neither the edition nor the transcriber is given, and the book page states no licence.
- Chapter pages are behind a Cloudflare challenge (HTTP 403). This counts as a bot wall, so **nothing was downloaded**. Do not use it for bulk acquisition.

### 4. gita.srimadbhagavatam.org
- The Sanskrit page gives only the verse-code format. It states no source, transcriber or licence.
- The home page says the site "does offer under the Creative Commons copyright an as-it-is translation of the verses". That sentence covers its English translation, not the Sanskrit. The hyphenated romanization style suggests an ISKCON/BBT-lineage text, but the site does not say so.
- Not used: no licence covers the Sanskrit and its provenance is unknown.

## What the project may do with the GRETIL text

- **Research and internal use**, including reading, analysis and short quotation, is permitted under CC BY-NC-SA 4.0. Always attribute: *"Bhāgavatapurāṇa, GRETIL (SUB Göttingen), data entry Ulrich Stiehl, CC BY-NC-SA 4.0"*.
- **NonCommercial:** the GRETIL file, and anything adapted from it, must not be shipped in a commercial product or app without separate clearance. The Sanskrit work itself is public domain, but this particular digital transcription is licensed.
  - For commercial use, re-key from a public-domain printed edition, or get permission from GRETIL or the contributor.
- **ShareAlike:** derived datasets that adapt the transcription, such as the extracted Skandha 10 file and Sanskrit excerpts in our JSONL, should carry the same licence label. Original English summaries written by us are our own work. Citing chapter and verse numbers carries no licence obligation.
- **Takedown clause:** GRETIL may withdraw the file if a copyright claim arises. The SHA-256 values in `raw/bhagavata_sanskrit/sources.json` record exactly which version we used.

## Files

- Raw files are in `data/braj-atlas/raw/bhagavata_sanskrit/`:
  - `sa_bhAgavatapurANa.xml` (TEI, complete)
  - `sa_bhAgavatapurANa.htm` (GRETIL HTML)
  - `bhagavata_skandha10_iast.txt` (Skandha 10, chapters 1-90, extracted verbatim)
  - `sources.json` (URLs, date, SHA-256, edition, terms)
- Extraction output: `research/batch/scripture/bhagavata_10_01-23.jsonl`.
