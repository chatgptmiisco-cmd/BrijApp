"""Exports generated FROM the database so database counts and export counts reconcile by construction.
Writes data/braj-atlas/out/internal/exports/*.csv|json|geojson plus exports_manifest.json (row counts). Internal only: includes restricted-tier records."""
import os, csv, json, io
import psycopg2
from .common import OUT, now
from . import db_import as I

X = OUT / "internal/exports"
PLACE_COLS = "canonical_code, name_primary, category_code, place_kind, state, district, settlement, geo_precision, geo_basis, coord_source, data_origin, internal_only, canonical_group, (merged_into is not null) as is_duplicate"
Q = {
 "places_master": f"select {PLACE_COLS}, st_y(centroid) lat, st_x(centroid) lon, publication_status from atlas.places where place_kind in ('located','documented_unlocated','settlement','forest_point') order by canonical_code",
 "temples": "category=temple", "kunds": "category=kund", "ghats": "category=ghat", "leela_sthals": "category=leela_sthal",
 "vans_upvans_forests": "category in ('traditional_forest','forest_grove')",
}
def write_csv(name, cols, rows):
    X.mkdir(parents=True, exist_ok=True)
    with open(X / f"{name}.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(cols); w.writerows(rows)
    return len(rows)

def run(db="braj_atlas_local"):
    c = I.conn(db, os.environ["BRAJ_TEST_DB_PASSWORD"]); cur = c.cursor(); man = {}
    def q(sql): cur.execute(sql); return [d[0] for d in cur.description], cur.fetchall()
    def exp(name, sql): cols, rows = q(sql); man[name] = write_csv(name, cols, rows); return cols, rows
    base = f"select {PLACE_COLS}, st_y(centroid) lat, st_x(centroid) lon from atlas.places"
    exp("places_master", base + " where place_kind in ('located','documented_unlocated','settlement','forest_point') order by canonical_code")
    exp("places_canonical_located", base + " where place_kind='located' and merged_into is null order by canonical_code")
    for name, cat in (("temples", "temple"), ("kunds_sarovars", "kund"), ("ghats", "ghat"), ("leela_sthals", "leela_sthal")):
        exp(name, base + f" where category_code='{cat}' and merged_into is null order by canonical_code")
    exp("vans_upvans_forests", base + " where category_code in ('traditional_forest','forest_grove') and merged_into is null order by canonical_code")
    exp("villages_settlements", base + " where place_kind='settlement' order by canonical_code")
    exp("documented_places_without_coordinates", "select p.canonical_code, p.name_primary, p.category_code, p.settlement, p.geo_precision, p.geo_basis, s.canonical_code as settlement_code, p.data_origin, a.lat as anchor_lat, a.lon as anchor_lon from atlas.places p left join atlas.places s on s.id=p.settlement_place_id left join lateral (select lat,lon from atlas.place_geo_assessments g where g.place_id=p.id order by assessed_on desc limit 1) a on true where p.place_kind='documented_unlocated' and p.canonical_code like 'DOC-%' order by 1")
    exp("source_leads_without_coordinates", "select canonical_code, name_primary, category_code, settlement, geo_basis, data_origin from atlas.places where canonical_code like 'NOCOORD:%' order by 1")
    exp("claims", "select c.claim_id, c.source_code, c.page_ref, c.claim_class, c.text, c.conflict_note, p.canonical_code as place_code, c.match_method from atlas.claims c left join atlas.places p on p.id=c.place_id order by c.claim_id")
    exp("profiles_current", "select p.canonical_code, p.name_primary, f.level_written, f.location_status, t.language, t.section, t.body, t.translation_origin, t.review_status from atlas.profiles f join atlas.places p on p.id=f.place_id join atlas.profile_texts t on t.profile_id=f.id where f.is_current and t.section<>'narration_tts' order by 1,5,6")
    exp("scripture_references", "select record_key, work, division, chapter, verses, leela, places_in_text, later_tradition_names, review_status, source_licence from atlas.scripture_records order by 1")
    exp("scripture_place_links", "select r.record_key, l.link_kind, l.name_as_printed, p.canonical_code, l.n_candidates, l.review from atlas.scripture_place_links l join atlas.scripture_records r on r.id=l.record_id left join atlas.places p on p.id=l.place_id order by 1,2,3")
    exp("traditional_inventory", "select i.inventory, i.list_code, i.ordinal, i.name_as_printed, i.name_hi, i.settlement_name, p.canonical_code, i.geo_precision, i.confidence, i.source_url, i.retrieved_on from atlas.traditional_inventory i left join atlas.places p on p.id=i.place_id order by 1,2,3,4")
    exp("photos_and_licences", "select m.asset_code, p.canonical_code, m.file_title, m.source_url, m.creator, m.licence, m.licence_url, m.share_alike, m.attribution_text, m.moderation_status, m.identity_check, m.identity_evidence from atlas.place_media m join atlas.places p on p.id=m.place_id order by 1")
    exp("official_timings", "select p.canonical_code, t.record_code, t.darshan::text, t.source_url, t.retrieved_on, t.verification_status from atlas.temple_timings t join atlas.places p on p.id=t.place_id order by 1")
    exp("source_registry", "select code, name, licence, share_alike, redistribution_allowed, access_status, notes from atlas.data_sources order by 1")
    exp("licensing_report", "select d.code, d.licence, d.redistribution_allowed, d.share_alike, count(distinct l.place_id) places_using, (select count(*) from atlas.source_records s where s.source_id=d.id) source_records, (select count(*) from atlas.claims c where c.source_id=d.id) claims from atlas.data_sources d left join atlas.source_records sr on sr.source_id=d.id left join atlas.place_source_records l on l.source_record_id=sr.id group by d.id order by 1")
    exp("geographic_precision_report", "select place_kind, category_code, geo_precision, count(*) n from atlas.places where merged_into is null group by 1,2,3 order by 1,2,3")
    exp("duplicate_decisions", "select correction_id, correction_type, array_to_string(targets,' ; ') targets, action, evidence, status, confidence from atlas.correction_log order by 1")
    exp("unresolved_review_queue", "select correction_id, correction_type, array_to_string(targets,' ; ') targets, action, evidence from atlas.correction_log where status='open' order by 1")
    exp("parikrama_stops_inventory", "select * from atlas.traditional_inventory where inventory in ('padav','route_point','halt') order by list_code, ordinal")
    # master JSON + GeoJSON (points only where a coordinate exists)
    cur.execute(f"select {PLACE_COLS}, st_y(centroid), st_x(centroid), id from atlas.places order by canonical_code")
    cols = [d[0] for d in cur.description]; feats, recs = [], []
    for r in cur.fetchall():
        o = dict(zip(cols, r)); o.pop("id", None); lat, lon = o.pop("st_y"), o.pop("st_x"); o["lat"], o["lon"] = lat, lon; recs.append(o)
        if lat is not None: feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": {k: v for k, v in o.items() if k not in ("lat", "lon")}})
    json.dump(recs, open(X / "places_master.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0, default=str)
    json.dump({"type": "FeatureCollection", "features": feats}, open(X / "places_master.geojson", "w", encoding="utf-8"), ensure_ascii=False, default=str)
    man["places_master.json"] = len(recs); man["places_master.geojson"] = len(feats)
    cur.execute("select st_asgeojson(geom), code from atlas.parikrama_routes where geom is not null")
    routes = [{"type": "Feature", "geometry": json.loads(g), "properties": {"code": cd}} for g, cd in cur.fetchall()]
    json.dump({"type": "FeatureCollection", "features": routes}, open(X / "parikrama_routes.geojson", "w", encoding="utf-8")); man["parikrama_routes.geojson"] = len(routes)
    json.dump({"generated": now(), "database": db, "row_counts": man, "note": "Internal exports; include restricted/permission-pending records. Not for distribution."}, open(X / "exports_manifest.json", "w", encoding="utf-8"), indent=1)
    c.close(); return man

if __name__ == "__main__": print(json.dumps(run(), indent=1))
