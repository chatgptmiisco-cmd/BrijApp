# Braj Atlas — Phase 3 completion review

Date: 2026-12-10. This review answers the nine tasks in the Phase 3 completion brief.

**Where the numbers come from.** Every number is computed by `tools/braj_atlas/p3_review.py` from the dataset files and written to `data/braj-atlas/out/phase3/review/`. The tables are rendered by `p3_review_md.py`:
- [`PHASE3_DATA_TABLES.md`](PHASE3_DATA_TABLES.md) holds the full tables for Tasks 1, 2 and 4.
- [`PHASE3_SAMPLE_RECORDS.md`](PHASE3_SAMPLE_RECORDS.md) holds the 20 sample places, with every field shown.

**What has not happened.** Nothing has been published, deployed, migrated or field-verified, and production Supabase was not touched.

## Corrections to the Phase 3 execution report

The review found three statements in `THIRD_EXECUTION_REPORT.md` that overstated results:

1. **"656 newly documented places" is too high.** A looser name check found existing candidates that the strict matcher missed:
   - 48 names have an exact name match among existing candidates;
   - 31 more have a close match;
   - examples are Manasi-ganga = BRJ-01240, Brahmanda-ghata = BRJ-01489, Kokilavana = BRJ-00749, Syama Kunda = BRJ-00611, and Nidhuvana = BRJ-00915, whose record has only a Hindi name.
   - Some of these matches are themselves wrong, such as Jatipura → "Jaipur Mandir".
   - **Bounds:** between 577 (if all 79 flagged rows are the same place) and 656 genuinely new names. All 79 flagged rows are in `review/newdoc_overlap_check.csv` for a human decision. Nothing was merged automatically.
2. **The leela associations are mostly not on the map.**
   - None of the 25 Krishna leela places is linked to a located record.
   - Only 3 located records carry a Radha Rani association.
   - The associations exist as source facts about names, not yet as attributes of mapped places.
3. **Restricted records were in production bundles.** Before this review, a production JavaScript bundle built on this machine contained all 1,901 Atlas records, including the restricted UPBTVP ones. This is fixed and verified (Task 8).

## Task 1: Actual spiritual data

| Category | Documented by a source | Geolocated | Spiritually enriched (Phase 3) | Cross-source corroborated | Eligible for public release* |
|---|---|---|---|---|---|
| Temples (all) | 537 | 537 | 8 | 17 | 343 |
| Named temples | 349 | 349 | 8 | 17 | 155 |
| Unnamed religious structures | 192 | 192 | 0 | 0 | 192 |
| Kunds | 115 | 115 | 30 | 21 | 41 |
| Ghats | 60 | 60 | 5 | 1 | 5 |
| Ashrams / maths | 16 | 16 | 0 | 0 | 8 |
| Samadhis | 15 | 15 | 0 | 0 | 8 |
| Sacred forests (12 traditional vans) | 12 | 7 (settlement point, not the forest) | 12 (unverified claims) | 12 (listed by 2+ traditions) | 0 |
| Upvans (list entries) | 35 | 10 | 0 | 0 | 0 |
| Padav sthals (named) | 5 (2 government, 3 trust claims) | 0 | 0 | 0 | 0 |
| Krishna leela sthals | 25 | 0 | 25 | 0 | 0 |
| Radha Rani leela sthals | 34 | 2 | 34 | 0 | 0 |
| Vaishnav baithaks | 3 | 3 | 0 | 0 | 1 |
| Villages and towns (Census 2011, Braj districts) | 2,483 | 728 (borrowed from same-name OSM places) | 54 | 0 | 0 |
| Traditional pilgrimage stops (4 sequences) | 427 (359 distinct names) | 158 | 427 | 0 | 0 |

\* **Eligible for public release** means the record is in the 1,172 OSM/Wikidata public-candidate set. It is still subject to ODbL obligations and counsel review, and it is not approved.

**Phase 3 names with no matching candidate (no point unless stated):** 26 temples, 73 kunds, 38 ghats, 52 van-type names (3 with a point) and 467 other places (107 with a settlement point). The overlap caveat above applies to these.

**Unique places across all files:** **2,621** distinct keys. Each key is either a located record ID or, for unlocated places, one normalised name. Because up to 79 of those names may already be candidates, the de-duplicated total lies between **2,542 and 2,621**. The 2,483 Census villages are counted separately and are not in this total.

