# Database handover for the application-integration phase

Status 2026-12-11. **Local database only** (`braj_atlas_local`, PostgreSQL 16 + PostGIS 3.4 in WSL). Nothing is applied to Supabase. No app code reads the database yet. Read this with `DB_CONTRACTS.md` (rules), `DB_QUERIES.md` (tested queries), `DB_INTEGRITY_REPORT.md` (61 tests), `BUNDLE_VS_DATABASE.md` (what the app has vs the database) and `DATA_BACKLOG.md`.

## 1. Local setup (from nothing)
Prerequisites: PostgreSQL 16 with PostGIS 3.4 and `pg_trgm`, Python 3.12 with `psycopg2`.
```
# start PostgreSQL (WSL) and keep the WSL session alive
wsl -u root -- bash -c "service postgresql start; sleep 100000"       # leave running
set BRAJ_TEST_DB_PASSWORD=<local postgres password>                   # never commit it
cd tools
set PYTHONPATH=.   &   set PYTHONIOENCODING=utf-8
python -P -m braj_atlas.db_import --rebuild            # creates DB braj_atlas_local, applies 3 SQL files, imports everything
python -P -m braj_atlas.db_integrity                   # 61 tests (drops/recreates braj_atlas_local and braj_atlas_incremental)
python -P -m braj_atlas.db_export                      # exports from the DB to data/braj-atlas/out/internal/exports/
python -P -m braj_atlas.db_handover_check              # runs every documented query, rewrites DB_QUERIES.md
```
SQL applied in order (recorded in `public._applied_migrations`): `supabase/proposed/test/00_supabase_stubs.sql` (local stand-ins for `auth`, `extensions`, `public.routes`; **never deploy**), `20261211000000_braj_atlas_knowledge_base.sql`, `20261212000000_braj_atlas_knowledge_extension.sql`.
**Recreation was verified on 2026-12-11**: a fresh database `braj_atlas_fresh` built with `db_import --rebuild` had table counts identical to `braj_atlas_local` (`out/internal/fresh_recreate_check.json`). A binary backup is `out/internal/db_backup/braj_atlas_local.dump` (`pg_restore -d <db> --no-owner` after creating the database and extensions).

## 2. Schema (schema `atlas`, 35 base tables)
| Group | Tables | Notes |
|---|---|---|
| Places | `places`, `place_categories`, `place_names`, `place_geometries`, `place_relationships`, `admin_areas`, `geographic_boundaries` | `places.canonical_code` unique: `BRJ-` located, `DOC-` documented without coordinates, `osm_pbf:node/N` settlement, `VAN-` forest point, `NOCOORD:` source lead |
| Provenance | `data_sources`, `import_jobs`, `source_records`, `place_source_records`, `field_evidence`, `verifications`, `place_geo_assessments`, `correction_log`, `change_history` | raw payloads kept; per-field verification; geographic assessment history; reversible corrections |
| Text | `claims`, `profiles`, `profile_texts`, `profile_claims`, `historical_claims`, `religious_references` | every profile sentence cites a claim |
| Scripture / traditions | `scripture_records`, `scripture_place_links`, `traditional_inventory`, `spiritual_traditions` | van/upvan/padav lists per tradition |
| Visitor / media | `temple_timings`, `festivals`, `visitor_facilities`, `place_media` | |
| Routes | `parikrama_routes`, `parikrama_stops` | one real OSM route (Govardhan) |
| Community / quality | `community_contributions`, `data_quality_issues` | empty |
Key relationships: `places.merged_into → places` (duplicates), `places.settlement_place_id → places` (village context for documented places), `claims.place_id → places`, `profiles.place_id → places` (one current per place), `profile_texts (profile, section, language)`, `profile_claims`, `place_media.place_id`, `place_source_records (place, source_record) → source_records → data_sources`.

## 3. Current inventory (database = exports; verified by test)
| Item | Count |
|---|---|
| `places` rows | **5,771** |
| located rows (`BRJ-`) | 1,901 = **1,877 canonical** (1,875 with coordinates + **2 with suppressed coordinates**) + 24 reviewed duplicates (`merged_into` set) |
| documented without coordinates (`DOC-`) | **1,381** |
| settlements (OSM place nodes) / forest points | 2,207 / 12 |
| source leads with missing/garbled coordinates (`NOCOORD:`) | 270 (not part of the 3,256) |
| claims / current profiles / profile texts | 4,062 / 1,727 (+38 superseded kept) / 7,968 rows |
| scripture records / place links | 336 / 1,420 |
| photographs | 119 (19 + 100, see section 8) |
| official timing records | 8 |
| source records / data sources / admin areas | 20,470 / 26 / 9,405 |

