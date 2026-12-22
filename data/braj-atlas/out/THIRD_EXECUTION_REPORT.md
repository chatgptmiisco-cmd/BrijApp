# Braj Digital Atlas — Phase 3 execution report

> **Correction (2026-12-10 review):** see `review/PHASE3_COMPLETION_REVIEW.md`.
> - The "656 newly documented places" includes 79 names flagged as probable or possible existing candidates. The true figure is between 577 and 656, pending review.
> - None of the Krishna leela places, and only 3 located records for Radha Rani, are linked to a mapped place.
> - Before the review, a production bundle built locally contained the restricted Atlas records. This is now fixed with a build-time Metro guard and verified.

**Spiritual heritage acquisition and practical application integration**

Date: 2026-12-10. Every number below is computed from the CSV files in `data/braj-atlas/out/phase3/` by `tools/braj_atlas/p3_summary.py`, and written to `out/phase3/phase3_summary.json`.

Nothing here claims religious, historical or geographical completeness. Nothing has been published, deployed or field-verified, and no production migration was run.

## Evidence classes used throughout

- **`source_statement`**: a named source states the fact. A citation and page are given.
- **`name_implies`**: only the place's name implies the association, for example "Radha Kund". This is weaker evidence and is labelled as such in the app.
- **`third_party_claim_unverified`**: a claim from the Braj Dham Seva Trust site, which has not been checked against a primary source.
- **Representative point**: a settlement-level OSM place node for the modern village associated with a site. It is never the extent of a forest or a site. `traditional_extent` is **NOT ESTABLISHED** for every forest.
- **Source-documented vs field-verified**: every record is source-documented at most. **No record is field-verified.**

## Sources investigated (task 1)

| Source | Result | Licence tier |
|---|---|---|
| Academia.edu 39698492 (Gupta, *Braj 84 Kos Parikrama*) | HTTP 403 login wall. Not bypassed. | — |
| brajarchaeology.com/documents.html | The same paper is served by the author's own site. Two further papers were downloaded. | Internal; facts only (names, order, attributions). Permission request drafted. |
| thebraj.org (84-kos, public/84-kos, about, plus 35 place pages) | Braj Dham Seva Trust. Assessed in `trust_registry_assessment.md`. | Internal; claims recorded as unverified. |
| bvmlu.org *Sri Vraja Mandala Parikrama* (2nd ed., Gaudiya) | Chapter itinerary (19 chapters) and place index (496 entries) parsed. | Internal; facts only. |
| Google Books, Entwistle *Braj: Centre of Krishna Pilgrimage* | Preview only, with no machine-usable text. Not copied. | Licence request drafted (Brill). |
| upbtvp.in/braj-online | Portal page only, with no downloadable inventory. | UPBTVP request updated. |

**Braj Dham Seva Trust claim:** "112+ sacred locations".

| What the Trust claims | What was observed on the site |
|---|---|
| 112+ sacred locations | about 30 place pages |
| 44 (as stated by the Trust) | 14 |
| 12 (as stated by the Trust) | 6 |
| (no matching claim) | 8 padav groupings |

Of the observed place pages, 32 carry JSON-LD geo, and 15 of those could be compared with an independent point. The forest points differ from the OSM settlement points by **0.1 to 11 km**. The claim is not substantiated by what is publicly visible. A data-sharing request is drafted in `DATA_REQUESTS.md`.

No copyrighted prose is stored. Only names, order, page numbers and short attributions were extracted.

## 1. Newly documented spiritual places

**656** distinct place names from the sequences, van lists and Gaudiya index were not already among the 1,901 candidates (`newly_documented_spiritual_places.csv`).

| Status | Count |
|---|---|
| Settlement-level representative point, direct match | 100 |
| Settlement-level point, disambiguated by sequence adjacency | 10 |
| Documented without coordinates | 518 |
| Ambiguous (several candidates or settlements) | 26 |
| Rejected (one-letter prefix variant) | 2 |

They are documented but not located unless a point is stated, and none is published.

## 2. Existing places enriched

