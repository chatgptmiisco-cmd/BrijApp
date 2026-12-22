# Database integrity report (local PostgreSQL 16 + PostGIS; not Supabase)

Database `braj_atlas_local`; 61 passed, 0 failed.

| Result | Test | Detail |
|---|---|---|
| PASS | migrations apply on empty PostgreSQL 16 + PostGIS | ['supabase/proposed/test/00_supabase_stubs.sql', 'supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql', 'supa |
| PASS | IDEMPOTENT: second import adds 0 rows in every table | all tables identical |
| PASS | second import applies no migration |  |
| PASS | INCREMENTAL: importing newly acquired gazetteer records needs no schema change | schema/index/constraint hash identical before and after |
| PASS | INCREMENTAL: only additions (no row removed or rewritten count) | {'places': 278, 'place_names': 556, 'claims': 631, 'profiles': 278, 'profile_texts': 1032, 'profile_claims': 291, 'place |
| PASS | INCREMENTAL end state equals the full import | identical |
| PASS | atlas schema has all base + extension tables | 35 |
| PASS | canonical_code unique and present for all places |  |
| PASS | every duplicate points at a canonical (non-merged) place; no chains or cycles | 24 |
| PASS | no place has two current profiles |  |
| PASS | every claim cited by a current profile exists in atlas.claims (0 missing citations) |  |
| PASS | every claim cited by a current profile is linked in profile_claims |  |
| PASS | documented places carry no centroid unless an exact feature-name match exists | 1 |
| PASS | suppressed (defective) coordinates are not exposed as points | BRJ-01804, BRJ-01799 |
| PASS | no village centre presented as exact: village_level places are never 'exact' |  |
| PASS | every place_media row has licence + attribution; none AI-generated | 119 |
| PASS | photo identity levels: 19 earlier photos visual_and_metadata, 100 new photos metadata_only (none labelled visually verified) | 119 |
| PASS | the one name-matched documented point is labelled unconfirmed, not exact | DOC-0383 |
| PASS | machine-translated text is never marked reviewed | 5312 |
| PASS | official timings exist only for places with an official source and retrieval date | 8 |
| PASS | scripture records all carry the expert-review-pending status | 336 |
| PASS | no field_verified verification exists (none has been field-verified) |  |
| PASS | four temple identities resolve to exactly one canonical record | ['Sri Rangji Mandir -> BRJ-00917', 'ISKCON Sri Sri Krishna Balaram Mandir -> BRJ-00582', 'Shri Radha Vallabh Mandir -> B |
| PASS | ISKCON nodes BRJ-00580 and BRJ-00582 are one canonical group (reversible link) |  |
| PASS | official timings attached to Rangji / Radha Vallabh / ISKCON / Banke Bihari via reviewed identity | 8 |
| PASS | spatial query uses the geography GiST index | Bitmap Heap Scan on places  (cost=4.69..864.11 rows=1 width=418)   Filter: st_dwithin((centroid)::geography, ' |
| PASS | nearby_places around Banke Bihari (Vrindavan) returns real places | 28 within 500 m; nearest 0 m |
| PASS | route stored as MultiLineString from real OSM geometry; ~21 km | 20.56 km |
| PASS | spatial: places within the Mathura-district bbox polygon query works | 3556 |
| PASS | English search: 'Banke Bihari' | [('BRJ-00501', 'shri banke bihari g temple'), ('BRJ-00931', 'Shri Banke Bihari Mandir'), ('BRJ-01629', 'Shri Banke Bihar |
| PASS | spelling-variant search via consonant skeleton ('Bankey Behari' finds Banke Bihari) | [('BRJ-00501', 'shri banke bihari g temple'), ('BRJ-00931', 'Shri Banke Bihari Mandir'), ('BRJ-01629', 'Shri Banke Bihar |
| PASS | Hindi (Devanagari) search returns records | [('BRJ-01629', 'बांके बिहारी जी मन्दिर')] |
| PASS | Gujarati names stored; Gujarati search returns the record | ('જમાલપુર ટીલો',) |
| PASS | search_key skeleton equates 'Kusum Sarovar' and 'kusum sarovara' |  |
| PASS | anon sees a published OSM-only place and not a published UPBTVP-only (permission pending) place | 1 visible |
| PASS | anon cannot read internal table atlas.claims | ERROR:  permission denied for table claims |
| PASS | anon cannot read internal table atlas.profiles | ERROR:  permission denied for table profiles |
| PASS | anon cannot read internal table atlas.profile_texts | ERROR:  permission denied for table profile_texts |
| PASS | anon cannot read internal table atlas.scripture_records | ERROR:  permission denied for table scripture_records |
| PASS | anon cannot read internal table atlas.traditional_inventory | ERROR:  permission denied for table traditional_inventory |
| PASS | anon cannot read internal table atlas.correction_log | ERROR:  permission denied for table correction_log |
| PASS | anon cannot read internal table atlas.place_geo_assessments | ERROR:  permission denied for table place_geo_assessments |
| PASS | reject a centroid on a documented-unlocated place with village-level precision | ERROR:  new row for relation "places" violates check constraint "places_precision_vs_centr |
| PASS | reject unknown geographic precision value | ERROR:  new row for relation "places" violates check constraint "places_geo_precision_chec |
| PASS | reject machine text marked reviewed | ERROR:  new row for relation "profile_texts" violates check constraint "profile_texts_chec |
| PASS | reject duplicate canonical_code | ERROR:  duplicate key value violates unique constraint "places_canonical_code_uq" |
| PASS | reject field_verified without reviewer/date/evidence | ERROR:  new row for relation "verifications" violates check constraint "verifications_chec |
| PASS | reject AI-generated media | ERROR:  new row for relation "place_media" violates check constraint "place_media_is_ai_ge |
| PASS | reject an unknown claim class | ERROR:  new row for relation "claims" violates check constraint "claims_claim_class_check" |
| PASS | reversible merge/unmerge on real records (rolled back) |  |
| PASS | RECONCILE master export = DB located places (canonical + merged duplicates) | 1901 CSV rows |
| PASS | RECONCILE canonical (non-duplicate) master rows = DB canonical located | 1877 |
| PASS | RECONCILE per-category counts (temple/kund/ghat/leela) CSV = DB | {'temple': (521, 521), 'kund': (113, 113), 'ghat': (58, 58), 'leela_sthal': (0, None)} |
| PASS | RECONCILE documented places JSONL = DB DOC places | 1381 |
| PASS | RECONCILE geographic precision tiers geolocation file = DB | {'village_level': 773, 'unknown': 375, 'regional': 161, 'approximate_near_anchor': 71, 'name_matched_unconfirmed': 1} |
| PASS | RECONCILE claims JSONL = DB claims |  |
| PASS | RECONCILE current profiles file = DB current profiles |  |
| PASS | RECONCILE scripture index = DB |  |
| PASS | RECONCILE media assets file = DB |  |
| PASS | RECONCILE corrections log = DB |  |
| PASS | RECONCILE source-record staging (unique source:id keys) = DB (route relation is itself a staged OSM record) | 20470 unique keys |
