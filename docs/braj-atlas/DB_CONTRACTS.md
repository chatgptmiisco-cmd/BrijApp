# Braj Atlas database contracts (for later app integration)

Status: **local staging only.** Migrations in `supabase/proposed/` are tested on PostgreSQL 16 + PostGIS 3.4 and have **not** been applied to Supabase. No app code reads this database yet.

## Files
| File | Purpose |
|---|---|
| `supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql` | Base `atlas.*` schema (26 tables, RLS, licence gate, merge/unmerge, `nearby_places`) |
| `supabase/proposed/20261212000000_braj_atlas_knowledge_extension.sql` | Additive extension: canonical codes, place kinds, geographic precision, claims, profiles, scripture, inventories, assessments, correction log, search keys |
| `supabase/proposed/test/00_supabase_stubs.sql` | Local stand-ins for `auth`, `extensions`, `public.routes` (never deployed) |
| `tools/braj_atlas/db_import.py` | Idempotent importer (`--rebuild`, `--hold-gazetteer`) |
| `tools/braj_atlas/db_integrity.py` | Integrity / idempotency / incremental / spatial / search / access / reconciliation tests |
| `tools/braj_atlas/db_pipeline.py` | One command: regenerate exports, import, test |

Password: environment variable `BRAJ_TEST_DB_PASSWORD` only. Database name default `braj_atlas_local`.

## Identity
* `atlas.places.id` = uuid5(namespace `6f1c2d3e-0000-4000-8000-000000000001`, `place|<canonical_code>`). Stable across rebuilds.
* `canonical_code`: `BRJ-xxxxx` (located candidates), `DOC-xxxx` (documented, no coordinates), `osm_pbf:node/N` (settlements), `VAN-<key>` (traditional forest points), `NOCOORD:<source>:<id>` (source leads whose coordinates are missing or malformed).
* Duplicates are rows with `merged_into` set; `canonical_group` names the group. Reverse with `atlas.unmerge_place(id)`. Corrections are mirrored in `atlas.correction_log` (`changes.jsonl` is the source of truth).
* `place_kind`: `located | documented_unlocated | settlement | forest_point`.

## Geographic honesty
`geo_precision`: `exact_feature_name_match`, `source_published_point`, `approximate_near_anchor`, `village_level`, `regional`, `unknown`.
* `centroid` is set only for located places (source-published point), settlements, forest representative points, and the single exact feature-name match. A documented place that is only known by its village has **no centroid**; its village is `settlement_place_id`, and its anchor point is in `atlas.place_geo_assessments` (append-only history). A CHECK constraint forbids a centroid on `documented_unlocated` places unless the match is exact.
* Village centres are never exact. Suppressed coordinates (known defects) have `centroid = null`.
* No place is field-verified: `atlas.verifications` has no `field_verified` rows (the constraint requires reviewer, date and evidence).

## Text, claims, languages
* `atlas.claims`: every source statement, `claim_id` (e.g. `growse_4:212`), class, page, entities, and `place_id` when matched. Source of every profile sentence.
* `atlas.profiles` + `profile_texts` (section `short|spiritual|historical|narration|narration_tts`, language `en|hi|gu`). `en` is source-derived; `hi`/`gu` are machine output and a CHECK forbids marking machine text `reviewed`. `profile_claims` links each profile to the claims it cites. `is_current` + `superseded_by` keep history.
* `atlas.place_names` has `language`, `kind`, `translation_origin`, and a generated `search_key` (consonant skeleton). Use `search_key = atlas.search_key(:q)` for exact-skeleton hits and `similarity(name, :q)` (pg_trgm) for fuzzy.
* `atlas.scripture_records` / `scripture_place_links`: scripture text interpretation (all `awaiting Sanskrit expert review`); `explicit_in_text` names are not location claims; `later_tradition_identification` rows are separate and carry the review state.
* `atlas.traditional_inventory`: van / upvan / padav / route_point / halt lists by `list_code`, so differences between traditions are kept as separate rows.

## Access
RLS is on for every `atlas` table. Public read exists only for **published** places whose sources allow redistribution (`atlas.place_is_publicly_redistributable`). Extension tables have no client policy (service role only). `places.internal_only` marks restricted or permission-pending content; nothing is published (`publication_status = 'draft'` for all).

## Queries for the app (examples, tested in `db_integrity.py`)
* Nearby: `select * from atlas.nearby_places(:lat,:lon,:radius_m[,:category])`.
* Search: `select p.canonical_code, n.name from atlas.place_names n join atlas.places p on p.id=n.place_id where n.search_key = atlas.search_key(:q) or similarity(n.name,:q) > 0.45`.
* Profile: `profiles` (is_current) → `profile_texts` (language) → `profile_claims` → `claims`.
* Documented-without-coordinates: `place_kind = 'documented_unlocated'` with `settlement_place_id` for the village context.

## Adding data
Drop new claim/profile/place files into the same research folders and run `db_pipeline`. All writes use deterministic keys with `ON CONFLICT`, so repeat runs add nothing and new rows import without schema changes (proved by the incremental test).
