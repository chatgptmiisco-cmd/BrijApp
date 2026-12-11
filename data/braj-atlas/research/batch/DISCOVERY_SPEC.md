# Discovery queue classification spec

Each pack entry is a place name, printed in Growse (1883) or the Gaudiya parikrama guide, that the automatic matcher could **not** link to a canonical place. Classify every entry using its claims and the hints, then decide how to resolve it. **Do not force a match to raise coverage.** A documented place with no coordinates stays in the knowledge base as such.

## Classification (exactly one)

`existing_place_alt_name` · `historical_settlement_name` · `temple` · `kund_sarovar` · `forest_grove` · `ghat` · `leela_sthal` · `ashram_bhajan_kutir` · `samadhi` · `sacred_hill` · `pilgrimage_stop` · `person_or_deity` · `outside_braj` · `duplicate_source_mention` · `unresolved`

| Rule | Detail |
|---|---|
| Spot vs. object | `leela_sthal`: a spot named only for a pastime, e.g. "Place where the cart was broken". If it is also a kund, temple or similar, use that physical class and say "leela sthal" in `notes`. |
| `existing_place_alt_name` | Only when a hint candidate (or a canonical place you can name from the pack) is clearly the same place: same object type, consistent location statement, and a name variant explained by spelling (e.g. Gahrwar-ban = Gahvar Van, Dhru-tila = Dhruv Tila). Give the `target_id`. |
| `historical_settlement_name` | An old or variant village or town name. Resolve to a hint OSM settlement or Census village **only** if the name correspondence is explained and the location statement (distance or direction from a named place, pargana or tahsil) is consistent with the hint's coordinates. Otherwise resolve `new_place_no_coordinates`. |
| `duplicate_source_mention` | Another entry in **your pack** is the same place (e.g. "Kokila-ban" and "Kokilavana"). Give its `queue_key` as `target_id` and still classify it under `notes`. |
| `outside_braj` | E.g. Dwaraka, Kurukshetra, Benares, Gaya, Jaipur, Udaipur, Kashmir, places in Bengal. Keep it, but it is not a Braj location. |
| `person_or_deity` | A person, deity, sect or event, not a place. |

## Resolution

| Field | Values |
|---|---|
| `type` | `existing_candidate` · `osm_settlement` · `census_village` · `new_place_no_coordinates` · `not_a_place` · `outside_braj` · `duplicate_of_queue` · `unresolved` |
| `target_id` | BRJ-/VAN-/osm_pbf: id, census village name + district, or queue_key |
| `confidence` | `high` · `medium` · `low` |
| `evidence` | One sentence: which claim or hint, and why |

## Output (JSONL, one object per entry, nothing skipped)

```json
{"queue_key":"Q0123","place_printed":"Gahrwar-ban","settlement_printed":"Barsana","classification":"forest_grove","resolution":{"type":"existing_candidate","target_id":"BRJ-00988","confidence":"high","evidence":"Growse p.315 grove at Barsana; hint BRJ-00988 'Gahvar Van' 0.4 km from Barsana; spelling variant"},"modern_name":"Gahvar Van","hindi_name":"गहवर वन","gujarati_name":"ગહવર વન","translit_review":true,"notes":""}
```

`modern_name`, `hindi_name` and `gujarati_name` are best-effort transliterations; leave them empty for `not_a_place`. Use the pack's own hints and claims. You may look up a hint candidate's other names in `C:\Users\HP\Downloads\BrijApp\mera-braj\data\braj-atlas\out\internal\braj_master_locations_corrected.csv` (columns `candidate_id`, `name`, `name_hi`, `name_en`, `category`, `lat`, `lon`). **No web search**: this is classification from the evidence we already hold.

When done, check that the line count equals the pack size and every line parses. Then reply with counts per `classification` and per `resolution.type`, plus 5 example `new_place_no_coordinates` entries.
