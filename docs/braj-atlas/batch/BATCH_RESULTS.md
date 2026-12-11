# Source-first batch acquisition: results

Date: 2026-12-10. Internal only: nothing is published, production Supabase is untouched, and the emulator was not used.

The live numbers are regenerated in `PROGRESS_REPORT.md` (in this folder) by `tools/braj_atlas/p3_progress.py`. That report also contains unedited sample profiles for each batch. To rebuild everything offline: `python -P -m tools.braj_atlas.run_all --batch`.

## 1. Method (existing tools, no new architecture)

1. **Read each source once, completely.** Growse (all 546 leaves) went to 6 extraction agents and the Gaudiya guide (all 700 pages) to 4. All ten used one spec (`research/batch/EXTRACTION_SPEC.md`): one fact per record, with page, historical spelling, evidence class, entities and conflicts.
   - Result: **3,261 claims** — 1,897 from Growse and 1,364 from the guide.
   - Guide claims are paraphrased facts only, ≤40 words, with no quotes.
2. **Match** (`p3_batch_match.py`), against canonical candidates, the 7 van points and OSM settlements.
   - Uses reviewed historical-spelling aliases (Brinda-ban → Vrindavan, Gobardhan → Govardhan, Nand-ganw → Nandgaon, Javata → Jao, Sri-kund → Radha Kund, …).
   - Name-only settlement matches must be unique within 50 km of Mathura.
   - Writer-reviewed rejections and match overrides are applied.

   | Result | Claims |
   |---|---|
   | Matched to a place | 1,033 |
   | Attached to a village or town ("spot not located") | 1,591 |
   | In the discovery queue (`research/batch/discovery_queue.csv`) | about 1,500 place names |

3. **Profiles sized to the evidence.**
   - A pack builder sets each place's maximum level from its claims.
   - 7 writing agents wrote EN/HI/GU profiles under `WRITING_SPEC.md`: claims only, cited, attributed, no padding.
   - The merge step audited them: **1,090 citations, 0 missing**.
   - Every place gets a basic profile from fixed EN/HI/GU templates (`p3_profiles_basic.py`).

## 2. Counts

| Measure | Value |
|---|---|
| Canonical located places (after duplicate links and suppressions) | 1,876 |
| Basic profiles (EN/HI/GU templates) | 1,362 |
| Evidence profiles, location confirmed | 200 + 10 pilot |
| — of which villages and towns | 97 |
| Evidence profiles held back (unconfirmed / no longer resolving) | 4 / 13 |
| Spiritual profiles | 134 |
| Historical profiles | 100 |
| Audio-guide-ready (narration EN/HI/GU, manual playback only) | 41 (31 batch + 10 pilot) |
| Unique places with a Hindi description | 1,464 |
| Unique places with a Gujarati description | 1,464 |
| Unique places with a Hindi name | 1,115 (1,071 machine transliteration, review pending) |
| Source-backed claims | 3,261 batch + 76 pilot |
| Scripture references independently located | 8 |
| Sacred vans: distinct names / located at settlement level | 17 / 11 |
| Upvans: distinct names / located | 38 / 15 |
| Padav sthals named / located | 2 / 0 |
| Verified media assets | 19 |

**Batches:**

| Batch | Profiles |
|---|---|
| A. Guide-linked | 71 |
| B. Growse-documented | 127 |
| C. Vans and upvans | inventories (see §4) |
| D. Leela sthals | places with tradition claims, counted in the progress report |
| E. Named temples | counted in the progress report |
| F. Kunds, ghats, ashrams, baithaks, samadhis | counted in the progress report |
| G. Villages | 97 |

**Sample (Unchagaon, audio-level, EN short):**

> Unchagaon, about a mile west of Barsana, is remembered in the Gaudiya parikrama guide as the village of Lalita [vmp_2:57]. Growse (1883) recorded an ancient, well-endowed temple of Baladeva in the village [growse_5:113].

