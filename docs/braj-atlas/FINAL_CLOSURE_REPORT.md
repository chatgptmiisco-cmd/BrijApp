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

## Addendum: server-side pagination (owner request after closure)

Request: render the data in Explore, paginate on the server, load on scroll/open, no lag from heavy data.

* **Before**: the app required the 5.6 MB bundle and indexed 3,358 places in memory (dev builds). **Now**: the app holds none of it. `atlas-data.ts` no longer requires the JSON; the app only calls the development atlas service (`scripts/atlas-api.mjs`, logic in `atlas-service.ts`) which pages, searches, filters, assembles details and clusters map markers per viewport. The service is not part of any app build and serves the same database-generated schema-2 bundle (same contract tests).
* **Payloads** (measured against the real data): meta 2.9 KB; a page of 20 rows 5.1 KB (50-row cap, no profiles/claims/photos in rows); one place 4.6 KB (1.6 KB gzipped); map tile at zoom 9 2.7 KB, at zoom 16 22 KB (never more than 800 features; counts of clusters add up to the places in view).
* **App behaviour**: first page when a list opens; next page on end-reached (Explore: "Show more places"); detail fetched when a place is opened (cached for the session); search debounced 350 ms with stale responses dropped; map requests debounced and aborted when the view moves again; lists use FlatList virtualisation (`windowSize 7`, `removeClippedSubviews`); every request has a 15 s timeout and an inline retry on failure; the screen works when only part of the data failed.
* **Explore**: new `ExploreAtlas` section (kind chips with real counts, first 8 places, Show more, See all, search hits). Files: `atlas-client.ts`, `atlas-hooks.ts`, `atlas-service.ts`, `ExploreAtlas.tsx` (new); `AtlasScreen.tsx`, `PlaceDetail.tsx`, `atlas-data.ts`, `types.ts`, `strings.ts`, `ExploreScreen.tsx` (changed); `ExploreAtlasHits.tsx` (removed); `scripts/atlas-api.mjs`, `package.json` (`atlas:api`), `.env.example` (`EXPO_PUBLIC_ATLAS_API_URL`).
* **Tests**: app unit tests 361/361 (7 new service tests: page cap and exact coverage of a 169-row list with no duplicates, slim rows, English/Hindi/Gujarati server search with filters, distance-sorted nearby, on-demand detail, map clustering sums and absence of BRJ-01804, BRJ-01799, DOC-0383 at every zoom, meta size/counts); `tsc` 0 errors; `eslint src` clean; HTTP smoke test of every endpoint (200/404 as expected).
* **Production protection (re-run)**: see the scan result below. A production build never calls the service (`atlasBaseUrl()` is null unless the build is dev/staging).
* **Limits**: the phone must reach the PC service (same network or `adb reverse`); this is a development service, not a production backend. A production atlas would need the same endpoints on Supabase (RPC/views with RLS), which is deferred and needs the owner's approval. Not run on a device.

**Production protection after the change (actual scan of fresh Android exports):** neither the dev nor the production Hermes bundle contains any atlas data: 0/3,358 place ids, 0/2,836 claim ids, 0/1,663 profile texts, 0/19 photo files, 0/46 scripture labels, 0/18 timing lines, 0/2,053 restricted ids (both bundles 10.4 MB, down from 14.3 MB for dev). The service address is inlined only in the dev build, not in production; the client code is present in both but `atlasBaseUrl()` returns null unless the build is dev/staging. Restricted data now lives only in the local service's memory and the git-ignored file.

## Addendum 2: data stored in Supabase (owner decision)

Decisions: one Supabase project (`dptvnpbwbmyjwydqevyh`) for dev, staging and production; upload only the 1,305 public-candidate entries; keep the rest in a structured archive. This **replaces** the earlier local development service as the data source (the service script remains only as an optional local reference and for parity tests).

* **Applied to Supabase** (additive; checked first: no `atlas` objects existed, 11 migrations recorded, nothing altered): migration `20261215000000_braj_atlas_read_model` creates `atlas_places`, `atlas_claims`, `atlas_routes`, `atlas_meta` (row-level security, select-only for anon/authenticated, writes revoked) and the functions `atlas_meta`, `atlas_list`, `atlas_detail`, `atlas_map`, `atlas_routes` (+ two helpers). Table constraints make a restricted record or an unconfirmed/approximate point impossible to store.
* **Uploaded**: 1,305 places (1,303 with a pin), 1,074 claims, 1 route, 1 meta row, through `apps/mobile/scripts/atlas-upload.mjs --apply` (15 statements, full sync that also removes rows leaving the public set). Remote counts verified: 1,305 / 1,303 / 1,074 / 1; 0 restricted rows.
* **Verified through the app's own path (publishable key)**: `atlas_meta` 3.2 KB; `atlas_list` page of 20 = 5.8 KB in ~0.15-0.25 s; search "govardhan" → 18; `atlas_detail('BRJ-01629')` 4.9 KB with 6 nearby places and its photo; `atlas_detail('DOC-0383')` → null (restricted, not served); `atlas_map` at zoom 9 → 41 features / 2.9 KB covering 1,303 places. Anonymous insert and delete → HTTP 401; restricted rows visible: 0.
* **SQL vs TypeScript parity** (local scratch database loaded with the same files): totals identical in 13/13 list queries (English, Hindi, Gujarati, filters, facilities) and the map cluster sums equal the places in view at three zooms; first-50 order differs only inside equal scores (3 cases).
* **What stays out**: 2,053 restricted entries (1,321 documented-without-coordinates, 720 located, 12 forest points) and 411 claim texts of copyright-reserved sources (id/source/class are public, text withheld). Archive: `C:\Users\HP\Downloads\BrijApp\braj-atlas-restricted-archive\` (README, MANIFEST with SHA-256, per-group JSON, index CSV with the reason per record, claims, licences, complete bundle, database exports and backup, restore guide). The complete bundle was removed from the repository tree.
* **Effect on the app**: lists, detail, search, nearby and map now call Supabase (`atlas-client.ts`, key from `.env`); no PC service. The directory shows public-tier counts only (e.g. leela sthals, hills, stops and all documented places are restricted today).
* **Checks**: DB integrity 61/61; bundle contract 26/26 (5 new public-tier tests); reconciliation 11/11; app tests 361/361; `tsc` 0 errors; `eslint src scripts` clean.
* **Open points for the owner**: (1) the atlas screens are still limited to dev/staging builds; releasing them to production is a one-line decision plus the review caveats (machine translations, no field verification); (2) profile text for public places is partly derived from copyright-reserved facts-only sources (411 claim citations); the claim texts are withheld, the paraphrased profile sentences are published, confirm this is acceptable; (3) scripture leela labels on 12 public places summarise GRETIL/Wikisource passages (non-commercial / share-alike licences); no passage text is uploaded.
* **Bundle scan after the Supabase switch** (fresh Android exports, dev and production, full 3,358-entry probe set): 0 place ids, 0 claim ids, 0 profile texts, 0 photo files, 0 scripture labels, 0 timing lines, 0 restricted ids in either build. The app ships no atlas data; it reads Supabase.