**45** of the 1,901 candidates gained spiritual classifications or relations, and **14** of them gained two or more (`enriched_existing_places.csv`). No duplicate place was created for a second category: a temple that is also a parikrama stop carries both on one record. The file `place_relationships.csv` holds **131** evidence-backed edges (place to sequence, tradition, leela or source). Conflicting traditions are kept as separate rows, each with its own source.

## 3. Traditional forests (12 vanas)

All 12 are identified in five compared lists:

- Braja Vastu Varnana, as printed by Gupta;
- Vraja Bhakti Vilasa (Padma), as printed by Gupta;
- the Jaina Vividhatirthakalpa (14th century), as printed by Gupta;
- the ISKCON Desire Tree page acquired in Phase 2, a secondary source;
- the Trust site.

Nine forests appear in all five lists (`traditional_forests_inventory.csv`).

- **7 have a representative settlement-level point:**
  - Madhuvana (Maholi)
  - Talavana (Tarsi)
  - Kumudavana
  - Bahulavana (Bati)
  - Kamyavana (Kaman)
  - Vrindavana
  - Mahavana
- **5 have no point:** Khadiravana, Bhadravana, Bhandiravana, Belavana and Lohavana. No settlement match passed the matching rules for them.
- **No polygons. `traditional_extent` = NOT ESTABLISHED for all 12.**
- The Devanagari names in the inventory were written by us; they do not come from a source.

## 4. Upvans

| List | Printed | With settlement point | Ambiguous |
|---|---|---|---|
| Braja Vastu Varnana (Gupta p.292, heading says "24") | 23 | 10 | 1 |
| Vraja Bhakti Vilasa, 12 upavanas (Varaha Purana) | 12 | 0 | — |

The government "24 upavans" figure is **not named as a list in any source we acquired**. The BVV list prints 23 names under a heading of 24. The located upvans are:

Satoha, Govardhan, Barsana, Parmandra, Nandgaon, Sanket, Gopalpur, Parsauli, Karahla and Dadhivana (Dahgaon).

## 5. Padav sthals

| Type | Result |
|---|---|
| Government-named | **2** (Belvan, Bhandirvan; UPBTVP deck p.15) |
| Government aggregates | 36 padav sthals, 28 in UP, average 10.5 km apart |
| Trust groupings | 3, recorded as unverified claims |

The government aggregates were confirmed visually by the Hindi agent on p.216 of the Hindi development plan. p.66 also splits them as 6 urban, 7 semi-urban and 10 rural.

**No source we hold names the 36 padav sthals individually.** They are listed in `padav_sthal_inventory.csv` (7 rows).

## 6. Krishna leela associations

`leela_associations.csv` holds:

- **18** source statements;
- **7** unverified third-party claims.

## 7. Radha Rani leela associations

- **1** source statement;
- **27** implied only by the place name, and labelled as such;
- **6** unverified third-party claims.

These numbers are small on purpose. Only associations a source states were recorded as such, and none were inferred from general knowledge.

## 8. Traditional pilgrimage sequences

These are kept separate by tradition (`pilgrimage_sequences.csv`):

| ID | Tradition | Type | Stops |
|---|---|---|---|
| S01 | Vallabha: Vallabhacarya, V.S. 1550 | ordered stops | 21 |
| S03 | Vallabha: Vitthalanatha, 2nd yatra, V.S. 1624, 11 days | day-wise ordered stops | 125 |
| S04 | Outer 84 kos circuit (Gupta) | site list, not ordered travel | 78 |
| S05 | Inner 84 kos, Gaudiya and Vallabha (present day) | ordered stops | 203 |
| GCI | Gaudiya (*Sri Vraja Mandala Parikrama*) | chapter itinerary | 19 chapters |

Of the 427 stop rows:

| Match result | Rows |
|---|---|
| Matched an OSM settlement | 124 |
| Matched an existing candidate | 23 |
| Matched by adjacency | 11 |
| Ambiguous | 26 |
| Rejected | 2 |
| Unmatched, no coordinates | 241 |

