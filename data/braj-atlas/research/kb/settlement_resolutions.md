# Settlement resolutions for `unknown`-precision documented places

Input: 368 documented places with `precision = unknown` in `documented_places_geo.jsonl`, covering **265 distinct `settlement_context` values** (not ~150). Output: `settlement_resolutions.csv` (one row per context). Settlement context only: no coordinates are invented and no village centre is promoted to a sacred location.

## Counts (contexts / documented places)

| resolution_type | confidence | contexts | docs |
|---|---|---|---|
| external_page | high | 5 | 23 |
| census (incl. OSM node target) | high | 16 | 38 |
| census | medium | 29 | 34 |
| census | low | 38 | 51 |
| ambiguous | - | 6 | 7 |
| pargana_regional | - | 6 | 11 |
| unresolved | - | 165 | 204 |

87 contexts (144 documented places) now carry a single `resolved_to` target (`osm_pbf:node/N` where the Census row has an OSM node, else `census:<name>|<district>`). Dholpur is identified (Wikipedia) but has no row in the project extract, so `resolved_to` is empty. 21 contexts / 61 places are high confidence.

## Method

1. Scope: gazetteer places use the gazetteer's own district (Gurgaon -> Gurgaon/Mewat/Palwal/Faridabad 2011 districts; Alwar, Bharatpur incl. Deeg, Karauli). Growse/VMP places use Mathura district 2011 (and the Sadabad subdistrict only for Sa'dabad-pargana places); a named pargana restricts to the matching 2011 subdistrict (Chhata incl. Kosi, Mat, Mahavan, Mathura, Sadabad).
2. Candidates from `village_inventory.csv` by normalised name (h/w/ph, double letters, -pur/-pura/-gaon suffix variants), then a vowel-less skeleton for spelling variants. Exactly one candidate in scope -> resolved; several -> `ambiguous`; none or only spurious -> `unresolved`.
3. Manual overrides (all quoted in `evidence`): towns confirmed by their Census municipality row; VMP distance/direction checked against OSM node coordinates where possible (Dahgaon 3.9 mi S of Hodal, Ajnokh 5 km SSE of Nandgaon, Chiksoli at Barsana hill, Ranwari S of Chhata); the nearly-mismatched same-name rows rejected (e.g. Dotana in Alwar vs Dautana on the Kosi-Chhata road).
4. External pages (rate-limited, generic UA): Wikipedia Sadabad, Sahpau, Dholpur; Wikipedia Nauhjheel (via search); news reports for Phalen (Prahlad Kund, Holika walk, ~50 km from Mathura).
5. Confidence: high = authoritative page or town row, or exact unique name plus location corroboration; medium = unique in a source-consistent subdistrict (or location statement agrees); low = spelling variant or district-level unique match with no location statement.

## Caveats

- Census rows have no coordinates; `osm_pbf` targets come from the inventory's `unique_name_match_unverified` borrowing, which is name-based. Where a row carries such a node it is used as `resolved_to` but is still a name match.
- Low-confidence rows (mostly Growse's lists of -pur villages) should not be used for placement without review.
- Pargana contexts (Sa'dabad, Kosi, Maha-ban pargana), Braj and route phrases are `pargana_regional`.

## What remains unresolved (165 contexts)

- Names with no Census/OSM counterpart in scope: Obe (no named settlement ~3 km E of Shergarh), Bhandiravana, Adi-badri, Bathan/Bathen/Baithana (Census has no Bathan row), Kasrata, Kokilavana, Akrur, Aurangabad (near Mathura; only the Palwal one exists), Machilpur, Bari and Sir Muttra (Dholpur State), Tamangarh, Utgirh, Mandawar, Charaonda, Nilkanth.
- Etymology-only or list-only VMP/Growse names (Paramananda-ban, Hasya-ban, Neochaka, Si, ...), grove/forest names that are not settlements, and relative contexts ("near Rama-ghata").
- Candidate rows that were spurious name collisions (e.g. Akrura-gaon/Kurar, Khecari-gaon/Kachaura) were rejected rather than guessed.
- Ambiguous: Akbarpur, Jamal-pur, Khanpura, Lalpur (Ayra-khera), Chainpur (Karauli), Umrao (Umraya vs Umrala).
- The Census/OSM extracts are incomplete (about 9.4k villages; Dholpur and western Karauli towns are missing), so further resolution needs a fuller gazetteer (LGD, Wikidata) or a manual map pass.