Hindi: बरसाना से लगभग एक मील पश्चिम स्थित ऊंचागांव को गौड़ीय परिक्रमा-मार्गदर्शिका ललिता जी के गाँव के रूप में स्मरण करती है … (machine translation, review pending).

## 3. Primary sources (§2 of the brief)

| Work | Result | Rights |
|---|---|---|
| Dutt, *Bhagavata Purana* English tr. (Calcutta 1895–96) | **Acquired:** Internet Archive scan. It contains Books VII–IX and **only Book X chapters 1–6** plus Book X's full contents list. Chapters 7–90 were not found online. HathiTrust and NDLI are behind bot checks; not bypassed. | Public domain (Dutt d. 1912) |
| Garga Samhita | **Acquired:** Sanskrit text of the Venkateshvara Press edition, Bombay, samvat 1949 (1892–93), and the Sanskrit Wikisource text. No English translation that is public domain or openly licensed for our use. | 1892 edition: public domain. Wikisource: CC BY-SA 4.0 |
| Vraja-bhakti-vilasa | **Not acquired.** Jiva Grantha Mandira has an unedited romanised transcription (2007, "in great need of editing"), with a © footer, no source edition and no terms. IGNCA does not list it. | Catalogue facts only |
| Growse, 3rd ed. 1883 | Fully processed (above) | Public Domain Mark |
| Gaudiya guide (BVMLU) | Fully processed, facts only | Copyright, Gaudiya Vedanta Publications |

**Scripture verified directly from these texts** (`research/batch/scripture_verifications.jsonl`):

