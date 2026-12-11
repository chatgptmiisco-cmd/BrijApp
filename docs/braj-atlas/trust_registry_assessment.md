# Assessment of the Braj Dham Seva Trust "digital registry" claim (thebraj.org)
Retrieved 2026-12-10. robots.txt allows `/explore`; 35 pages fetched with the pipeline's rate-limited fetcher. We did not log in, did not use `/api`, did not submit any form.

## What the site claims
- /about: "comprehensive digital registry cataloging all **112+** sacred sthals, 12 Dvadasa Vans, 24 Upavans, Kunds, and Ghats with **verified GPS coordinates**, aarti schedules, and historical context."
- /84-kos headline: "297 km sacred map, **44 pilgrim stops** & digital twin".

## What the public pages actually contain
| Claim | Observed on the same site |
|---|---|
| 112+ sthals | "**30+ verified sthals**" (17+ temples, 6+ kunds, 3+ ghats, 4+ landmarks); 35 explorable pages, 32 with coordinates (9 towns, 14 van pages, 6 kunds, 3 ghats). |
| 12 Dvadasa Vans | **14 vans** listed under a "12 Dvadasa Vans" heading (adds Nidhivan and Seva Kunj, which are in no traditional 12-list we compared); "14 Vans & 3 Upavans" elsewhere. 24 Upavans: not listed anywhere we could reach. |
| 44 pilgrim stops | no stop list found; "8 Padavs" with 3 groupings named. |
| "137 holy kunds" (tagline) | "6 Kunds" in the category tiles. |
| Calendar widget | shows "Thursday, 10 Dec 2026 · Dashami · Chaitra Month" on a day that falls in Margashirsha: the page's panchang is not reliable. |
| Scripture citations | chapter/verse/page quotes (e.g. Varaha Purana "Chapter 152, Verse 15") could not be verified; the research paper we obtained cites the Varaha Purana's Mathura Mahatmya at **158.1** for the 20-yojana extent. Not used. |
| Registration | text says registered under the Indian Trusts Act 1882 with 12A/80G; **no registration number, trustee names or address appear** on the pages read. |

## Coordinates: independent comparison with OpenStreetMap (`out/phase3/trust_registry_coordinate_check.csv`)
15 of the 32 coordinate-bearing pages have an unambiguous same-name OSM record. Median difference 0.78 km. Kunds and ghats with exact names are close (Kusum Sarovar 0.20 km, Manasi Ganga 0.26, Radha Kund 0.36, Shyam Kund 0.11, Vishram Ghat 0.22, Keshi Ghat 0.32) but **Vimal Kund is 2.0 km and Brahmand Ghat 3.9 km** off. Coordinates have only 4 decimals (about 10 m) and are mostly rounded.
For the vans, the Trust's points differ from the modern village that **the research sources** name by **1.6 km (Madhuvan, Maholi) to 11 km (Kumudvan)**, 7.9 km for Talavan (Trust says Tarauli; the Gupta/Vitthalanatha itinerary says Tarsi) and 9.9 km for Bahulavan (Bati). A van is an area; a point is not evidence of its location. We therefore keep the Trust's coordinates only as a *comparison column*, never as the representative point.

## Verdict
The "112+ verified" registry is **not demonstrated** by the public site: counts disagree with each other and with the page contents, "verified" is undefined, and sources are not given. The site is usable as a *lead list* (names) and as one more independent coordinate opinion for well-known kunds/ghats. Nothing from it is imported as a fact; every association from it is labelled "third-party claim, unverified". A data-sharing request is in `DATA_REQUESTS.md`.
