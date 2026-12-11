# Braj Atlas — first execution report (2026-12-09)

Everything below was produced by the scripts in `tools/braj_atlas/` from real requests made today. Counts come from `data/braj-atlas/out/report.json`. Nothing was written to Supabase/production.

## Metrics are different things — do not add them up
| Metric | Count | Meaning |
|---|---|---|
| Raw imported records | **5,125** | UPBTVP 881 · OSM 3,045 · Wikidata 1,189 · Braj Foundation page 10 |
| Excluded as out of scope (kept in staging, counted) | 890 | mostly Wikidata gas stations / canals / bank branches |
| Settlement layer (geography, not heritage) | 2,244 | OSM 2,164 · Wikidata 80 |
| **Unique candidate places with coordinates** | **1,810** | after conservative duplicate linking (59 auto-links) |
| Leads without coordinates | 137 | 127 UPBTVP rows with malformed/missing coordinates + 10 Braj Foundation project names |
| Source-documented (government inventory only) | 724 | |
| Cross-source corroborated (≥2 independent sources agree on name + <100 m) | 41 | |
| Imported only (single open-data source) | 1,045 | |
| **Field verified** | **0** | no field verification has happened |
| **Published** | **0** | nothing is published; no production write |

## 1. Project & database assessment
* Expo SDK 58 monorepo (`mera-braj`), Supabase migrations 1–9: identity/consent, a versioned **route catalogue** (`routes`, `route_versions`, JSON geometry), Yatra sync, Mera Bhajan. **No PostGIS, no places/locations table.** A `cities` table exists.
* MapLibre is integrated (`core/maps`, OpenFreeMap style, user agent set). `core/maps/places.ts` expects reviewed places and currently returns none.
* Hardcoded data: `core/presence/braj-towns.ts` (44 towns + temple names) — its own header says it was written from general knowledge and is **unreviewed**; `core/content/seed.ts` has synthetic seed content. These should be replaced by atlas data once reviewed; they were not changed.
* Admin portal: none (AGENTS.md currently excludes it; the new brief asks for one *after* data acquisition — conflict recorded for the owner, not silently resolved).
* No local PostgreSQL/PostGIS, Docker, osmium or tesseract on this machine, so the schema could not be executed here.

## 2. Source availability (checked today)
| Source | Result |
|---|---|
| UPBTVP site, plan page, braj-online | **200**, acquired. 43 PDF links found; 11 return 404 (e.g. `Braj84KosParikrama.pdf`, `upbtvpbooklet.pdf`) |
| OSM Overpass (`overpass-api.de`) | **200** but rate-limited/flaky (429/502/504); 37 tiles + 12 area queries completed with retries. Two mirrors were 500/504 |
| Geofabrik central-zone PBF | reachable (→ `central-zone-261208.osm.pbf`), **not downloaded** |
| Wikidata SPARQL | **200**, 4 tiles |
| LGD download form | **blocked: CAPTCHA** (not bypassed). `curl` also fails TLS here; Python works |
| data.gov.in LGD catalogue | HTTP **403** to the pipeline UA; resources need an API key |
| Braj Foundation | **200**, public pages only; no datasets exposed |
| INTACH ICH archive | 200, landing page only (no data) |
| INTACH architecturalheritage.intach.org | **blocked**: TLS certificate chain unverifiable (verification not disabled) |
| Google Maps | excluded by policy |
Registry: `tools/braj_atlas/sources.json`.

## 3–4. Acquired datasets & raw counts
* **UPBTVP Braj Development Plan Vol. IV** (`Braj_Development_plan.pdf`, 7.6 MB): 881 inventory rows with listing IDs (`BDP_Vdvn_001a` …), DMS coordinates, typology. The 881 matches the 881 `BDP_` occurrences in the raw text. 754 have valid coordinates.
* **OSM**: 3,045 unique elements (3,092 before cross-tile de-dup) with type, id, version, timestamp, tags preserved.
* **Wikidata**: 1,189 entities with P625 coordinates, labels (en/hi/gu), P31 classes.
* **Braj Foundation**: 10 named restoration projects (Brahma Kund, Rinmochan Kund, Sankarshan Kund, Rudra Kund, Gauri Kund, Ram Taal Kund, Brahm Van, Koiley Ghat, Seva Kunj, Anjani Kund Chameli Van) — no coordinates published.
* Also preserved: inception report, Hindi plan, DAI master-plan PPT, project pages (text extracted; the DAI deck, booklet and research compilation are not yet mined).

## 5–7. Candidates by category and geography
Categories (1,810): temple 533 · health 219 · heritage_structure 210 · other_heritage 204 · lodging 168 · kund 114 · transport 67 · ghat 59 · pond_lake 52 · other_place_of_worship 35 · garden_park 27 · drinking_water 26 · ashram_math 16 · samadhi 15 · well_baoli 15 · parking 14 · toilet 10 · police 9 · forest_grove 7 · gaushala 4 · baithak 3 · river_canal 2 · shrine 1.
Many OSM "temples" are unnamed and many "other_heritage" are UPBTVP rows whose typology was just "other": categories are keyword/tag classifications (`category_method` recorded), not verified.

