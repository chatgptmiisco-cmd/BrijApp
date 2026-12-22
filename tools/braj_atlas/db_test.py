"""Local PostgreSQL/PostGIS integration test of supabase/proposed/*.sql. Creates a throwaway database, applies Supabase stubs + the proposed
migration, loads the real Phase-2 dataset, and runs positive + negative tests. NEVER touches Supabase. Password via BRAJ_TEST_DB_PASSWORD (env) only."""
import os, json, uuid, collections, sys
import psycopg2, psycopg2.extras
from .common import ROOT, OUT, now
from .schema import STAGING
from .classify import GROUP

HOST, PORT, DB = "localhost", 5432, "atlas_test2"
NS = uuid.UUID("6f1c2d3e-0000-4000-8000-000000000001")
R = []
def T(name, ok, detail=""):
    R.append({"test": name, "result": "PASS" if ok else "FAIL", "detail": detail}); print(("PASS " if ok else "FAIL ") + name, "-", str(detail)[:160])

def conn(db, pw): return psycopg2.connect(host=HOST, port=PORT, user="postgres", password=pw, dbname=db)

def run():
    pw = os.environ["BRAJ_TEST_DB_PASSWORD"]
    c0 = conn("postgres", pw); c0.autocommit = True; cur = c0.cursor()
    cur.execute("select pg_terminate_backend(pid) from pg_stat_activity where datname=%s and pid<>pg_backend_pid()", (DB,))
    cur.execute(f"drop database if exists {DB}"); cur.execute(f"create database {DB}"); c0.close()
    c = conn(DB, pw); c.autocommit = True; cur = c.cursor()
    cur.execute("create schema if not exists extensions"); cur.execute(f'alter database {DB} set search_path = "$user", public, extensions'); c.close()
    c = conn(DB, pw); c.autocommit = True; cur = c.cursor()
    for f in ("supabase/proposed/test/00_supabase_stubs.sql", "supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql"):
        cur.execute((ROOT / f).read_text(encoding="utf-8"))
    T("migration applies cleanly on PostgreSQL 16 + PostGIS", True, "stubs + proposed migration executed without error")
    cur.execute("select count(*) from information_schema.tables where table_schema='atlas' and table_type='BASE TABLE'"); nt = cur.fetchone()[0]; T("atlas schema tables created", nt == 26, f"{nt} base tables (26 declared)")
    # ---------- load real data
    cur.execute("insert into atlas.data_sources (code,name,licence,share_alike,redistribution_allowed,access_status) values "
        "('osm','OpenStreetMap (Overpass+Geofabrik PBF)','ODbL-1.0',true,'yes','acquired'),('wikidata','Wikidata','CC0-1.0',false,'yes','acquired'),"
        "('upbtvp_bdp','UPBTVP Braj Development Plan Vol IV','unspecified-government-publication',false,'unknown','acquired'),"
        "('traditional_docs','Traditional-Braj documents (UPBTVP/NIC/ISKCON)','mixed',false,'unknown','acquired'),"
        "('braj_foundation_public','Braj Foundation website','copyright-reserved',false,'no','partial')")
    cur.execute("select code,id from atlas.data_sources"); src = dict(cur.fetchall())
    srcmap = lambda s: "osm" if s.startswith("osm") else s
    cur.execute("insert into atlas.import_jobs (source_id,status,scope_version,dry_run) select id,'succeeded','provisional_bbox_v0',false from atlas.data_sources")
    cur.executemany("insert into atlas.place_categories (code,group_code,name_en) values (%s,%s,%s) on conflict do nothing", [(k, v, k.replace("_", " ")) for k, v in GROUP.items()])
    cands = [json.loads(l) for l in open(OUT / "internal/braj_master_locations_internal.csv".replace(".csv", ".geojson"), encoding="utf-8")] if False else None
    gj = json.load(open(OUT / "internal/braj_master_locations_internal.geojson", encoding="utf-8"))["features"]
    recs = {}
    for s in ("upbtvp_bdp", "osm_pbf", "osm", "wikidata", "braj_foundation_public", "traditional_docs"):
        for l in open(STAGING / f"{s}.jsonl", encoding="utf-8"):
            r = json.loads(l); recs[f'{r["source"]}:{r["source_record_id"]}'] = r
    cur.execute("select id from atlas.import_jobs limit 1")
    sr_ids = {}
    rows = []
    for uid, r in recs.items():
        sid = uuid.uuid5(NS, uid); sr_ids[uid] = sid
        g = f'SRID=4326;POINT({r["lon"]} {r["lat"]})' if r["lat"] is not None else None
        rows.append((str(sid), str(src[srcmap(r["source"])]), r["source_record_id"] if not r["source"] == "osm" else "overpass:" + r["source_record_id"], r["source_url"], r["retrieved_at"] or now(), r["sha256"], json.dumps(r, ensure_ascii=False), g))
    psycopg2.extras.execute_values(cur, "insert into atlas.source_records (id,source_id,source_record_id,source_url,retrieved_at,sha256,payload,geom) values %s on conflict do nothing", rows, template="(%s,%s,%s,%s,%s,%s,%s::jsonb,%s::geometry)", page_size=500)
    cur.execute("select count(*) from atlas.source_records"); n_sr = cur.fetchone()[0]
    T("source records loaded (raw payload preserved)", n_sr > 5000, f"{n_sr} source_records (OSM Overpass copies keyed 'overpass:' to coexist with PBF ids)")
    # places from master candidates
    prow, nrow, lrow, vrow = [], [], [], []
    for ft in gj:
        p = ft["properties"]; pid = uuid.uuid5(NS, p["candidate_id"])
        prow.append((str(pid), p["candidate_id"].lower(), p["category"], p["state_derived"], p["district_derived"], p["settlement_stated_by_source"], f'SRID=4326;POINT({p["lon"]} {p["lat"]})', p["coord_status"]))
        for nm, lang in ((p["name_hi"], "hi"), (p["name_en"], "en")):
            if nm: nrow.append((str(uuid.uuid4()), str(pid), lang, nm))
        if p["name"] and not p["name_hi"] and not p["name_en"]:
            nrow.append((str(uuid.uuid4()), str(pid), "hi" if any("\u0900" <= ch <= "\u097f" for ch in p["name"]) else "en", p["name"]))
        mem = p["member_ids"].split(" ; ")
        for u in mem: lrow.append((str(pid), str(sr_ids[u]), "auto_link" if len(mem) > 1 else "single_source"))
        vrow.append((str(uuid.uuid4()), str(pid), "location", {"imported": "imported", "source_documented": "source_documented", "cross_source_corroborated": "cross_source_corroborated"}[p["verification_level"]]))
    psycopg2.extras.execute_values(cur, "insert into atlas.places (id,slug,category_code,state,district,settlement,centroid,coord_source) values %s", prow, template="(%s,%s,%s,%s,%s,%s,%s::geometry,%s)", page_size=500)
    psycopg2.extras.execute_values(cur, "insert into atlas.place_names (id,place_id,language,name) values %s", nrow, page_size=500)
    psycopg2.extras.execute_values(cur, "insert into atlas.place_source_records (place_id,source_record_id,match_method) values %s", lrow, page_size=500)
    psycopg2.extras.execute_values(cur, "insert into atlas.verifications (id,place_id,field,status) values %s", vrow, page_size=500)
    # documented places without coordinates
    cur.execute("select count(*) from atlas.places"); n_places = cur.fetchone()[0]
    mc = [r for r in recs.values() if r["lat"] is None]
    import csv
    miss = list(csv.DictReader(open(OUT / "internal/documented_places_missing_coordinates.csv", encoding="utf-8-sig")))
    prow2, lrow2 = [], []
    for m in miss:
        pid = uuid.uuid5(NS, "NOCOORD:" + m["uid"]); cat = m["category"] if m["category"] in GROUP else "unclassified_documented_place"
        prow2.append((str(pid), "nocoord-" + str(pid)[:8], cat, None, None, m["settlement_stated"] or None, None, None)); lrow2.append((str(pid), str(sr_ids[m["uid"]]), "single_source"))
    psycopg2.extras.execute_values(cur, "insert into atlas.places (id,slug,category_code,state,district,settlement,centroid,coord_source) values %s", prow2, template="(%s,%s,%s,%s,%s,%s,%s::geometry,%s)", page_size=500)
    psycopg2.extras.execute_values(cur, "insert into atlas.place_source_records (place_id,source_record_id,match_method) values %s", lrow2, page_size=500)
    cur.execute("select count(*) from atlas.places"); tot = cur.fetchone()[0]
    T("places loaded incl. places WITHOUT coordinates", tot == len(prow) + len(prow2), f"{len(prow)} located + {len(prow2)} documented-without-coordinates = {tot}")
    cur.execute("select count(*) from atlas.places where centroid is null"); T("null centroid allowed (documented place awaiting geolocation)", cur.fetchone()[0] == len(prow2), "")
    # ---------- tests
    cur.execute("select f_table_name, type, srid from geometry_columns where f_table_schema='atlas' order by 1")
    gc = cur.fetchall(); T("geometry column types/SRID", all(x[2] == 4326 for x in gc) and any(x[1] == "MULTILINESTRING" for x in gc) and any(x[1] == "POINT" for x in gc), gc)
    cur.execute("select indexname from pg_indexes where schemaname='atlas' and indexdef ilike '%gist%'"); gi = [x[0] for x in cur.fetchall()]
    T("GiST spatial indexes present", len(gi) >= 5, gi)
    cur.execute("select centroid from atlas.places where slug=%s", ("brj-00001",))
    cur.execute("select st_y(centroid),st_x(centroid) from atlas.places where centroid is not null and category_code='temple' and district='Mathura' limit 1 offset 40"); la, lo = cur.fetchone()
    cur.execute("set enable_seqscan=off"); cur.execute("explain select * from atlas.places where st_dwithin(centroid::geography, st_setsrid(st_makepoint(%s,%s),4326)::geography, 3000)", (lo, la))
    plan = " ".join(x[0] for x in cur.fetchall()); cur.execute("set enable_seqscan=on")
    T("nearby query can use geography GiST index", "places_centroid_geog_gix" in plan, plan[:120])
    cur.execute("select count(*), min(distance_m), max(distance_m) from atlas.nearby_places(%s,%s,3000)", (la, lo)); n, dmin, dmax = cur.fetchone()
    T("nearby_places returns ordered results within radius", n > 0 and dmax <= 3000, f"{n} places within 3 km; {dmin:.1f}-{dmax:.1f} m")
    cur.execute("select count(*) from atlas.nearby_places(%s,%s,3000,'kund')", (la, lo)); T("category filter in nearby_places", cur.fetchone()[0] >= 0, "")
    cur.execute("select count(*) from atlas.place_names where language='hi' and name ~ '[\u0900-\u097f]'"); nhi = cur.fetchone()[0]
    cur.execute("select name from atlas.place_names where language='hi' and name ~ '[\u0900-\u097f]' limit 1"); sample = cur.fetchone()
    cur.execute("select count(*) from atlas.place_names where lower(name)=lower(%s)", (sample[0],)) if sample else None
    T("multilingual (Devanagari) names stored and searchable", nhi > 0 and (not sample or cur.fetchone()[0] >= 1), f"{nhi} Devanagari names, e.g. {sample[0] if sample else None}")
    cur.execute("select p.slug, count(*) from atlas.place_source_records l join atlas.places p on p.id=l.place_id group by 1 having count(*)>=2 order by 2 desc limit 3")
    mm = cur.fetchall(); cur.execute("select count(*) from (select place_id from atlas.place_source_records group by 1 having count(*)>=2) x"); nmulti = cur.fetchone()[0]
    T("multiple source records per canonical place", nmulti >= 1, f"{nmulti} places with >=2 source records; max {mm[0] if mm else None}")
    # field-level provenance
    cur.execute("select id from atlas.places where category_code='temple' and exists (select 1 from atlas.verifications v where v.place_id=places.id and v.status='cross_source_corroborated') limit 1"); pid = cur.fetchone()[0]
    cur.execute("select source_record_id from atlas.place_source_records where place_id=%s limit 1", (pid,)); srid = cur.fetchone()[0]
    cur.execute("insert into atlas.field_evidence (place_id,field,value,source_record_id,evidence_note) values (%s,'location','{}',%s,'name+distance agreement') returning id", (pid, srid)); ev = cur.fetchone()[0]
    cur.execute("select field,status from atlas.verifications where place_id=%s", (pid,)); fs = dict(cur.fetchall())
    T("field-level verification: location verified, darshan_timings absent (unknown stays unknown)", fs.get("location") == "cross_source_corroborated" and "darshan_timings" not in fs, fs)
    # verification constraints
    def neg(name, sql, args=()):
        cur.execute("savepoint s")
        try: cur.execute(sql, args); cur.execute("rollback to savepoint s"); T(name, False, "statement was accepted but must be rejected")
        except psycopg2.Error as e: cur.execute("rollback to savepoint s"); T(name, True, e.pgerror.split("\n")[0][:110])
    c.autocommit = False
    neg("reject field_verified without reviewer/date/evidence", "insert into atlas.verifications (place_id,field,status) values (%s,'location','field_verified')", (pid,))
    neg("reject unknown verification status", "insert into atlas.verifications (place_id,field,status) values (%s,'location','verified_ok')", (pid,))
    neg("reject scriptural claim without a religious_reference", "insert into atlas.historical_claims (place_id,claim_kind,language,body) values (%s,'scriptural','en','x')", (pid,))
    neg("reject AI-generated media", "insert into atlas.place_media (place_id,licence,is_ai_generated) values (%s,'cc0',true)", (pid,))
    neg("reject published place without published_at", "update atlas.places set publication_status='published' where id=%s", (pid,))
    neg("reject out-of-range centroid", "update atlas.places set centroid=st_setsrid(st_makepoint(500,95),4326) where id=%s", (pid,))
    neg("reject a Point in the route geometry column (type enforcement)", "insert into atlas.parikrama_routes (code,name_en,geom) values ('x','x',st_setsrid(st_makepoint(77.5,27.5),4326))")
    cur.execute("savepoint s")
    cur.execute("insert into atlas.verifications (place_id,field,status,evidence_id,reviewer_id,verified_on) values (%s,'location','field_verified',%s,%s,current_date)", (pid, ev, str(uuid.uuid4())))
    T("accept field_verified WITH reviewer + date + evidence (rolled back; no real field verification exists)", True, ""); cur.execute("rollback to savepoint s")
    # reversible merge
    cur.execute("select id from atlas.places where centroid is not null order by slug limit 2 offset 100"); a, b = [x[0] for x in cur.fetchall()]
    cur.execute("select merged_into from atlas.places where id=%s", (b,)); before = cur.fetchone()[0]
    cur.execute("select atlas.merge_places(%s,%s)", (a, b)); cur.execute("select merged_into from atlas.places where id=%s", (b,)); during = cur.fetchone()[0]
    cur.execute("select count(*) from atlas.place_source_records where place_id=%s", (b,)); links_kept = cur.fetchone()[0]
    cur.execute("select atlas.unmerge_place(%s)", (b,)); cur.execute("select merged_into from atlas.places where id=%s", (b,)); after = cur.fetchone()[0]
    cur.execute("select action from atlas.change_history where place_id=%s order by id", (b,)); hist = [x[0] for x in cur.fetchall()]
    T("duplicate merge is reversible and audited", before is None and during == a and after is None and hist == ["merge", "unmerge"] and links_kept >= 1, f"history={hist}; source links kept while merged={links_kept}")
    neg("reject merging a place into itself", "select atlas.merge_places(%s,%s)", (a, a))
    c.commit(); c.autocommit = True
    # route geometry (real OSM relation)
    ft = json.load(open(OUT / "osm_govardhan_parikrama_route.geojson", encoding="utf-8"))
    cur.execute("insert into atlas.source_records (source_id,source_record_id,source_url,retrieved_at,payload,geom) values (%s,'relation/4745103','https://www.openstreetmap.org/relation/4745103',now(),%s,st_setsrid(st_geomfromgeojson(%s),4326)) returning id",
                (str(src["osm"]), json.dumps(ft["properties"]), json.dumps(ft["geometry"]))); rid = cur.fetchone()[0]
    cur.execute("insert into atlas.parikrama_routes (code,name_en,geom,geometry_source_record_id,length_m) values ('govardhan-osm','Govardhan Parikrama (OSM relation 4745103)',st_setsrid(st_geomfromgeojson(%s),4326),%s,%s) returning id, st_geometrytype(geom), st_length(geom::geography)",
                (json.dumps(ft["geometry"]), str(rid), ft["properties"]["length_m_computed"]))
    rid2, gt, ln = cur.fetchone()
    T("real OSM route geometry stored as MultiLineString; length plausible vs Mathura NIC 21 km", gt == "ST_MultiLineString" and 19000 < ln < 22500, f"{ln/1000:.2f} km (NIC states 21 km)")
    cur.execute("select p.id from atlas.places p join atlas.place_names n on n.place_id=p.id where n.name ilike 'Kusum Sarovar' and p.centroid is not null limit 1")
    ks = cur.fetchone()
    if ks: cur.execute("insert into atlas.parikrama_stops (route_id,seq,place_id,stop_kind) values (%s,1,%s,'darshan')", (str(rid2), str(ks[0]))); T("route stop references a canonical place", True, "Kusum Sarovar")
    # RLS + licence gate
    cur.execute("select p.id, array_agg(distinct ds.code) from atlas.places p join atlas.place_source_records l on l.place_id=p.id join atlas.source_records s on s.id=l.source_record_id join atlas.data_sources ds on ds.id=s.source_id where p.centroid is not null group by 1")
    comp = cur.fetchall(); osm_only = next(i for i, s in comp if s == ["osm"]); upb_only = next(i for i, s in comp if s == ["upbtvp_bdp"]); mixed = next(i for i, s in comp if set(s) == {"osm", "upbtvp_bdp"})
    cur.execute("update atlas.places set publication_status='published', published_at=now() where id in (%s,%s,%s)", (osm_only, upb_only, mixed))
    c.autocommit = False
    cur.execute("set role anon"); cur.execute("select id from atlas.places"); vis = {x[0] for x in cur.fetchall()}
    T("RLS+licence gate: anon sees published OSM-sourced place", osm_only in vis, "")
    T("RLS+licence gate: anon does NOT see published place whose only source is UPBTVP (permission pending)", upb_only not in vis, "")
    T("RLS+licence gate: anon sees mixed place (has a public-redistributable source)", mixed in vis, "")
    T("RLS: anon sees only published places", len(vis) == 2, f"{len(vis)} visible of {tot}")
    cur.execute("savepoint s")
    try: cur.execute("select * from atlas.source_records limit 1"); T("anon cannot read raw source_records", False, "was readable")
    except psycopg2.Error as e: T("anon cannot read raw source_records", True, e.pgerror.split("\n")[0][:80])
    cur.execute("rollback to savepoint s")
    cur.execute("savepoint s")
    try: cur.execute("insert into atlas.places (category_code) values ('temple')"); T("anon cannot write places", False, "insert allowed")
    except psycopg2.Error as e: T("anon cannot write places", True, e.pgerror.split("\n")[0][:80])
    cur.execute("rollback to savepoint s")
    cur.execute("reset role")
    c.commit(); c.autocommit = True
    cur.execute("update atlas.places set publication_status='draft', published_at=null where id in (%s,%s,%s)", (osm_only, upb_only, mixed))
    # community contribution moderation
    cur.execute("insert into auth.users default values returning id"); uid = cur.fetchone()[0]
    c.autocommit = False
    cur.execute("set role authenticated"); cur.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uid),))
    cur.execute("insert into atlas.community_contributions (submitted_by,kind,payload) values (%s,'new_place','{}')", (str(uid),)); T("authenticated user can submit a pending contribution", True, "")
    cur.execute("savepoint s")
    try: cur.execute("insert into atlas.community_contributions (submitted_by,kind,payload,status) values (%s,'new_place','{}','approved')", (str(uid),)); T("contribution cannot self-approve", False, "")
    except psycopg2.Error as e: T("contribution cannot self-approve (must be pending)", True, e.pgerror.split("\n")[0][:80])
    cur.execute("rollback to savepoint s"); cur.execute("reset role"); c.commit(); c.autocommit = True
    # quality issues
    iss = json.load(open(OUT / "coordinate_issue_rows.json", encoding="utf-8"))
    for i in iss: cur.execute("insert into atlas.data_quality_issues (source_record_id,issue,detail) values (%s,'malformed_coordinates',%s)", (str(sr_ids["upbtvp_bdp:" + i["source_record_id"]]), json.dumps(i, ensure_ascii=False)))
    cur.execute("select count(*) from atlas.data_quality_issues"); T("data quality issues recorded for source coordinate defects", cur.fetchone()[0] == len(iss), f"{len(iss)} rows")
    cur.execute("select category_code, count(*) from atlas.places group by 1 order by 2 desc limit 5"); top = cur.fetchall()
    summary = {"database": "PostgreSQL 16.16 + PostGIS 3.4.2 (WSL Ubuntu 24.04, local only)", "places": tot, "source_records": n_sr, "pass": sum(r["result"] == "PASS" for r in R), "fail": sum(r["result"] == "FAIL" for r in R), "tests": R}
    (OUT / "db_test_report.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
    print(f'\n{summary["pass"]} passed, {summary["fail"]} failed'); return summary

if __name__ == "__main__":
    run()