The Phase 3 sources hold no Gujarati names, descriptions, deities, saints, darshan timings or photographs at all.

## Task 2: Traditional heritage coverage

The full tables are in [`PHASE3_DATA_TABLES.md`](PHASE3_DATA_TABLES.md):
- **12 vans:** every field the brief asked for, with "not available" where we have no value.
- **35 upvan list entries.**
- **5 named padav sthals.**
- **59 leela rows.**
- **5 route sequences.**

Summary:
- **Vans:**
  - 7 have a settlement-level representative point: Madhuvana/Maholi, Talavana/Tarsi, Kumudavana/Mukundpur, Bahulavana/Bati, Kamyavana/Kaman, Vrindavana and Mahavana.
  - 5 have no point: Khadiravana, Bhadravana, Bhandiravana, Belavana and Lohavana.
  - No van has an established extent.
  - The Hindi names are our editorial spellings, not from a source.
  - Significance comes only from the Trust site and is unverified.
- **Upvans:** no source we hold lists the government's "24 upavans". Braja Vastu Varnana prints 23 names under a "24" heading, and Vraja Bhakti Vilasa lists 12 Varaha upavanas. 10 have a settlement point; none has any significance text.
- **Padav sthals:**
  - The government deck states counts (36 in total, 28 in UP) and names two, Belvan and Bhandirvan. The Hindi plan (p.216) confirms the counts.
  - The two sources disagree on spacing: the deck says about 20 km apart, the Hindi plan an average of 10.5 km.
  - **34 government padavs are unnamed in every source we hold.** None is geolocated.
- **Leela sthals:**
  - 59 association rows: 19 source statements, 27 implied only by the name, and 13 unverified Trust claims.
  - Most are not linked to a mapped place; see correction 2.
- **Routes:**
  - 4 sequences from Gupta plus the Gaudiya chapter itinerary.
  - These are ordered lists of names only. **No route geometry exists.**

## Task 3: Sample records

All 20 requested places exist in the dataset. Most have two or more records, usually because the same place came from more than one source. [`PHASE3_SAMPLE_RECORDS.md`](PHASE3_SAMPLE_RECORDS.md) shows every field of each record from `braj_master_locations_internal.csv`, the set the local staging database was loaded from. It also shows each record's licence tier, its Phase 3 links (enrichment, leela rows, relationships, sequence stops, Gaudiya index entries) and any unlinked mentions in our sources. Fields we don't hold are marked `NOT IN DATASET`.

What the samples show:
- **Duplicates across sources:** many famous places exist as two records, one from OSM or Wikidata and one from UPBTVP, still unmerged. Examples are Kusum Sarovar (BRJ-00635 as a temple, BRJ-01303 as a kund), Prem Mandir (2 OSM records) and Nidhivan (3 records).
- **Thin spiritual content:** only Kusum Sarovar and Radha Kund carry a source-stated leela or scripture attribution. Every sample lacks a description, deity, saints, timings and photographs.
- **Hindi-only names:** Seva Kunj (BRJ-00916) and one Nidhivan record (BRJ-00915) have only a Hindi name in OSM. That is why the Phase 3 matcher, which matched on Latin names, missed them.
- **Unresolved identity:** Charan Pahari has two records, and the data doesn't say which of the two traditional Charan Pahari sites each one is. For Chaurasi Khamba, Wikidata gives one record as a mosque and another as a temple; both are kept as published.

## Task 4: Spiritual information completeness (1,901 located places)

| Field | Count | Percent |
|---|---|---|
| Hindi name | 82 | 4.3% |
| English (Latin-script) name | 1,523 | 80.1% |
| Gujarati name | 0 | 0% |
| Spiritual description | 0 | 0% |
| Historical description | 0 | 0% |
| Associated deity | 0 | 0% |
| Krishna leela association | 0 | 0% |
| Radha Rani association | 3 | 0.2% |
| Associated saints | 0 | 0% |
| Religious reference (scripture attribution) | 2 | 0.1% |
| Darshan timings | 0 | 0% |
| Licensed photographs | 0 | 0% |
| Enough source-backed content for Braj Shravan narration | 0 | 0% |
| Any Phase 3 spiritual item | 45 | 2.4% |

The zeros mean the data was never acquired. They do not mean the places lack these things. None of the sources we can lawfully use supplies descriptions, deities, saints, timings or photographs. Narration needs reviewed, licensed narrative text, and none exists yet.

