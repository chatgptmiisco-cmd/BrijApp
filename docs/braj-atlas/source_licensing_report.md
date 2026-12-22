# Source licensing report — Braj Digital Atlas (Phase 2)
As understood on 2026-12-09. This is an engineering assessment, **not legal advice**; confirm with counsel before publishing anything.

## 1. Tiers
| Tier | Meaning | Sources (records in this run) |
|---|---|---|
| T1 Internally collected | Collected by us in the field/app | none yet (0 records) |
| T2 Permitted for public redistribution | licence allows it, with stated conditions | Wikidata (CC0-1.0; 1,189 records); OpenStreetMap (ODbL 1.0 + attribution + share-alike; 5,804 PBF + 3,045 Overpass records) |
| T3 Restricted | copyright reserved / no reuse grant | Braj Foundation website (10 facts-only records); ISKCON/secondary-tradition text used only for citing a claim |
| T4 Permission pending | government/institutional, reuse terms unstated | UPBTVP Braj Development Plan (881 records); Mathura NIC pages; Census 2011 (9,391 records) |

Only T2 data appears in `out/public/`. Everything else is in `out/internal/` and is excluded by the licence gate in the proposed schema (`atlas.place_is_publicly_redistributable`; tested with anon role: a published place whose only source is UPBTVP is invisible).

## 2. Public-ready set
`out/public/braj_master_locations.{csv,geojson}`: 1,172 candidates with OSM/Wikidata-derived facts only. Candidates are included only when an OSM/Wikidata source exists; name and coordinates come from that public source (the `public_view`), never from UPBTVP/Braj Foundation fields. Because this is a quasi-public derivative, the owner should still treat the file as unpublished until reviewed.

## 3. ODbL review for derived databases
- Our master table combining OSM with other data is likely a **Derived Database** (ODbL §1.0, §4.4): extracting/re-utilising a substantial part of OSM, or merging it into one database, triggers share-alike for *that database* when publicly Used.
- **Separating tables inside one schema does not remove the obligation** if the combined database is distributed as a whole; the ODbL "Collective Database" exemption applies only when datasets are independent and not merged into one database. Entity resolution that links OSM and non-OSM records into one canonical place is a merge, not a collective.
- Consequences adopted: (a) publish OSM-derived places as their own ODbL dataset with attribution "© OpenStreetMap contributors"; (b) never mix T3/T4 attributes into that dataset; (c) keep T3/T4 in a separate store, referenced only by internal ids; (d) the app's *rendered maps* are Produced Works (attribution only); (e) a counsel review is a **blocker** before any public API release.
- Wikidata (CC0) imposes no condition but statements remain unverified.

## 4. Restricted sources
- UPBTVP: keep internal until UPBTVP confirms terms (request A). 74 kunds appear only in this source (no OSM/Wikidata equivalent), so they are absent from the public set.
- Braj Foundation: copyright reserved; only quoted claims with URL/date are used (see `source_claims.json`).
- Census 2011: reuse terms not established; Census location codes preserved as reference-year 2011, never presented as LGD.
- LGD: not acquired (human CAPTCHA step).

## 5. Rules enforced in the pipeline
Each source record keeps `license` and tier; exports are partitioned by tier; no restricted record is published; no credentials are stored in the repository.