State / district are **derived** (OSM boundary areas; non-OSM records inherit from the nearest OSM element ≤ 1.5 km): UP 1,595 (Mathura 1,522, Aligarh 46, Agra 16, Hathras 11) · Rajasthan 157 (Deeg 143, Alwar 9, Bharatpur 5) · Haryana 37 (Palwal 28, Nuh 9) · unassigned 21. Source-stated settlements (UPBTVP): Vrindavan, Govardhan, Mathura, Barsana, Gokul, Nandgaon, Baldeo, Mahavan, Chhata, Dautana, Kosi Kalan, Adeeng, Chaumuha, Sonkh, Mant. **Coverage is uneven: the government inventory covers only UP towns; Rajasthan/Haryana Braj is represented only by OSM/Wikidata.** No claim of full Braj coverage is made. LGD villages are not yet loaded.

## 8–9. Coordinates
Valid: 4,987 of 5,125 raw records (UPBTVP 754, OSM 3,044, Wikidata 1,189). Missing: 138 raw (UPBTVP 127, Braj Foundation 10, OSM 1).
**Source defect:** 126 UPBTVP Vrindavan rows (`BDP_Vdvn_094–220`) have impossible minutes/seconds (e.g. `27°58'65.36"N 77°69'52.93"E`) and one Barsana row lost its latitude. They were **not** repaired by guessing; raw strings are in `out/upbtvp_bdp_issues.json` and the UPBTVP request asks for corrected values.

## 10. Duplicate candidates
59 auto-links (≥0.88 name-skeleton similarity, ≤100 m, compatible category, identical discriminators, never two records of one source). **215 pairs in the review queue** (`out/duplicate_review_queue.csv`), including same-name-different-number pairs and would-merge-same-source cases. A transitive-merge bug (two different UPBTVP temples fused via one Wikidata node) was found and fixed during this run.

## 11. Licensing
OSM ODbL (attribute; share-alike on derived databases — keep separable); Wikidata CC0; UPBTVP plan: reuse terms unstated → internal use only until confirmed; Braj Foundation/INTACH: permission needed. See `docs/braj-atlas/LICENSING.md`.

## 12. Inaccessible
LGD (CAPTCHA), data.gov.in (API key), INTACH architectural site (TLS), Braj Foundation/INTACH GIS (not public — requests drafted, **not sent**), UPBTVP 84-Kos and 36 Padav Sthal lists (only aggregate statements in the plan), per-item 12 vans / 24 upvans (not found), Geofabrik PBF (not downloaded). The brief's "750 water bodies / 137 groves / 2,000 acres" were **not found** on the Foundation pages (they say "over 650 surveyed", "over 1000 exist").

## 13. Sample records (source reference → candidate)
* **Bhuteshwar Mahadev Temple** 27.499869, 77.668411 — `upbtvp_bdp:BDP_Mthr_026` + `osm:node/12595651182` — cross-source corroborated (location only).
* **Priya Kund** 27.653392, 77.376658 — `BDP_Brsn_029` + `osm:node/6353777286` + `osm:way/430065069`.
* **Deeg Fort** 27.470689, 77.328954 — `osm:way/191279850` + Wikidata `Q97119442` (Rajasthan).
* **Shri Banke Bihari Mandir (Baldeo)** 27.408753, 77.822858 — `BDP_Bdo_005`, source-documented only.
* Lead without coordinates: Brahma Kund (Vrindavan) — Braj Foundation completed-projects page.

## 14. Preview files (`data/braj-atlas/out/`)
`candidates_preview.geojson` (1,810 points) · `candidates.csv` / `candidates.jsonl` · `duplicate_review_queue.csv` · `auto_links.csv` · `leads_without_coordinates.csv` · `report.json` · `upbtvp_bdp_issues.json`.

## 15. Code
`tools/braj_atlas/{common,scope,schema,ingest_upbtvp,ingest_osm,ingest_wikidata,ingest_braj_foundation,derive_admin,classify,names,build_candidates,run_all}.py`, tests `tools/braj_atlas/tests/test_core.py` (9 passing), registry `tools/braj_atlas/sources.json`, proposed schema `supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql` (**not applied, not syntax-tested** — no PostgreSQL here), docs in `docs/braj-atlas/`.

## 16. Next steps
1. Owner: send the three data requests; a person downloads LGD village CSVs (CAPTCHA) or supplies a data.gov.in key.
2. Confirm UPBTVP reuse terms and corrected Vrindavan coordinates.
3. Install PostGIS locally (Docker/WSL), apply the proposed schema to a local DB, load staging → `atlas.*`, run `EXPLAIN` on the spatial indexes.
4. Review the 215-pair queue; review name-less OSM temples; then promote only reviewed records.
5. Mine the DAI master-plan deck and Hindi plan for the 84-Kos alignment and Padav Sthals; pull a Geofabrik PBF + osmium for reproducible bulk data and real parikrama geometry (no straight-line routes).
6. Build the LGD importer, change tracking between runs, and the admin dashboard on real counts.
7. Replace the unreviewed hardcoded `braj-towns.ts` only after review; do not trigger Braj Shravan audio from any of this data until field-verified.

## Known limitations of this run
Name classification is heuristic; "temple" counts include unnamed OSM features; derived districts depend on OSM boundaries; Overpass was rate-limited so completeness of OSM tiles rests on the absence of `remark` warnings (none seen); OCR was not needed or run; the SQL schema is untested.
