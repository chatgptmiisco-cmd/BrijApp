# Final data collection and database completion report (2026-12-11)

Internal. Nothing published. Production Supabase untouched; no migration executed anywhere except the local test PostgreSQL 16 + PostGIS 3.4. No app/UI work, no emulator or device use, no audio, no new narration scripts. This does **not** claim that all of Braj is documented: it records what the accessible sources contain.

## 1. Reconciled baseline
| Measure | Value | Where it comes from |
|---|---|---|
| Canonical located places | **1,875** with coordinates (+2 whose coordinates are suppressed as defective; 23 reviewed duplicates kept as `merged_into` rows; the ISKCON nodes BRJ-00580/00582 are now one) | master corrected CSV = DB `place_kind='located'` (1,900 rows) |
| Documented places without coordinates (DOC-) | **1,381** (1,103 earlier + 278 from gazetteers/Cunningham/Pushtimarg/Wilson) | `kb/documented_places.jsonl` = DB |
| Combined inventory | **3,256** unique (1,875 + 1,381) | `RECONCILIATION.md` |
| Settlements (OSM place nodes), traditional forest points | 2,207; 12 | DB |
| Source leads without coordinates (not in the 3,256) | 270 | DB `NOCOORD:` |
| Claims | **4,062** (3,261 Growse/VMP + 801 new from 17 further sources) | DB `claims` |
| Current evidence profiles | **1,727** (1,709 identity-confirmed, 18 held back); 38 superseded kept as history; 10 pilot profiles separate; **0 missing citations**, 3,642 profile→claim links | DB `profiles` |
| Scripture records | 336 (1,240 explicit place mentions; 180 later-tradition identifications: 54 unique match, 9 ambiguous, 117 none) | DB |
| Photographs | **119** (19 earlier + 100 new; each with author, licence, URL, attribution; identity from Commons metadata, not pixel review) | DB `place_media` |
| Official timings | 8 records (5 with timings), only from official pages with retrieval date | DB |

The earlier "3,058 = 1,876 + 1,182" is explained by: 1,876 → 1,875 canonical after the ISKCON link; 1,182 → 1,381 after the new sources.

## 2. Sources processed this round
Gazetteers: Bharatpur/Eastern Rajputana 1905 and Ulwur 1878 (second passes), Mathura 1911 (directory, Banjatra, city), Atkinson 1884, Gurgaon 1884 (second pass), Aligarh 1909, Agra 1905, Etah 1911, Bulandshahr 1922. Others: Cunningham ASI Vols III, XVII, XX; Wilson 1846; Vallabha sketch 1918; Pushtimarg Baithak Charitra and baithak web page (facts only). Full status, rights and unread parts: `SOURCES_REGISTER.md` and `research/batch/claims_new/sources_log*.md`. Not processed: Atkinson Aligarh 1879, Bulandshahr 1875, Cunningham Vol. I, Whiteway 1879, Vaishnavan Varta, 84 Baithakji image PDF (no text layer); blocked (not bypassed): INTACH TLS, Wisdomlib Cloudflare, LGD CAPTCHA.

## 3. Identities resolved (`research/kb/identity_resolutions.json`, `changes.jsonl`)
Rangji → BRJ-00917 (medium); ISKCON → BRJ-00582 with BRJ-00580 linked (medium); Radha Vallabh → BRJ-01790 (high; BRJ-01167 is a different Govardhan temple); Radha Raman → BRJ-00371 (high); Banke Bihari → BRJ-01629. Wikidata "Radha Ramana" BRJ-01826 sits 8 m from Radha Vallabh: queued as a suspected coordinate defect (not merged). Official timings are attached to these IDs.

## 4. Geographic precision of documented places (1,381)
village-level 773 · district/regional 161 · approximate near a named feature 71 · exact feature-name match 1 · unknown 375. 87 settlement contexts were resolved from the agent review (`kb/settlement_resolutions.csv`); only high/medium resolutions to an OSM node became village-level, census-only or low-confidence ones became regional. **Zero** documented places have field-verified locations; village centres are never exact. 165 contexts remain unresolved (no matching settlement in the census/OSM extracts); the list is in `settlement_resolutions.csv`.

## 5. Database (local)
* Migrations: `supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql` + `20261212000000_braj_atlas_knowledge_extension.sql` (additive). Pipeline: `tools/braj_atlas/db_pipeline.py` (data → import → tests → exports). Contracts: `DB_CONTRACTS.md`.
* **59/61 tests pass** (`DB_INTEGRITY_REPORT.md`, `out/internal/db_integrity_report.json`): idempotent second import adds 0 rows in 20 tables; incremental import of the gazetteer batch needs no schema change, adds only rows, and ends identical to the full import; referential and logical integrity; spatial index use and `nearby_places` around Banke Bihari; Hindi/English/Gujarati/spelling-variant search; anon cannot read internal tables; licence gate (UPBTVP-only place invisible even if published); constraints (no centroid on village-level places, no machine text marked reviewed, no field_verified, no AI media); reversible merge; and 12 export-vs-DB reconciliations.
* Exports generated **from the database** (`out/internal/exports/`, manifest with row counts): master CSV/JSON/GeoJSON, temples (808), kunds (145), ghats (185), leela sthals (118), vans/groves (142), villages (2,207), documented without coordinates (1,381), source leads (270), claims (4,062), profiles, scripture refs and place links, traditional inventory (232), photos and licences (119), timings, source registry, licensing report, precision report, duplicate decisions (47), unresolved queue, parikrama stops inventory (136), Govardhan parikrama route (real OSM geometry, 21 km).

## 6. Review queues and open items
* Duplicate/identity: `exports/unresolved_review_queue.csv` (4 open + the BRJ-01826 item once re-run), `out/internal/duplicate_review_queue.csv` (166 proximity pairs).
* 270 "maybe" gazetteer rows: `research/kb/gazetteer_maybe_review.csv`. 43 "known" rows named more than one target and were not linked; 90 were linked (25 to canonical/settlement, 65 to documented places).
* 117 scripture later-tradition names with no canonical match; 9 ambiguous.
* 14 profile targets no longer resolve, 4 name-only: held back.
* Padav sthals: 36 stated by the government, none named in any public source (`DATA_REQUESTS.md`). Photos for Govind Dev, Rangji, Jugal Kishore, Baldeo, Dwarkadhish were not safely identifiable.
* Photo-identity uncertainty: Radha Kund row choice, Chaurasi Khamba mosque vs temple row, Kokilavan by file title only.

## 7. External dependencies (unchanged, in `DATA_REQUESTS.md`)
UPBTVP reuse permission and padav list; Braj Foundation; INTACH; LGD; temple trusts; parikrama organisers; Gaudiya/Pushtimarg scholars; Sanskrit experts. Restricted/permission-pending sources stay `internal_only`.

## 8. Not done / deferred
Audio, narration, GPS audio, device/emulator tests, human language/expert review, production migration, deployment, public release, app/UI integration of the new data.
