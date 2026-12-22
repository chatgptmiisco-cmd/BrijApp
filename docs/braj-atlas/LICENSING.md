# Data licensing obligations (as understood on 2026-12-09 — not legal advice; confirm before publishing)

| Source | Licence | What it means here |
|---|---|---|
| OpenStreetMap (Overpass / PBF) | ODbL 1.0 | Attribute "© OpenStreetMap contributors". Any *Derived Database* we publish must be offered under ODbL (share-alike). Keep OSM-derived tables **separable** (`source_records.source_id`, `data_sources.share_alike = true`) so that non-OSM data (e.g. a Braj Foundation survey given to us under restrictive terms) is not forced into ODbL by being merged into one public database. A *Produced Work* (map image/rendering) needs only attribution. |
| Wikidata | CC0 1.0 | No restriction. Statements remain unverified community claims. |
| UPBTVP Braj Development Plan | Not stated (Government of UP publication) | **Do not republish** coordinates/names from this plan publicly until UPBTVP confirms reuse terms. Using it internally for review/matching is low-risk; the staging flag is `license='unspecified-government-publication'`. |
| LGD | Indian government open data (NDSAP) — to confirm | Acquired only by a human via the CAPTCHA form. Preserve LGD codes. |
| Braj Foundation website | Copyright reserved | Text/photos are not reusable. Only facts quoted for attribution and a data request. Their survey data needs written permission. |
| INTACH | Unknown | Written permission required for any redistribution. |
| Wikimedia Commons (future) | Per-file | Record licence + author per image; never relabel. |

**Combining datasets:** one canonical place may cite several source records; the public API/app must be able to filter by licence so a share-alike obligation never silently attaches to a record that does not carry it. Until reviewed, nothing is "published".
