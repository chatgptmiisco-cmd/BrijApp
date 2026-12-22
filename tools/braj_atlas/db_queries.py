"""Tested query catalogue for the application-integration phase. Each query is executed by db_handover_check.py against the local database
(with the sample parameters) and must return rows; the same text is written to docs/braj-atlas/DB_QUERIES.md. Named parameters use %(name)s."""
Q = [
("Search by name (English / Hindi / Gujarati / spelling variants)",
 "Exact substring, consonant-skeleton and trigram match over all names. `atlas.search_key()` removes vowels, matras, spaces and diacritics so 'Bankey Behari' finds 'Banke Bihari'. Hindi/Gujarati text works the same way (names are stored per language).",
 """select distinct p.canonical_code, p.name_primary, p.category_code, p.place_kind, p.geo_precision
from atlas.place_names n join atlas.places p on p.id = n.place_id
where p.merged_into is null and (n.name ilike '%%' || %(q)s || '%%' or n.search_key like '%%' || atlas.search_key(%(q)s) || '%%' or similarity(n.name, %(q)s) > 0.45)
order by p.canonical_code limit 20""", {"q": "Bankey Behari"}),
("Search in Hindi", "Same query with Devanagari input.", None, {"q": "बिहारी"}, 0),
("Nearby places (map or 'around me')",
 "Uses the geography GiST index. Places without a centroid never appear (documented-without-coordinates places are reached through their settlement, see below).",
 """select p.canonical_code, p.name_primary, p.category_code, p.geo_precision, round(n.distance_m::numeric) as distance_m
from atlas.nearby_places(%(lat)s, %(lon)s, %(radius)s) n join atlas.places p on p.id = n.id where p.merged_into is null order by n.distance_m limit 20""",
 {"lat": 27.5817, "lon": 77.6982, "radius": 600}),
("Places inside a map viewport (bounding box)", "For map layers; filters on the spatial index.",
 """select canonical_code, name_primary, category_code, st_y(centroid) lat, st_x(centroid) lon from atlas.places
where centroid && st_makeenvelope(%(w)s,%(s)s,%(e)s,%(n)s,4326) and merged_into is null and category_code = any(%(cats)s) limit 50""",
 {"w": 77.65, "s": 27.55, "e": 77.75, "n": 27.62, "cats": ["temple", "kund", "ghat"]}),
("Place detail: identity, precision, settlement", "One row per canonical place. `geo_precision` and `geo_basis` must be shown wherever a location is shown.",
 """select p.canonical_code, p.name_primary, p.category_code, p.place_kind, p.state, p.district, p.settlement, p.geo_precision, p.geo_basis,
       st_y(p.centroid) lat, st_x(p.centroid) lon, s.canonical_code settlement_code, s.name_primary settlement_name, p.internal_only, p.publication_status
from atlas.places p left join atlas.places s on s.id = p.settlement_place_id where p.canonical_code = %(code)s""", {"code": "BRJ-01629"}),
("Place names in every language", "`translation_origin`: source / official / human / machine (machine = awaiting review).",
 """select n.language, n.kind, n.name, n.translation_origin from atlas.place_names n join atlas.places p on p.id = n.place_id
where p.canonical_code = %(code)s order by n.language, n.kind""", {"code": "BRJ-01629"}),
("Profile text (multilingual)", "Current profile only. Sections: short, spiritual, historical (narration is not produced). Hindi/Gujarati rows are machine output (`review_status` = awaiting_language_review).",
 """select f.level_written, f.location_status, t.section, t.language, t.translation_origin, t.review_status, t.body
from atlas.profiles f join atlas.places p on p.id = f.place_id join atlas.profile_texts t on t.profile_id = f.id
where p.canonical_code = %(code)s and f.is_current and t.section in ('short','spiritual','historical') order by t.section, t.language""", {"code": "BRJ-00600"}),
("Claims and source references for a place", "Every sentence in a profile cites a claim id; this returns the claims with source, page and class.",
 """select c.claim_id, c.source_code, c.page_ref, c.claim_class, c.text, c.conflict_note, d.licence
from atlas.claims c join atlas.places p on p.id = c.place_id left join atlas.data_sources d on d.id = c.source_id
where p.canonical_code = %(code)s order by c.claim_id""", {"code": "BRJ-00600"}),
("Claims cited by one profile", "Joins profile -> profile_claims -> claims.",
 """select c.claim_id, c.source_code, c.text from atlas.profiles f join atlas.places p on p.id = f.place_id
join atlas.profile_claims pc on pc.profile_id = f.id join atlas.claims c on c.id = pc.claim_id where p.canonical_code = %(code)s and f.is_current order by 1""", {"code": "BRJ-00600"}),
("Photographs with attribution", "Show `attribution_text` with every photo. `identity_check`: visual_and_metadata (19 earlier photos) vs metadata_only (100 newer photos; do not call them visually verified). `internal` until the owner signs off for public use.",
 """select m.asset_code, m.file_title, m.creator, m.licence, m.licence_url, m.share_alike, m.attribution_text, m.identity_check, m.moderation_status, m.source_url
from atlas.place_media m join atlas.places p on p.id = m.place_id where p.canonical_code = %(code)s order by m.asset_code""", {"code": "BRJ-00587"}),
("Official visitor timings", "Only records read from an official page, with page URL and retrieval date. Absence of a row means unknown.",
 """select p.canonical_code, t.record_code, t.darshan, t.source_url, t.retrieved_on, t.verification_status
from atlas.temple_timings t join atlas.places p on p.id = t.place_id where p.canonical_code = %(code)s""", {"code": "BRJ-01629"}),
("Source records and licences behind a place", "Raw source rows and their licences (use to decide what may be shown).",
 """select d.code, d.licence, d.redistribution_allowed, d.share_alike, sr.source_record_id, sr.source_url
from atlas.places p join atlas.place_source_records l on l.place_id = p.id join atlas.source_records sr on sr.id = l.source_record_id
join atlas.data_sources d on d.id = sr.source_id where p.canonical_code = %(code)s order by d.code""", {"code": "BRJ-01629"}),
("Restricted-data filter (for any public build)", "A place is publicly usable only if it is published AND at least one of its sources allows redistribution. Row-level security enforces this for the `anon` role; for service-role code use this filter. Today nothing is published, so the public set is empty by design; the second query shows how many places depend only on permission-pending sources.",
 """select count(*) filter (where atlas.place_is_publicly_redistributable(id)) as redistributable_sources_ok,
       count(*) filter (where internal_only) as internal_only_flagged, count(*) as places from atlas.places where merged_into is null and place_kind = 'located'""", {}),
("Places with no coordinates, by village", "Documented places are attached to a settlement (`settlement_place_id`); the settlement has a point, the documented place does not. Show them as 'documented in <village>' with `geo_precision` stated.",
 """select p.canonical_code, p.name_primary, p.category_code, p.geo_precision, p.geo_basis
from atlas.places p join atlas.places s on s.id = p.settlement_place_id where s.canonical_code = %(code)s and p.place_kind = 'documented_unlocated' order by 1""", {"code": "osm_pbf:node/2377766084"}),
("Documented places without any location, by category", "Counts for a 'documented, location unknown' list.",
 """select category_code, geo_precision, count(*) from atlas.places where place_kind = 'documented_unlocated' and canonical_code like 'DOC-%%' group by 1,2 order by 3 desc limit 15""", {}),
("Duplicate group of a place", "Merged duplicates keep their rows; `merged_into` points at the canonical place.",
 """select d.canonical_code duplicate_code, d.name_primary, c.canonical_code canonical_code from atlas.places d join atlas.places c on c.id = d.merged_into where c.canonical_code = %(code)s""", {"code": "BRJ-00582"}),
("Van / upvan / padav / route-point inventories", "One row per tradition list so differences are preserved.",
 """select inventory, list_code, ordinal, name_as_printed, settlement_name, confidence from atlas.traditional_inventory where inventory = %(inv)s order by list_code, ordinal limit 15""", {"inv": "van"}),
("Scripture records linked to a place", "Later-tradition identifications only; names printed in the text are separate rows (`explicit_in_text`).",
 """select r.record_key, r.work, r.division, r.chapter, r.leela, l.link_kind, l.name_as_printed, r.review_status
from atlas.scripture_place_links l join atlas.scripture_records r on r.id = l.record_id join atlas.places p on p.id = l.place_id where p.canonical_code = %(code)s limit 10""", {"code": "BRJ-01660"}),
("Parikrama route geometry", "Real OSM relation geometry only (MultiLineString); no routes are drawn between points.",
 """select code, name_en, st_asgeojson(geom)::json->>'type' as geom_type, round((st_length(geom::geography)/1000)::numeric,2) as km from atlas.parikrama_routes""", {}),
("Counts by kind / precision (dashboard)", "Reconciles with exports_manifest.json.",
 """select place_kind, geo_precision, count(*) from atlas.places where merged_into is null group by 1,2 order by 1,2""", {}),
]