## Task 5: Phase 2 versus Phase 3

| Measure | Phase 2 | Phase 3 |
|---|---|---|
| Located candidates | 1,901 | 1,901 plus 7 forest representative points in the app bundle |
| Existing places enriched | — | 45 (14 with 2 or more new classifications) |
| Relationships | — | 131 relationship edges plus 59 leela association rows |
| Previously unknown names documented | — | 656 listed; between 577 and 656 after review of the 79 flagged overlaps |
| Missing coordinates recovered (of 270) | — | 33 at settlement level; 118 remain unconfirmed proposals; 119 not recovered |
| Traditional sequences | 0 | 4 (427 stops) plus the Gaudiya itinerary and a 496-entry index |
| Rajasthan/Haryana documented places with a point | 219 candidates | +38 from the sequences (29 Rajasthan, 9 Haryana) |

**Why only 7 geographic records were added:**
- Phase 3's sources are texts: itineraries, indexes and lists. They give names and order, not coordinates.
- A point was added only where a name resolved to an OSM settlement node under strict rules, and only the 12 vans got map records.
- The other matches were attached to existing records, or kept as documented-without-coordinates, rather than turned into new map markers.
- Making more markers would have meant inventing coordinates or treating a village point as the site itself.

**Sources acquired:**
- Gupta's paper (from the author's own site), plus two more of his papers.
- The BVMLU Gaudiya parikrama book (715 pages).
- The Braj Dham Seva Trust site (35 pages).
- The UPBTVP Hindi plan, converted from its legacy font to Unicode with about 1.5% word error on a checked sample.

**Sources still inaccessible:**
- The Academia.edu copy (403 wall; not bypassed).
- The Entwistle book (catalogue page only).
- The individual padav sthal list, the 24-upvan list and corrected coordinates (all UPBTVP).
- The Braj Foundation survey data.
- INTACH listings.
- The Trust's underlying registry.
- The scanned Hindi pages (OCR too slow on CPU; no Tesseract installed).

## Task 6: MapLibre labels

**Status: root cause NOT established. Not fixed.** I could not reproduce and test on a device, for the reasons in Task 7. These were checked:

