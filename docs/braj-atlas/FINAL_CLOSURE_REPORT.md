# Braj Atlas: final closure report (2026-12-11)

Phase closed at **code level**. No emulator, no physical device, no Supabase change, no new data, no audio. Nothing below has been seen rendered.

## 1. Checks completed and results

| Check | Result |
|---|---|
| Database integrity tests (`db_integrity`) | 61 / 61 pass |
| Bundle contract tests (`db_app_check`) | 21 / 21 pass |
| DB→app reconciliation (`db_app_reconcile`, new) | 11 / 11 pass |
| App unit tests (`node --test "src/**/*.test.ts"`) | 346 / 346 pass (12 in the atlas folder; skipped 0) |
| `tsc --noEmit` (whole app) | 0 errors |
| `eslint src` (whole app) | 0 errors, 0 warnings reported |
| Full refresh `db_pipeline` (with data steps) | exit 0; bundle SHA-256 identical to the previous run |
| `db_pipeline --skip-data` repeated | identical SHA-256 (`537fc0f5…cbf60`, schema 2, 3,358 entries; `generated_at` excluded) |
| Retired exporter `export_app_bundle` | raises `RuntimeError` ("superseded"); bundle unchanged afterwards |

Excluded checks: emulator/device rendering, MapLibre rendering, real photo downloads, Commons availability, run on iOS. Not run: `expo-doctor`, `prebuild:check`.

## 2. Production data protection (actual bundles, full-content scan)

Two Android exports were built with Metro, `EXPO_PUBLIC_APP_ENV=dev` and `=production`, and the Hermes bytecode was searched for **every** item below (UTF-8, and UTF-16 for Hindi/Gujarati text):

| Probe | Dev bundle | Production bundle |
|---|---|---|
| place ids (3,358) | 3,358 | **0** |
| restricted-tier ids (2,053) | 2,053 | **0** |
| claim ids (2,836) | 2,836 | **0** |
| claim texts (2,817) | 2,814 (3 not found verbatim, probably JSON-escaped characters; not a production concern) | **0** |
| profile texts (1,663) | 1,659 (4 likewise) | **0** |
| photo file names (19) | 19 | **0** |
| scripture labels (46) / official timing lines (18) / bundle note | 46 / 18 / 1 | **0 / 0 / 0** |
| Hindi names (1,160) / Gujarati names (1,043) | 1,160 / 1,043 | 38 / 9 (see below) |
| English names (>8 characters, 2,570) | 2,533 | 34 hits = 27 names |

The production hits are place names that the existing production app already ships in `core/presence/braj-towns.ts` (checked, e.g. Seva Kunj, Bhandirvan, Adi Badri, Katyayani Peeth, Raman Reti, Garud Govind), not atlas data. Both exports list the same 103 asset files (the 15 category icon PNGs are in both; they are artwork, not data). The dev bundle is 14.3 MB, production 10.2 MB (the 4.1 MB difference is the atlas). Unrelated features: unit tests, tsc and eslint are green; production asset list unchanged.

## 3. Reconciliation (authoritative: `out/internal/exports/app_reconciliation.json`)

Database `atlas.places` = **5,771 rows**:

| Part | Rows |
|---|---|
| Included as app entries | 3,358 = 1,877 located + 1,321 documented + 148 referenced settlements + 12 forest points |
| Reviewed duplicates folded into a canonical entry (names kept as aliases) | 24 |
| Source leads without coordinates (`NOCOORD:`) | 270 |
| `unresolved` documented records (database only) | 60 |
| Settlement reference records with nothing documented | 2,059 |

* **3,258** distinct canonical + documented places = 1,877 located + 1,381 documented. In the app: 1,877 + 1,321 (60 unresolved withheld) = 3,198 of them, plus 160 auxiliary entries (148 settlements + 12 forest points) = **3,358**.
* **2,536** destinations (destination groups) + **822** searchable-only (516 visitor facilities + 306 historical names) = 3,358.
* **2,023** mapped (1,875 located places with a source-published point + 148 settlement points) + **1,335** without a pin (1,321 documented + 12 forest points + 2 suppressed located places) = 3,358.
* Every marker equals the database centroid, has `source_published_point` precision and is a located place or settlement. BRJ-01804, BRJ-01799 and the unconfirmed DOC-0383 have no marker; no village-level, regional, unknown, approximate or unconfirmed entry has one (7 village-level forest points are withheld).

## 4. Photographs

* Bundle holds exactly the **19** visually checked photos on 8 places (19 distinct assets); the **100** metadata-only photos remain in the database.
* All 19 carry author, licence (CC BY-SA 3.0 ×7, CC BY-SA 4.0 ×6, CC BY 3.0 ×5, CC0 ×1; 13 share-alike), licence URL, attribution text and Commons page. The detail screen shows the attribution line and an "open source page" link under each photo.
* **Defect fixed:** photos had no failure handling. New `PhotoCard` (in `PlaceDetail.tsx`): loading placeholder, on error a notice with "Try again", credit and source link always shown, opening the source link cannot throw. A failing image cannot affect the rest of the detail screen.

## 5. Defects found and fixed in this closure pass

1. Photo loading / error states missing (above).
2. `run_all.py` still called the retired exporter, which could have overwritten the schema-2 bundle: calls removed and the exporter now raises.
3. Added the DB→app reconciliation tests to the pipeline (previously the count relationships were only documented).
No other defects were found.

## 6. Changed files (this phase)

Pipeline (`tools/braj_atlas/`): `db_app_bundle.py` (new), `db_app_check.py` (new), `db_app_reconcile.py` (new), `db_pipeline.py`, `export_app_bundle.py` (retired), `run_all.py`.
App (`apps/mobile/`): `src/features/atlas/` — `types.ts`, `atlas-data.ts`, `search.ts`, `search.test.ts`, `AtlasScreen.tsx`, `PlaceDetail.tsx` (new), `ExploreAtlasHits.tsx` (new), `strings.ts` (new), `text.ts` (new), `map-icons.ts` (new); `src/features/explore/ExploreScreen.tsx` (one import and one line); `assets/atlas-icons/*.png` (15, new). Generated and git-ignored: `atlas-internal.generated.json`.
Docs (`docs/braj-atlas/`): `INTEGRATION_REPORT.md`, `PENDING_WORK.md`, `DB_HANDOVER.md`, `BUNDLE_VS_DATABASE.md`, `DATA_BACKLOG.md`, this file. Bhajan code and other sessions' files were not touched.

## 7. Known limitations

* Nothing was rendered or tapped; layout, icons, clustering, dark mode, large text, Devanagari/Gujarati readability are all unverified.
* Map labels are **Latin only** by decision. Provider glyph ranges: Devanagari served (shaping unverified), Gujarati 404. Native Hindi/Gujarati map labels stay in `PENDING_WORK.md` (self-hosted glyphs).
* The map needs a development build (MapLibre is native; Expo Go does not contain it) and an internet connection for the base map and for photographs.
* Hindi/Gujarati texts and UI strings are machine-written; scripture readings await expert review; no coordinate is field-verified; timings are as read from official pages on the stated dates.
* Only one parikrama route geometry exists (OSM Govardhan, 189 points).
* The atlas is internal: it is only reachable in dev/staging builds.

## 8. Physical device testing instructions

See `DEVICE_TEST_HANDOVER.md` (commands, environment, navigation, checklist, logs).