### The 3,256 combined inventory
3,256 = 1,875 canonical located places **with coordinates** + 1,381 documented places. It deliberately **excludes** the 2 canonical records whose coordinates are suppressed: BRJ-01804 *Rangeeli Mahal Barsana* (Wikidata point is 15 m from Prem Mandir, ~37 km from Barsana) and BRJ-01799 *Vrindavan Chandrodaya Mandir* (4-decimal Wikidata point coinciding with Prem Mandir). They remain in the database as real documented records (`place_kind='located'`, `centroid` null, `geo_precision='unknown'`, `geo_basis` says suppressed, corrections C0040/C0041, reversible) and are **not shown on the map**. Counting them gives **3,258 distinct canonical records**. They are not duplicates and are not deleted.

### The one name-matched documented point
DOC-0383 *Govind Kund, Chhatikara* has a stored point (27.5741556, 77.699375) because its normalised name equals the UPBTVP record BDP_Vdvn_231 (*Govind Kund*) within 8 km of Chhatikara. That point belongs to the UPBTVP record (permission-pending, internal), not to this place; identity is **unconfirmed** and nothing is field-verified. The database label is `geo_precision = 'name_matched_unconfirmed'` (the research file keeps the older ladder name `exact_feature_name_match`). Do not present it as exact or as a verified location; show it like an approximate/"unconfirmed" point or leave it unlocated until confirmed. Every other documented place has no point.

### Geographic precision values (`places.geo_precision`)
`source_published_point` (1,875 + 2,207 settlements), `name_matched_unconfirmed` (1), `approximate_near_anchor` (71, anchor point only in `place_geo_assessments`), `village_level` (773; settlement in `settlement_place_id`), `regional` (161), `unknown` (645 = 375 documented + 270 leads; plus the 2 suppressed and 5 forest points). A CHECK constraint forbids a centroid on a documented place unless `name_matched_unconfirmed`.

## 4. Data contracts for the app (rules the application must follow)
1. Use only `merged_into is null` places; resolve duplicates through `merged_into`.
2. Always show geographic precision with a location; never draw a pin for `village_level`, `regional`, `unknown`; for `approximate_near_anchor` use the anchor circle (about 1 km) from `place_geo_assessments`.
3. Machine-translated Hindi/Gujarati (`translation_origin='machine'`) is awaiting language review; show the existing "machine translation" notice. `en` profile text is source-derived with claim citations.
4. Scripture rows are "AI interpretation - awaiting Sanskrit expert review"; `explicit_in_text` names are not locations.
5. Photographs: show `attribution_text` and licence; honour `share_alike`; CC BY-SA files need the share-alike notice; photos stay internal until the owner signs off. Do not describe the 100 newer photos as visually verified.
6. Timings only from `temple_timings` with `source_url` and `retrieved_on`; absence means unknown.
7. Restricted data: `internal_only=true` places (UPBTVP, Braj Foundation, VMP facts) must not enter a public build; the production guard in `metro.config.js` must remain; RLS gives `anon` only published, redistributable places (none published today).
8. No audio, narration or GPS triggers (`audio_gps_trigger: disabled`).

## 5. Query catalogue
`DB_QUERIES.md` (generated by `db_handover_check.py`, each query executed): name search (English/Hindi/Gujarati/spelling variants), nearby, bounding box, place detail, names by language, profile text by language, claims and source references, photos with attribution, official timings, source records and licences, restricted-data filter, documented places by village, documented-without-location counts, duplicate groups, van/upvan/padav inventories, scripture links, route geometry, dashboard counts.