| Check | Result |
|---|---|
| Cluster count layer | `symbol` layer `atlas-cluster-count`, `text-field: ['get','point_count_abbreviated']`, filter `['has','point_count']`, added after the circle layer so it draws on top. This is the standard MapLibre clustering pattern and looks correct. |
| Cluster properties | `cluster`, `clusterRadius=46` and `clusterMaxZoom=12` are set on the source, and the clusters render (bubbles visible), so `point_count` exists. |
| Font stack | `Noto Sans Bold`, which is one of the three fonts the OpenFreeMap Liberty style itself uses. |
| Glyph URL and HTTP | `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf`. From the host, with the app's User-Agent, both Regular and Bold return **200** for range 0-255 (Latin) and 2304-2559 (Devanagari). |
| Scope of the defect | The **base map's own labels** are also missing, not only ours. So the cause is below our layer config: glyph loading, or text rendering in general. |
| Request path | `TransformRequestManager.addHeader` (the app's User-Agent) makes MLRN replace MapLibre's OkHttp client with one that has an interceptor. I read its source: it preserves URL encoding, so it should not break the `%20` in glyph URLs. **Not confirmed on device.** I enabled its debug logging (`log.tag.TransformRequestInterceptor`), but could not get the Atlas loaded again to capture glyph requests. |
| GPU renderer | The emulator draws with **SwiftShader**, a software GL ("Android Emulator OpenGL ES Translator (Google SwiftShader)"). It is a plausible cause of missing SDF text, but **unproven**. |
| Native logs | No MapLibre error lines were seen in the session that did render the map. |
| Devanagari | Glyphs are served (range 2304-2559). MapLibre Native has **no complex-script shaping**, so Hindi labels with conjuncts may draw with broken letter order even when labels work. This needs a check on a phone. |

**Next diagnostic steps, in order:**
1. **Run on a physical arm64 phone.** If labels appear there, the cause is the emulator renderer.
2. **If labels are missing on the phone:**
   - capture glyph request lines with `adb shell setprop log.tag.TransformRequestInterceptor DEBUG`;
   - test a build without the `identifyAppToTileProvider` call, to rule out the client swap.
3. **On an emulator:** start it with `-gpu host` and compare.

## Task 7: Physical device testing

**Not done.** No physical device is connected; `adb devices` shows only `emulator-5554`. That emulator is shared with two other Claude sessions testing Mera Bhajan and Bhakti Sangrah:
- my session was interrupted by their relaunches and an external force-stop;
- `brijapp-81` has asked for the emulator for another 30 to 40 minutes.

I have not claimed any device result from unit tests. The only real device evidence so far is the earlier screenshot `screens/01_atlas_map_clusters.png`, which shows:
1. map loading;
2. real markers;
3. clustering, though without counts;
4. category chips;
5. missing-data and footer handling;
6. the restricted-tier legend.

**To test on a phone:**
1. **Build an arm64 debug APK.** The existing one at `C:\m\...\app-debug.apk` is x86_64 only. The native build fails in the project folder because of the Windows path length, so build from the short copy: in `C:\m\apps\mobile\android`, run `gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a`. The copy already has `buildStagingDirectory "C:/c"`. Before building, refresh `C:\m` from the project, because its sources are now older.
2. **Install it:** enable USB debugging on the phone, connect it, then run `adb -s <serial> install -r app-debug.apk`.
3. **Start Metro from the project:** in `apps/mobile`, run `EXPO_PUBLIC_APP_ENV=dev npx expo start --dev-client --port 8096`, then `adb -s <serial> reverse tcp:8096 tcp:8096`.
4. **Open the app** at `exp+mera-brij://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8096`. Complete onboarding, then go to Profile → Internal tools → Braj Atlas. Open it through the UI, not a deep link: a deep link restarts the dev client against a default Metro address.
5. **Check the 14 items.** For each, take a screenshot with `adb -s <serial> exec-out screencap -p > screens/NN_name.png`:

| # | Item | How to check |
|---|---|---|
| 1 | Map loading | Open the Atlas screen |
| 2 | Real markers | Zoom into Vrindavan |
| 3 | Cluster counts | Look for numbers inside the clusters |
| 4 | Cluster expansion | Tap a cluster |
| 5 | Place labels | Look for base map town names |
| 6 | English search | Type "kusum" |
| 7 | Hindi search | Type "गोवर्धन" using the Hindi keyboard; `adb input` cannot type Devanagari |
| 8 | Category filtering | Tap the Kunds chip |
| 9 | Details sheet | Tap a result |
| 10 | Nearby places | Tap "Search this area" |
| 11 | Current location | Tap the location button, and also deny the permission once |
| 12 | Missing data | Look for the "Not documented" rows |
| 13 | Source attribution | Look at the sources section of a place |
| 14 | Restricted-data protection | Look for amber outlines and the "Restricted" pill, and confirm the production build check below |

## Task 8: Production safety (done and verified)

**Problem:**
- `loadAtlas()` used a static `require('./atlas-internal.generated.json')` behind a runtime environment check.
- Metro bundles every static require, so the runtime check only hid the data.
- Proof: `expo export --platform android` with `EXPO_PUBLIC_APP_ENV=production` produced Hermes bytecode containing **all 1,901 `BRJ-` IDs**, including restricted records (`BRJ-00924 Adeeng Fort`, `upbtvp_bdp`).

**Fix:**
- New `apps/mobile/metro.config.js` (Expo default config plus one resolver rule). It resolves the internal Atlas file to an empty module unless `EXPO_PUBLIC_APP_ENV` is exactly `dev` or `staging`, so it fails closed.
- `loadAtlas()` now accepts only a value with a real `places` array.

**Verification:** a fresh production export (`--clear`) contains **0** `BRJ-` IDs, 0 `Adeeng Fort`, 0 `upbtvp_bdp` and 0 `provisional_bbox_v0`. Neither the bundle nor its 88 exported asset files contain any Atlas data. The one "Kusum Sarovar" string left in the bundle comes from the app's existing `seed.ts` and `braj-towns.ts`, not from the Atlas.

**Checks:** TypeScript is clean, ESLint is clean, the 5 search tests pass and the 27 Python tests pass.

**Decision for you:** preview (`staging`) builds still include the restricted records, because the Atlas is enabled for staging. Preview builds are distributed internally, to testers. If restricted records must not leave the team, change the gate to `dev` only.

## Task 9: Cleanup check (`C:\m`, `C:\c`)

I compared `C:\m` with the project file by file (`robocopy /L`), leaving out build folders.
- **No file exists only in `C:\m`.**
- Of the files that differ, the copies in `C:\m` are older: `atlas-data.ts`, `GenerationPanel.tsx` and `DiagnosticsScreen.tsx` have since changed in the project. Two generated files, `expo-env.d.ts` and the masked-view manifest, are identical in content.
- The only content unique to `C:\m` is my throwaway `buildStagingDirectory "C:/c"` line in its `build.gradle`.
- `C:\m` contains no datasets, documents or screenshots; those folders were excluded from the copy.
- `C:\c` (198 MB) contains only CMake build staging (`Debug/`, `tools/`).

Both folders are safe to delete. The only thing lost would be the x86_64 debug APK (125 MB), which can be rebuilt. **I have not deleted them.** Keep `C:\m` if you want to use it for the phone build in Task 7.

## Remaining data blockers

- **UPBTVP:** reuse terms; corrected coordinates for the 118 defects; the 36 padav sthal names and points; the 24-upvan list.
- **Licensed narrative content:** descriptions, deities, saints and timings, for example from temple trusts or a licensed gazetteer such as Entwistle/Brill.
- **Permission from V. K. Gupta** for the extracted inventories.
- **Braj Foundation and INTACH datasets.**
- **Licensed photographs.**
- **OCR of the scanned Hindi pages:** needs Tesseract with Hindi, or GPU OCR.
- **Human review:** 79 overlap flags, 155 duplicate pairs, 217 review candidates, and duplicate records for famous places (Task 3).

## Recommended next steps

1. **Physical-phone session (Task 7).** This also settles the label root cause.
2. **Human review pass** on `newdoc_overlap_check.csv` and the famous-place duplicates. Then attach the leela associations to the located records they belong to; this is where the "spiritual directory" value is.
3. **Hindi-name pass:** use the Hindi-only OSM names (e.g. BRJ-00915, BRJ-00916) and the converted Hindi plan text to add Devanagari names. Only 4.3% of records have one today.
4. **Narrative content:** approach the owners of licensed narrative sources (temple trusts, Gupta, Brill). Without it, Braj Shravan narration has 0 eligible places.
5. **Decide whether preview builds may carry restricted records** (Task 8).

---

## Addendum: work done without a device (2026-12-10, later)

### New authentic data: Wikidata (CC0) and Wikimedia Commons

Script: `tools/braj_atlas/p3_wikidata_enrich.py`. Raw API responses are saved under `raw/wikidata/p3_*.json` and recorded in the manifest. Outputs: `out/phase3/wikidata_enrichment.csv` and `wikidata_commons_images.csv`.

**277 candidates** have a Wikidata item, either as a source record or through an OSM `wikidata=` tag. Everything below is unverified community data, labelled as such in the app. Wikipedia article text was not copied; only article titles are stored.

| Fact | All 277 items | 93 temple, kund, ghat or heritage items |
|---|---|---|
| Hindi label | 70 | 17 |
| Gujarati label | 1 | 1 |
| English description | 236 (many are generic, e.g. "hotel in Mathura") | 47 meaningful |
| Hindi description | 58 | 11 |
| Deity (P825) | 4 | 4 |
| Heritage designation (P1435) | 47 | 47 |
| Inception date | 13 | 11 |
| English / Hindi Wikipedia article | 43 / 19 | 30 / 14 |
| Commons photo whose file page states a licence | 31 | 26 |

**Deity (4):** Krishna Janmasthan (2 records, Krishna), Radha Vallabh (Radha Krishna) and Madan Mohan.

**Heritage designations (47):**
- 30 are ASI Monuments of National Importance. They include Madan Mohan Temple (inception 1501), Radha Vallabh Temple (1600), Chaurasi Khamba temple, Kankali Tila, Deeg Palace and several kos minars.
- 17 are State Protected Monuments, including the Chhatris of Govardhan, the Tomb of Raskhan, "Sri Krishan ke paad and Gau Charan Chinh" and the Temple of Kedar Nath and Tank.

**Photo licences:** CC BY-SA 4.0 (9), CC BY-SA 3.0 (8), public domain (5), CC BY 4.0 (4), CC BY 3.0 (4) and CC0 (1). Each needs the attribution shown on its file page. No image file was downloaded or bundled; only the licence metadata was.

**Completeness after this pass (of the 1,901):**

| Field | Before | After |
|---|---|---|
| Hindi name | 82 (4.3%) | **103 (5.4%)** |
| Gujarati name | 0 | 1 |
| Deity | 0 | 4 |
| Heritage designation | 0 | 47 |
| Licensed photo reference | 0 | 31 (26 on spiritual or heritage places) |

Darshan timings, saints and narrative history are still 0. OSM has opening hours on 11 records, but they are mostly "24/7" and "sunrise-sunset", so they were not counted as darshan timings.

**In the app:** the internal Atlas bundle now carries these facts in a `wd` block. Wikidata Hindi and Gujarati labels are searchable. The detail sheet shows a "Wikidata (community data, unverified)" section with description, protection status and founding date, and the deity and photo rows use the Wikidata values. TypeScript, ESLint and the 5 search tests are clean.

### Data quality: new review queues (nothing merged automatically)

| File | What it holds |
|---|---|
| `review/same_place_link_proposals.csv` | **19 cross-source pairs**: the same named place recorded by different sources within 300 m. None of them was in the Phase 2 duplicate queue. Examples: Madan Mohan (BRJ-00587 OSM Hindi name ~ BRJ-01824 Wikidata), Radha Raman, Radha Shyamsundar, Prem Mandir, Kusum Sarovar, Manasi Ganga, Keshi Ghat, Vishram Ghat, Brahma Kund, Vrinda Kund, Govind Kund, Jugal Kishore, Suraj Kund, Deeg Fort, Kankali Tila. The 2 Kusum Van ~ Kusum Sarovar pairs are probably separate places (a grove and the sarovar) and need a reviewer. |
| `review/leela_link_proposals.csv` | **16 proposals** to attach an unlinked leela row to a located candidate, e.g. Seva-kunja → BRJ-00916, Nidhivan → BRJ-00915, Manasi Ganga → BRJ-00600/01240. Some are wrong (a generic "Radha Krishna Temple" elsewhere), so each needs a human decision. |
| `review/leela_settlement_level_locations.csv` | Leela spots placed at the **village their source names**, at village precision; the spot itself is not located. This covers **15 of 25 Krishna leela** rows (Mahavana for Putana, Trinavarta, the cart and Yamalarjuna; Nandgaon; Vrindavana; the van villages) and **6 of 34 Radha Rani** rows (Radha Kund village, Vrindavana). Javata did not resolve to a single OSM village. |
| `review/newdoc_overlap_check.csv` | 79 overlap flags (from earlier). |

**Possible new van point (lead only):** an OSM village **Lohaban** (27.5109, 77.7232) matches Lohavana, one of the five vans with no point. No source we hold ties the van to this village, so it is not added. A reviewer or a source should confirm it.

### MapLibre labels: further investigation

- **Native SDK:** MLRN 11.5.1 uses MapLibre Native Android **13.6.1, OpenGL variant** (`nativeVariant=opengl`), not the Vulkan default of the 13.x SDK.
- **Upstream reports:**
  - [maplibre-native#3939](https://github.com/maplibre/maplibre-native/issues/3939), "SymbolLayer labels are not rendered" (SDK 11.0.0, Android), has the same symptom: fill and circle layers render, symbol text does not. It is still open, with no root cause or fix.
  - [maplibre-plugins-android#60](https://github.com/maplibre/maplibre-plugins-android/issues/60) reports a symbol disappearing once a `textField` is set; the maintainer could not reproduce it.
  - Neither mentions SwiftShader.
- **Rendering surface:** the [MLRN v11 migration notes](https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11) say Android now uses `GLSurfaceView` by default instead of `TextureView`. That changes how the GL surface is composed and is another variable to test.
- **Emulator renderer:** the [Android emulator troubleshooting guide](https://developer.android.com/studio/run/emulator-troubleshooting) recommends switching the renderer (`-gpu host` / `swiftshader_indirect`) to isolate graphics bugs. Our emulator already uses SwiftShader.
- **Conclusion:** the root cause is still **not established**. In order of likelihood:
  1. the emulator's software renderer with MapLibre's SDF text shaders;
  2. a native text-rendering bug like #3939;
  3. a glyph-request failure through MLRN's replaced HTTP client. This one is least likely: glyphs return 200, and the interceptor preserves URL encoding.

  A physical phone separates (1) from (2) and (3) in one run. If a phone also shows no labels, the next test is a build with `androidView="texture"` and one without the User-Agent header.