The Gaudiya index has 496 entries:

| Match result | Entries |
|---|---|
| Settlement matches | 42 |
| Candidate matches | 40 |
| Ambiguous | 19 |
| Listed with no match | 395 |

The following are kept distinct: inventories (van and upvan lists, the Gaudiya index), ordered stops (S01, S03, S05, GCI), government padav sthals (item 5), historical routes (S01 and S03 as accounts, **not paths**) and walking routes. **No route geometry was created**: an ordered sequence does not prove a path, and no navigable walking route exists in our data.

## 9. Rajasthan and Haryana

The sequences give **38** documented places with points: **29 in Rajasthan and 9 in Haryana**. Examples are Kaman, Sunehra, Bhanupur, Khoh, Punahana, Andhop, Bichhor, and Vimal Kund (all names as printed). The full list is in `rajasthan_haryana_documented_places.csv`; the state of each place is derived from the OSM locator. Phase 2 already had 219 candidates in these two states. These places are documented through the sequences only, and are neither field-verified nor confirmed by the state governments.

## 10. Previously missing coordinates (the 270)

| Result | Count |
|---|---|
| Recovered at settlement level, by name match to an OSM place node in the same district | 33 |
| Unconfirmed proposals only (UPBTVP defect hypothesis H1) | 118 |
| Not recovered | 119 |

**The 118 government coordinate defects are still unconfirmed.** The Hindi agent compared the Hindi development plan with English Vol IV:

- the Hindi plan prints **identical** coordinate strings;
- that includes the 126 Vrindavan rows with minutes or seconds ≥ 60, and the Barsana row with latitude printed as `k`.

So it is not an independent source, and no correction was applied. Only UPBTVP can resolve these.

## 11. Duplicate review

Rules R1 (an unnamed structure within 15 m of a named one) and R2 (a descriptor-only name within 30 m) were applied to the 166 pairs:

- **11 link proposals** (10 under R1, 1 under R2);
- **155 still need a human**.

No merge was applied. The **217** review candidates are unchanged except where item 2 enriched them.

## 12. Source and licensing status

