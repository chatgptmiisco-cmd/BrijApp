# Handover report: data collection and database phase closed (2026-12-11)

Internal. Nothing published or deployed; production Supabase not touched; no app/UI change, emulator, device, audio or narration work in this step.

## Checklist against the closing requirements
| # | Requirement | Result |
|---|---|---|
| 1 | Preserve database, sources, migrations, pipeline, exports, evidence | Nothing deleted. Raw sources (`data/braj-atlas/raw`, 1.4 GB) and staging stay in place; database kept as `braj_atlas_local` plus a binary backup `out/internal/db_backup/braj_atlas_local.dump`; SHA-256 manifest `HANDOVER_MANIFEST.json` (79 artefacts) |
| 2 | Fresh recreation | **Verified.** `db_import --rebuild` into a new database applied the three SQL files and produced table counts identical to `braj_atlas_local` (`out/internal/fresh_recreate_check.json`); commands in `DB_HANDOVER.md` section 1 |
| 3 | Exact inventory and counts | `DB_HANDOVER.md` section 3 and `exports/exports_manifest.json`; 61/61 database tests pass (`DB_INTEGRITY_REPORT.md`) |
| 4 | Two suppressed-coordinate records | BRJ-01804 and BRJ-01799: canonical records kept with no point. **Not** in the 3,256; with them the distinct canonical records are 3,258 (`DB_HANDOVER.md` section 3) |
| 5 | The one exact name match | DOC-0383: a point borrowed from a same-name UPBTVP record; **identity unconfirmed**. Database label changed from "exact" to `name_matched_unconfirmed`; no documented place is field-verified |
| 6 | 19 vs 100 photos | 19 earlier photos: `visual_and_metadata`. 100 new photos: `metadata_only` (Commons title/description/categories only; **not visually verified**). Stored as `place_media.identity_check`, shown in exports and queries, asserted by a test |
| 7 | Dedicated data backlog | `DATA_BACKLOG.md` |
| 8 | PENDING_WORK.md | Section 10 added |
| 9 | Database handover document | `DB_HANDOVER.md` (setup, schema, relationships, contracts, refresh process, limits) + `DB_QUERIES.md` (20 executed queries: search, geography, multilingual, detail, photos and attribution, sources, restricted filter, locations without coordinates) + `DB_CONTRACTS.md` |
| 10 | Bundle vs database | `BUNDLE_VS_DATABASE.md` |

## Final numbers
5,771 place rows = 1,877 canonical located (1,875 with coordinates + 2 suppressed) + 24 reviewed duplicates + 1,381 documented without coordinates + 2,207 settlements + 12 forest points + 270 source leads. Combined inventory 3,256 (+2 suppressed = 3,258). 4,062 claims; 1,727 current profiles (0 missing citations); 336 scripture records; 119 photographs; 8 official timing records; 20,470 source records; 26 data sources. Geographic precision of the 1,381 documented places: 773 village-level, 161 district, 71 near an anchor, 1 name-matched (unconfirmed), 375 unknown. Field-verified: 0.

## Principal differences the next phase must respect
The app bundle lists the 24 duplicates separately, lacks 259 documented places, 100 photos, 209 profiles and the resolved identities, and still names DOC-0383 "exact". Regenerate it from the database; do not extend the old export.

## Not done in this step (as instructed)
App integration, UI, audio, narration, device/emulator tests, production migration, deployment, further extensive research (continues as backlog).

## Readiness
**Ready for the app-integration phase** with these conditions: use the database contracts (precision labels, machine-translation notices, attribution, restricted-data filtering, no public publication of internal sources); treat the 100 new photos and all Hindi/Gujarati and scripture text as unreviewed; keep the production guard; production Supabase remains unapplied until the owner approves a staged migration.
