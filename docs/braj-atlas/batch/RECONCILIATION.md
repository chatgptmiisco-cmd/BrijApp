# Reconciliation (generated from files on disk)

## 1. Unique places

| Item | Count |
|---|---|
| Canonical located places (master minus reviewed duplicates and suppressed coordinates) | 1875 |
| Documented places without coordinates (DOC-) | 1381 |
| **Combined inventory** | **3256** |
| - DOC records whose normalised name equals a canonical place name (possible overlap; kept separate, queued for review) | 24 |
| - DOC records with classification 'unresolved' (kept in the knowledge base, not shown in the app) | 60 |
| Additional settlement points (OSM villages/towns) and traditional-forest points that carry a profile but are not in the 1,876 | 138 |

These counts come from the files and match the database (`db_integrity.py` reconciles both).

## 2. Profiles: how the current count arises

- Written by round: batch 1 **217**, batch 2 **1260**, batch 3 (gazetteer places) **79**, batch 4 (gazetteer, Cunningham, Pushtimarg places and enrichments) **209**; total written 1765.
- **38** batch-1 profiles were rewritten by batch 2 (enrichment) and kept only as history, so 1765 - 38 = **1727** current profiles.
- The 10 pilot profiles are held separately (10 pilot place records) and are not inside the 1727.
- Current profile targets: DOC 1381, canonical BRJ 208, settlements 131, vans 7.
- 'Earlier 210' was an interim count before the second round and the pilot; it is superseded by these definitions.
- **1709** are `confirmed_match` and **18** are held back (excluded from every coverage count).

### What 'confirmed_match' means

It is an **identity-link** status, not a geographical one: the claims cited by the profile still attach to that target after the stricter matcher and the writer raised no doubt. For a documented place it says nothing about coordinates. Geographic precision is a separate field (section 3).

## 3. Six separate metrics

| Metric | What it measures | Count |
|---|---|---|
| 1. Documented place identity | unique places with a named, sourced record | 3256 |
| 2. Village or regional association | documented places tied to a resolved village/town/district (no own point) | 934 (village-level 773, district 161) |
| 3. Approximate location | source text places it near a named feature that has coordinates (about 1 km, unreviewed) | 71 |
| 4. Exact coordinates | canonical places with a coordinate published by a source or a corroborated correction (as_published_by_source: 1870, corrected_from_source_defect: 5) | 1875 + 1 documented place matched to a feature by name |
| 5. Evidence-backed profile | places with a profile written from cited claims, location-confirmed | 1709 (+10 pilot) |
| 6. Field-verified location | verified on the ground | **0** |
| Documented places with no geographical identification | settlement context missing or ambiguous | 375 |