| Source | Tier | Public DB? |
|---|---|---|
| OSM (Phase 2) | ODbL | Candidate only, after counsel review |
| Wikidata | CC0 | Candidate |
| Gupta paper (author's site) | Copyright; facts extracted | No; internal until permission |
| *Sri Vraja Mandala Parikrama* (BVMLU) | Copyright; facts extracted | No; internal |
| Braj Dham Seva Trust site | Copyright; claims unverified | No |
| UPBTVP plans and decks (English and Hindi) | Government, terms unclear | No; internal (restricted tier) |
| Entwistle (Brill) | Copyright, not used | No |

The app bundle marks every record `public_candidate` or `restricted`. The bundle is git-ignored and is loaded only when `EXPO_PUBLIC_APP_ENV` is `dev` or `staging`.

### Hindi development plan

`out/hindi_plan/REPORT.md` covers this work.

**Encoding diagnosis of the 266 pages:**
- **194 pages** are Kruti Dev legacy-font text.
- **13 pages** have a garbled Unicode layer (तीर्थ comes out as तीथध). They were not imported.
- **38 pages** are the English appendix.
- **21 pages** are images, 7 of them with only a few characters of text.

**Converter:**
- A Kruti Dev to Unicode converter was written (`tools/braj_atlas/krutidev.py`), and its 9 tests pass.
- Manual validation compared 12 passages on 11 pages against page renders: **21 of 1,428 words were wrong (1.5%)**.

**Content found:**
- The Hindi pages are proposed-project tables, not a heritage inventory with coordinates.
- They contain no list of individual padav sthal names.
- 14 extract lines are visually validated. Nothing from them was imported into place records.

**OCR:** CPU OCR (easyocr) did not finish one page in about 6 minutes. The scanned pages, and a 5-page Hindi research compilation, are **still unread**. The install also upgraded torch in the local Python environment from 2.7.1 to 2.15.0.

## 13. Working internal app demonstration

The Atlas is part of the existing app, at Profile → "Internal tools" → **Braj Atlas** (route `/settings/atlas`). It uses the existing design system: AppScreen, AppHeader, StatusPill, ListGroup, PressableScale and the theme colours. It is not a separate app and has no admin portal. The data is the local bundle `atlas-internal.generated.json` (1,908 places). It is loaded only when `EXPO_PUBLIC_APP_ENV` is `dev` or `staging`; the production route redirects and the profile row is hidden there.

**Ran on device:**
- A debug dev client was built and installed on an Android emulator (API 36, x86_64), and the Atlas screen opened.
- What showed on screen:
  - real clustered markers on the OpenFreeMap/OSM base map;
  - the "Internal - not reviewed, not published" label;
  - "1908 of 1908 places";
  - category chips with counts (All 1908, Temples 596, Kunds & water 183, …);
  - the "Search this area" and location buttons;
  - the empty "Nearby" state;
  - the missing-information footer: 270 places without coordinates, the provisional scope, and the amber outline for restricted records.

**Not shown on device in this run:**
- Typing a search, the detail sheet (sources, verification, spiritual significance), the nearby list and cluster tap-to-zoom were **not** exercised on the device. The emulator ran out of memory: about 2 GB of RAM with swap full, on a host with 0.5 GB free. Input was delivered with long delays to the wrong screens, and the emulator was rebooted.
- I also found that another Claude session was using the same emulator at the same time to test Mera Bhajan. I stopped using the emulator and told that session.
- Search logic (Hindi Devanagari and English, skeleton matching) and nearby distance logic are covered by unit tests (`search.test.ts`, 5 passing). They are **not** shown on screen.

**Defect seen on the device:**
- No text labels render on the map. That covers both the cluster-count numbers and the base map's own place names.
- The glyph file the style uses (`Noto Sans Bold`) returns HTTP 200 from the host, so the cause is **not established**. It may be emulator-specific, and it needs checking on a physical device.

**Build notes:**
- The native debug build fails in place with a Windows path-length error in `ninja`, even with Windows long paths enabled.
- It was built from a throwaway copy at `C:\m`, with `buildStagingDirectory "C:/c"` set **in the copy only**.
- The project's own Gradle files were not changed.

**Checks:** TypeScript is clean, ESLint is clean on the Atlas files, the 5 search unit tests pass, and the Python tests pass (27 total, including the Hindi converter tests).

## 14. Screenshots of the map integration

`docs/braj-atlas/screens/01_atlas_map_clusters.png` is an actual adb screenshot of the app on the emulator. It shows the Atlas screen with clustered markers, filter chips, the status label and the missing-information footer.

It is the only screenshot taken. There are no screenshots of search results, the detail sheet or the nearby list, for the reason given in item 13. No mock-ups were substituted.

## 15. Outstanding external data requests

These are drafted in `DATA_REQUESTS.md` for the owner to send:

| Organisation | What we need |
|---|---|
| **UPBTVP** | Terms of use for the plans; corrected coordinates for the 118 defects; the 36 padav sthal names and points; the 24 upvan list |
| **The Braj Foundation** | Its kund and van survey data and licence |
| **INTACH (Mathura chapter)** | Listed heritage inventory with locations |
| **Braj Dham Seva Trust** | The registry behind the "112+" claim, its sources and a licence |
| **Parikrama organisers** (Gaudiya and Pushtimarg) | Current stop lists, padav arrangements and walking tracks |
| **Religious institutions** (temple trusts, Vallabha baithak custodians) | Baithak lists and samadhi records |
| **V. K. Gupta** | Permission to use the extracted inventories |
| **Brill / Entwistle** | Licence for the Braj gazetteer |

## Remaining limits

- Nothing is field-verified.
- 518 newly documented places and 119 of the 270 have no coordinates.
- 155 duplicate pairs and 217 review candidates need a human.
- The ODbL counsel review is pending.
- The Hindi scanned pages are unread.
- No forest extent and no route geometry exist.
