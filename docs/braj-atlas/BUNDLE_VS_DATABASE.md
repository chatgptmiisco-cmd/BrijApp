# Existing app data bundle vs the latest database inventory

Bundle: `apps/mobile/src/features/atlas/atlas-internal.generated.json`, generated 2026-12-11T05:51Z by `export_app_bundle.py` (dev/staging builds only; production builds receive an empty module). Database: `braj_atlas_local`, 2026-12-11 (later, after gazetteer/Cunningham/Pushtimarg/photo additions). **The app has not been changed in this phase.**

| Item | Bundle | Database | Difference |
|---|---|---|---|
| Entries / places | 3,142 | 5,771 rows (3,256 + 2 suppressed + 24 duplicates + 2,207 settlements + 12 forest points + 270 leads - overlaps) | bundle is a subset |
| Located (`BRJ-`) | 1,899 entries | 1,901 rows (1,877 canonical + 24 duplicates) | bundle lacks the 2 suppressed places (correct) but **lists the 24 reviewed duplicates as separate places** (e.g. Keshi Ghat BRJ-01625 and BRJ-00264) |
| With coordinates | 2,021 | 1,875 canonical + 24 dups + 2,207 settlements + 7 forest + 1 name-matched | bundle only has settlements that carry profiles (114 of 2,207) and 7 of 12 forest points |
| Documented without coordinates | 1,122 `DOC-` | 1,381 | **259 missing**: 199 documented places added in this round (gazetteers, Cunningham, Pushtimarg, Wilson) and the 60 `unresolved` KB-only records |
| Settlements | 114 `osm_pbf` | 2,207 | 2,093 settlements not in the bundle |
| Forest points | 7 | 12 (5 have no point) | 5 not in bundle |
| Profiles | ~1,518 (merge before batch 4) | 1,727 current | +209 profiles (batch 4), including enrichments of 10 existing places |
| Claims / citations | only profile-linked text | 4,062 claims, 3,642 profile links | claims not exposed to the app |
| Photographs | 19 | 119 | +100 metadata-checked photos not in the app |
| Official timings | 3 temples (Janmasthan, Prem Mandir, Banke Bihari) | 8 records, 5 with timings; mapped to Rangji BRJ-00917, ISKCON BRJ-00582, Radha Vallabh BRJ-01790, Radha Raman BRJ-00371 as well | 4 temples' identities now resolved but not in bundle |
| Geographic precision | `gp/gt/ga/gs` from the earlier ladder (exact match names an exact point) | adds `name_matched_unconfirmed`, regional tiers resolved from 87 settlement contexts, `place_geo_assessments` | bundle labels DOC-0383 with the old "exact" name; settlement resolutions (87 contexts) and 12 documented places' tier changes missing |
| Identity links | no ISKCON link, no BRJ-01826 queue | BRJ-00580 linked to BRJ-00582 | bundle shows both ISKCON nodes |
| Scripture | not in the app | 336 records, 1,420 links | not exposed |
| Inventories (van/upvan/padav) | 7 forest entries | 232 inventory rows, 136 route/padav/halt rows | not exposed |

Action for the integration phase: regenerate the bundle from the database (not from the research files), exclude duplicates and suppressed records, add the documented places and precision labels as defined in `DB_HANDOVER.md`, and re-run the production-build check (`EXPO_PUBLIC_APP_ENV=production expo export` must contain no `BRJ`/`DOC` IDs).


## Update after app integration (2026-12-11)

The stale `export_app_bundle.py` bundle (schema 1) was **replaced** by `db_app_bundle.py` (schema 2), generated from the database and checked by `db_app_check.py` (21 tests, all pass). `export_app_bundle.py` is retired and refuses to run. Differences listed above are resolved as follows: 24 duplicates fold into canonical entries (names kept as aliases); 1,321 documented places and their profiles/claims are included; 19 visually checked photos only (100 metadata-only withheld); 5 official timing sets; precision labels `name_matched_unconfirmed` / `village_level` etc. kept; suppressed coordinates stay hidden. Counts: see `INTEGRATION_REPORT.md`.

### Final reconciliation (closure)
5,771 database rows = 3,358 bundle entries + 24 folded duplicates + 270 `NOCOORD:` leads + 60 unresolved + 2,059 undocumented settlements. 3,258 canonical+documented = 1,877 + 1,381; app: 1,877 + 1,321 + 148 settlements + 12 forest points. 2,536 destinations + 822 searchable-only; 2,023 mapped + 1,335 without pin. Verified by `db_app_reconcile` (11 tests); details in `FINAL_CLOSURE_REPORT.md`.


### Supabase vs complete bundle
Complete bundle (archive, 3,358 entries) = Supabase (1,305 public-candidate entries, 1,303 mapped) + archive (2,053 restricted entries). Claims in Supabase: 1,074 (411 with text withheld). All 1,321 documented-without-coordinates places are restricted tier today and therefore not in Supabase.