| Ref | Place | Reference |
|---|---|---|
| SV1–2 | Bhandirvan | Garga Samhita, Goloka Khanda 15.60–61 (the marriage "at Bhandira on the Yamuna bank", performed by Brahma) and ch. 16 colophon "Śrī Rādhikā-vivāha-varṇanam" |
| SV3–4 | Radha Kund, Kusum Sarovar | Giriraja Khanda 3.7.8 and 3.8.6 (Radha-kunda and Kusumakara among Govardhan's tirthas) |
| SV5–6 | Manasi Ganga | Giriraja Khanda 3.4.15 and 3.10.39 |
| SV7–8 | Mathura birth; Putana | Dutt, Book X ch. III and ch. VI |

Glosses are our own literal renderings. A page check against the 1892 edition is pending.

## 4. Vans, upvans, padav sthals (batch C)

`research/batch/inventories/vans_upvans_lists.csv` compares the lists separately, without merging them:
- Mathura pilgrim manual (12 bans, **24 named upabans**), as given by Growse 1883 pp. 80–81.
- Vraja-bhakti-vilasa (12 bans, upabans, prati-bans, adhi-bans), as given by Growse p. 90.
- Gaudiya guide (Padma 12, Varaha 12, the 12 forests of Vrindavan).

**New:** the government's unnamed "24 upavans" now has a **named 24-item list**, from the pilgrim manual via Growse. 15 of the 38 distinct upvan names resolve to a village point. No extent is established.

**Padav sthals:** none named beyond the government's 2. The 11 halting-place mentions are traditional Ban-jatra and yatra camps (e.g. Madhu-ban as the first halt; Dig). They are kept separate from government padav sthals.

## 5. Data quality applied (§7) — reversible change log `out/internal/corrections/changes.jsonl`

| Item | Action |
|---|---|
| 15 recommended duplicate links | Applied as canonical groups, with both source records kept. Plus the pilot groups (Janmabhoomi ×4, Radha Rani ×2, Nidhivan ×3, Bhandirvan ×2) and the Russian-script Banke Bihari. **20 groups, 23 records hidden behind their primary.** |
| 2 rejected duplicates (Kusum Van ≠ Kusum Sarovar) | Recorded as distinct |
| 2 unresolved (Jugal Kishore, Suraj Kund) | Left open |
| 10 accepted leela links | Attached, keeping their original evidence class; shown as "link reviewed" |
| 4 rejected leela links | Recorded |
| 2 unresolved leela links (Kishori Kund, Belvan) | Left open |
| Prem Mandir Wikidata coordinates | Rangeeli Mahal (BRJ-01804) and Chandrodaya Mandir (BRJ-01799) suppressed from the map. No new coordinates invented. |
| Distinct Banke Biharis (BRJ-00501, BRJ-00931) | Note "different temple from the Vrindavan Banke Bihari" |
| Writer-found false village matches | 18 settlement rejections, plus 7 claim-to-candidate overrides (e.g. Sitala ghat ≠ Shiv taal; Gobind Deva → BRJ-00919) |

Each entry records its evidence and who decided it ("AI evidence review, pending human confirmation"). To revert one, set its status to `reverted`.

**Protected-monument counts, reconciled:**
- Wikidata claims protection for **47 unique places**: 30 national and 17 state (15 Rajasthan, 2 UP).
- **46 are confirmed:** 29 national on ASI's list; 15 Rajasthan on the state department's list (2021 archived copy); 2 UP on ASI's copy of the UP state list (2018 archived copy).
- **1 unconfirmed:** Kaccha Bag (national claim).
- My earlier "30 national + 15" was wrong; the national confirmed count is 29.
- Basic profiles state a designation only where it was confirmed, citing the list and serial number.

## 6. Geographic safety (§8)

- **Ter Kadamba:** the Ter Kadam Kund link is now "**nearby (69 m), proximity only, not confirmed as the same spot**".
- **Govardhan:** split into three entities.
  - The **ridge** (BRJ-01660).
  - The **town** (OSM node 2275304393).
  - The **parikrama route** (`osm_govardhan_parikrama_route.geojson`).
- **Automatic GPS-triggered narration is disabled for all places.** Narrations are offered as text for manual playback, with citation brackets stripped for text-to-speech (`narration_tts`).
- **Village-level claims** are worded "within the village"; no text says the devotee is at a leela spot.
- **Forest and upvan points** always state that the extent is not established.

## 7. Photographs (§9)

All 45 proximity-found Commons images were checked against their file-page metadata and a thumbnail:

| Result | Count |
|---|---|
| Approved | 19 |
| Partial | 9 |
| Rejected (a different place, e.g. Shyam Kund filed under Radha Kund) | 16 |
| Watermarked | 1 |

- Barsana: only 1 of the 9 shows the temple.
- Approved assets (`out/internal/media_assets.csv`) carry source URL, author, licence, attribution text, share-alike, modification note, people flag and canonical place ID.
- The app shows the credit; image files are not bundled.
- No AI-generated images were used.

## 8. App (internal bundle only)

- **New in the bundle:** evidence and basic profiles (shown in the user's language, with an EN fallback), narration text marked "manual playback only, no GPS trigger", 97 village points (restricted tier), transliterated Hindi names marked "review", reviewed photo credits.
- **Hidden:** duplicate records (their names stay searchable); the 2 suppressed points.
- **Checks:** TypeScript and ESLint clean for the Atlas; 5/5 search tests and 27/27 Python tests pass.
- **Production safety:** re-verified after these changes. A fresh `expo export` with `EXPO_PUBLIC_APP_ENV=production` contains 0 `BRJ-` IDs, 0 `upbtvp_bdp`, 0 profile citations and 0 narration text.

## 9. Remaining source gaps

- Dutt Book X chapters 7–90: the core Braj episodes.
- A clean *Vraja-bhakti-vilasa* edition.
- Darshan timings from managing bodies.
- Narrative sources for Prem Mandir, ISKCON and other modern temples.
- The 34 unnamed government padav sthals.
- OCR of the scanned Hindi plan pages.
- About 1,500 discovery-queue names that need a location.
- Language review of all HI/GU text and 1,071 transliterated names.
- Tradition-holder review: Gaudiya and Pushtimarg separately.
- Physical-device testing.