## 6. Dataset refresh process
1. Add source files (claims JSONL under `research/batch/claims_new/` with a unique `src`; profiles under `research/profiles/batchN/`; media CSVs; inventories).
2. `python -P -m braj_atlas.db_pipeline` runs corrections → matching → discovery → gazetteer apply → basic profiles → profile merge → geolocation → reconciliation → idempotent import → 61 tests → exports. `--skip-data` re-imports and tests only.
3. Keys are deterministic (uuid5), writes are `ON CONFLICT`; a second run adds 0 rows and new records import without schema change (tested). DOC numbers of gazetteer-origin places are kept stable by (source, printed name).
4. Review the changes in `RECONCILIATION.md` and `exports_manifest.json` before any release.
5. Production: apply the two SQL files with `supabase db push` only after owner approval and a staging dry run (not done).

## 7. Known database limits
Search relies on stored names: Hindi/Gujarati names exist mainly for places with profiles (1,012 with Hindi/Gujarati); English/romanised names cover the rest. Cross-script matching (English query → Hindi-only name) works only where both names are stored. `NOCOORD:` leads have no profiles. `place_geometries` (lines/polygons) hold none yet except the Govardhan route in `parikrama_routes`.

## 8. Photographs
* **19 earlier photos (`IMG-0001…0019`, `identity_check='visual_and_metadata'`)**: image content was described from the image in the earlier round (signboards, structures) in addition to Commons metadata (Banke Bihari, Prem Mandir, Barsana, Govardhan, Radha Kund, Kusum Sarovar, Nidhivan, Bhandirvan).
* **100 newer photos (`IMG2-0001…0100`, `identity_check='metadata_only'`)**: checked only against Commons title, description and categories; **no pixel review, not visually verified**. 14 of them are flagged "people possibly present" in metadata. A human must verify identity and people before public use.
All 119 carry author, licence, licence URL, source URL and attribution text; status "approved for internal use; public use needs owner sign-off".


## App bundle refresh (added 2026-12-11)

`cd tools && PYTHONPATH=. BRAJ_TEST_DB_PASSWORD=... python -P -m braj_atlas.db_pipeline [--skip-data]` now ends with `db_app_bundle` (writes the git-ignored `apps/mobile/src/features/atlas/atlas-internal.generated.json` and `out/internal/exports/app_bundle_manifest.json`) and `db_app_check` (21 contract tests). Run them alone with `python -P -m braj_atlas.db_app_bundle` and `python -P -m braj_atlas.db_app_check`. Never edit the JSON by hand.

### Exact refresh commands (closure)
```
wsl -u root -- bash -c "service postgresql start; sleep 100000"   # keep running
cd tools
set PYTHONPATH=.
set BRAJ_TEST_DB_PASSWORD=<local password>
python -P -m braj_atlas.db_pipeline            # full: data steps, import, 61 tests, exports, bundle, bundle tests, reconciliation
python -P -m braj_atlas.db_pipeline --skip-data # from the existing database state
python -P -m braj_atlas.db_app_bundle && python -P -m braj_atlas.db_app_check && python -P -m braj_atlas.db_app_reconcile   # bundle only
```
Two consecutive runs (and a full run) produced an identical bundle hash (excluding `generated_at`). `export_app_bundle` raises an error if run.


### Supabase upload (public tier) and archive (added at the owner's request)
Project `dptvnpbwbmyjwydqevyh` serves dev, staging and production. Only `tier = public_candidate` entries are uploaded; the rest is archived outside the repository.
```
cd tools                                   # PostgreSQL in WSL running, PYTHONPATH=., BRAJ_TEST_DB_PASSWORD set
python -P -m braj_atlas.db_pipeline --skip-data     # import, 61 tests, exports, full + public bundles, 26 bundle tests, reconciliation, restricted archive
cd ../apps/mobile
node scripts/atlas-upload.mjs                 # writes the SQL chunks only (data/braj-atlas/out/public_upload/)
node scripts/atlas-upload.mjs --migrate       # first time only: additive migration 20261215000000_braj_atlas_read_model
node scripts/atlas-upload.mjs --apply         # upsert public rows, remove rows that left the public tier, verify counts
```
Credentials come from the Supabase CLI login (`~/.supabase/access-token`); nothing is printed or stored in the app. The app reads only through the select-only RPCs `atlas_meta`, `atlas_list`, `atlas_detail`, `atlas_map`, `atlas_routes` with the publishable key. Restricted archive: `C:\Users\HP\Downloads\BrijApp\braj-atlas-restricted-archive\` (see its README.md and MANIFEST.json).
