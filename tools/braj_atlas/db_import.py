"""Idempotent importer: Braj Atlas research data -> local PostgreSQL/PostGIS (atlas.* schema). Local staging only; never Supabase.

Every row has a deterministic key (uuid5 over a stable code) and is written with INSERT .. ON CONFLICT, so re-running adds nothing and
newly acquired records (new claims / DOC places / profiles / media) import with no schema change.  Password: env BRAJ_TEST_DB_PASSWORD.

Usage: python -P -m braj_atlas.db_import [--rebuild] [--db braj_atlas_local] [--hold-gazetteer]
"""
import os, re, io, csv, json, uuid, glob, sys, collections, argparse
import psycopg2, psycopg2.extras
from .common import ROOT, OUT, now
from .schema import STAGING
from .classify import GROUP

DATA = ROOT / "data/braj-atlas"
R = DATA / "research"
NS = uuid.UUID("6f1c2d3e-0000-4000-8000-000000000001")
MIGRATIONS = ["supabase/proposed/test/00_supabase_stubs.sql", "supabase/proposed/20261211000000_braj_atlas_knowledge_base.sql",
              "supabase/proposed/20261212000000_braj_atlas_knowledge_extension.sql"]
U = lambda *k: str(uuid.uuid5(NS, "|".join(str(x) for x in k)))
jl = lambda p: [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()]
rcsv = lambda p: list(csv.DictReader(open(p, encoding="utf-8-sig")))
HI = re.compile(r"[ऀ-ॿ]"); GU = re.compile(r"[઀-૿]")

SOURCES = {  # code: (name, licence, share_alike, redistribution, access, notes)
    "osm": ("OpenStreetMap (Overpass + Geofabrik PBF)", "ODbL-1.0", True, "yes", "acquired", "attribution + share-alike; keep separable"),
    "wikidata": ("Wikidata", "CC0-1.0", False, "yes", "acquired", "coordinates are community statements; some defective (see corrections)"),
    "upbtvp_bdp": ("UPBTVP Braj Development Plan Vol. IV", "unspecified-government-publication", False, "unknown", "acquired", "permission request pending; internal only"),
    "traditional_docs": ("Traditional-Braj documents (UPBTVP/NIC/ISKCON)", "mixed", False, "unknown", "acquired", "internal only"),
    "braj_foundation_public": ("Braj Foundation public website", "copyright-reserved", False, "no", "partial", "facts/links only; internal"),
    "census2011": ("Census of India 2011 village directory", "Government of India (Census) - terms to confirm", False, "unknown", "acquired", "names/codes only"),
    "growse": ("F. S. Growse, Mathura: a District Memoir (1883)", "public-domain", False, "yes", "acquired", "archive.org OCR; claims extracted source-first"),
    "vmp": ("Vraja-mandala Parikrama (Gaudiya guide)", "copyright-reserved (facts only)", False, "no", "acquired", "facts only; no text reproduced"),
    "gretil_bhagavata": ("GRETIL Bhagavata Purana transcription", "CC-BY-NC-SA-4.0", True, "by_permission", "acquired", "non-commercial + share-alike; underlying text public domain"),
    "wikisource_garga": ("Sanskrit Wikisource Garga Samhita", "CC-BY-SA-4.0", True, "yes", "acquired", "1892 edition public domain"),
    "asi_cunningham": ("Cunningham, Archaeological Survey of India reports", "public-domain", False, "yes", "acquired", "archive.org; claims extracted source-first"),
    "wilson_sects_1846": ("H. H. Wilson, Sketch of the Religious Sects of the Hindus (1846)", "public-domain", False, "yes", "acquired", "archive.org"),
    "vallabha_sketch_1918": ("Sketch of the Vallabha sect (Natesan, 1918)", "public-domain (US); Indian term unconfirmed", False, "by_permission", "acquired", "paraphrase only"),
    "pushtimarg_baithak_charitra": ("Baithak Charitra of Pushtimarg (Mandir Mandal, Nathdwara)", "copyright-reserved (facts only)", False, "no", "acquired", "facts only; paraphrase; no text reproduced"),
    "pushtimarg_baethakji_web": ("Baithaks and Charan Chokies of Shri Nathji (web page)", "copyright-reserved (facts only)", False, "no", "acquired", "facts only"),
    "commons": ("Wikimedia Commons (per-file licence)", "per-file", False, "unknown", "partial", "see place_media"),
    "visitor_official": ("Official temple / government visitor pages", "factual; attribution", False, "unknown", "partial", "timings only from official pages with retrieval date"),
}
GAZ = {"gaz_bharatpur_1905": "Bharatpur State Gazetteer 1905", "gaz_mathura_1911": "Mathura District Gazetteer 1911", "gaz_gurgaon_1884": "Gurgaon District Gazetteer 1884",
       "gaz_ulwur_1878": "Ulwur (Alwar) Gazetteer 1878", "gaz_aligarh_1909": "Aligarh District Gazetteer 1909", "gaz_agra_1905": "Agra District Gazetteer 1905",
       "gaz_etah_1911": "Etah District Gazetteer 1911", "gaz_bulandshahr_1922": "Bulandshahr District Gazetteer 1922", "gaz_atkinson_1884": "Atkinson NW Provinces Gazetteer 1884"}
CLAIM_CLASSES = {"historical_record", "archaeological", "tradition", "scripture_as_cited", "local_practice", "etymology", "administrative", "sequence"}
LEVELS = {"basic": "basic", "spiritual": "spiritual", "historical": "historical", "spiritual+historical": "spiritual_historical", "detailed": "detailed", "audio": "audio"}

def conn(db, pw): return psycopg2.connect(host="localhost", port=5432, user="postgres", password=pw, dbname=db)
def ev(cur, sql, rows, tpl=None, page=1000):
    if rows: psycopg2.extras.execute_values(cur, sql, rows, template=tpl, page_size=page)

def source_code_of(cid):
    s = cid.split(":")[0]
    if s.startswith(("growse", "vmp")): return re.sub(r"_\d+$", "", s)
    if s.startswith("asi_cunningham"): return "asi_cunningham"
    return re.sub(r"_p\d+$", "", s)

def setup(pw, db, rebuild):
    c0 = conn("postgres", pw); c0.autocommit = True; cur = c0.cursor()
    cur.execute("select 1 from pg_database where datname=%s", (db,)); exists = cur.fetchone()
    if exists and rebuild:
        cur.execute("select pg_terminate_backend(pid) from pg_stat_activity where datname=%s and pid<>pg_backend_pid()", (db,)); cur.execute(f"drop database {db}"); exists = None
    if not exists:
        cur.execute(f"create database {db}"); c0.close()
        c = conn(db, pw); c.autocommit = True; k = c.cursor(); k.execute("create schema if not exists extensions"); k.execute(f'alter database {db} set search_path = "$user", public, extensions'); c.close()
    else: c0.close()
    c = conn(db, pw); c.autocommit = True; cur = c.cursor()
    cur.execute("create table if not exists public._applied_migrations (name text primary key, applied_at timestamptz default now())")
    cur.execute("select name from public._applied_migrations"); done = {x[0] for x in cur.fetchall()}
    applied = []
    for f in MIGRATIONS:
        if f in done: continue
        cur.execute((ROOT / f).read_text(encoding="utf-8")); cur.execute("insert into public._applied_migrations(name) values (%s)", (f,)); applied.append(f)
    return c, applied

def run(db="braj_atlas_local", rebuild=False, hold_gaz=False):
    pw = os.environ["BRAJ_TEST_DB_PASSWORD"]
    c, applied = setup(pw, db, rebuild); c.autocommit = False; cur = c.cursor()
    st = collections.OrderedDict(); st["migrations_applied_this_run"] = applied
    # ---------------- data sources
    for code, (nm, lic, sa, red, acc, notes) in SOURCES.items():
        cur.execute("insert into atlas.data_sources (code,name,licence,share_alike,redistribution_allowed,access_status,notes) values (%s,%s,%s,%s,%s,%s,%s) on conflict (code) do update set name=excluded.name, licence=excluded.licence, redistribution_allowed=excluded.redistribution_allowed, notes=excluded.notes", (code, nm, lic, sa, red, acc, notes))
    for code, nm in GAZ.items():
        cur.execute("insert into atlas.data_sources (code,name,licence,redistribution_allowed,access_status,notes) values (%s,%s,'public-domain','yes','acquired','archive.org OCR; claims extracted source-first') on conflict (code) do nothing", (code, nm))
    cur.execute("select code,id from atlas.data_sources"); src = dict(cur.fetchall())
    # ---------------- source records (raw payload preserved)
    recs = {}
    for s in ("upbtvp_bdp", "osm_pbf", "osm", "wikidata", "braj_foundation_public", "traditional_docs", "census2011"):
        p = STAGING / f"{s}.jsonl"
        if p.exists():
            for r in jl(p): recs[f'{r["source"]}:{r["source_record_id"]}'] = r
    srcmap = lambda s: "osm" if s.startswith("osm") else s
    cur.execute("insert into atlas.import_jobs (source_id,status,scope_version,dry_run) select %s,'succeeded','provisional_bbox_v0',false where not exists (select 1 from atlas.import_jobs)", (src["osm"],))
    rows, sr = [], {}
    for uid, r in recs.items():
        sid = U("sr", uid); sr[uid] = sid
        g = f'SRID=4326;POINT({r["lon"]} {r["lat"]})' if r.get("lat") is not None and r.get("lon") is not None else None
        rows.append((sid, str(src[srcmap(r["source"])]), ("overpass:" + r["source_record_id"]) if r["source"] == "osm" else r["source_record_id"], r.get("source_url"), r.get("retrieved_at") or now(), r.get("sha256"), json.dumps(r, ensure_ascii=False), g))
    ev(cur, "insert into atlas.source_records (id,source_id,source_record_id,source_url,retrieved_at,sha256,payload,geom) values %s on conflict (id) do nothing", rows, "(%s,%s,%s,%s,%s,%s,%s::jsonb,%s::geometry)", 500)
    # ---------------- categories
    cats = dict(GROUP)
    for k in ("settlement", "traditional_forest", "unclassified_documented_place", "historical_settlement_name", "unresolved", "other_documented", "heritage_site", "forest_grove", "kund_sarovar", "leela_sthal", "sacred_hill", "samadhi", "ashram_bhajan_kutir", "pilgrimage_stop", "temple", "ghat"): cats.setdefault(k, "documented")
    master = rcsv(OUT / "internal/braj_master_locations_corrected.csv")
    for m in master: cats.setdefault(m["category"], "other")
    docs = jl(R / "kb/documented_places.jsonl"); docs_geo = {d["doc_id"]: d for d in jl(R / "kb/documented_places_geo.jsonl")}
    if hold_gaz: docs = [d for d in docs if d.get("origin") != "gazetteer"]
    ev(cur, "insert into atlas.place_categories (code,group_code,name_en) values %s on conflict (code) do nothing", [(k, v, k.replace("_", " ")) for k, v in cats.items()])
    # ---------------- places: canonical master
    cid2pid = {m["candidate_id"]: U("place", m["candidate_id"]) for m in master}
    canon_rows, dup_rows, names, links, vers = [], [], [], [], []
    miss_links = 0
    for m in master:
        pid = cid2pid[m["candidate_id"]]; sup = bool(m["suppressed_coordinate"]); has = bool(m["lat"]) and not sup
        geom = f'SRID=4326;POINT({m["lon"]} {m["lat"]})' if has else None
        restricted = "restricted" in m["licence_tiers"] or "permission" in m["licence_tiers"]
        row = [pid, m["candidate_id"].lower(), m["candidate_id"], m["category"], m["state_derived"] or None, m["district_derived"] or None, m["settlement_stated_by_source"] or None, geom,
               m["coord_status"], "source_published_point" if has else "unknown", ("suppressed: " + m["correction_note"]) if sup else "coordinates as published by source", "located", m["sources"], restricted, m["canonical_group"] or None, m["name"] or m["name_en"] or m["name_hi"] or None]
        (dup_rows if m["dup_of"] else canon_rows).append((row, cid2pid.get(m["dup_of"])))
        for nm, lang, k in ((m["name_hi"], "hi", "primary"), (m["name_en"], "en", "primary")):
            if nm: names.append((U("name", m["candidate_id"], lang, k, nm), pid, lang, nm, k, "source"))
        if m["name"] and not m["name_hi"] and not m["name_en"]:
            names.append((U("name", m["candidate_id"], "raw", m["name"]), pid, "hi" if HI.search(m["name"]) else ("gu" if GU.search(m["name"]) else "en"), m["name"], "primary", "source"))
        mem = m["member_ids"].split(" ; ")
        for u in mem:
            if u in sr: links.append((pid, sr[u], "auto_link" if len(mem) > 1 else "single_source"))
            else: miss_links += 1
        vers.append((U("ver", m["candidate_id"], "location"), pid, "location", {"imported": "imported", "source_documented": "source_documented", "cross_source_corroborated": "cross_source_corroborated"}.get(m["verification_level"], "imported")))
    cols = "(id,slug,canonical_code,category_code,state,district,settlement,centroid,coord_source,geo_precision,geo_basis,place_kind,data_origin,internal_only,canonical_group,name_primary,merged_into)"
    tpl = "(%s,%s,%s,%s,%s,%s,%s,%s::geometry,%s,%s,%s,%s,%s,%s,%s,%s,%s)"
    upd = ("on conflict (id) do update set category_code=excluded.category_code, centroid=excluded.centroid, geo_precision=excluded.geo_precision, geo_basis=excluded.geo_basis, "
           "merged_into=excluded.merged_into, canonical_group=excluded.canonical_group, internal_only=excluded.internal_only, name_primary=excluded.name_primary, updated_at=now()")
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, [tuple(r + [None]) for r, _ in canon_rows], tpl, 500)
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, [tuple(r + [d]) for r, d in dup_rows], tpl, 500)
    ev(cur, "insert into atlas.place_names (id,place_id,language,name,kind,translation_origin) values %s on conflict do nothing", names)
    ev(cur, "insert into atlas.place_source_records (place_id,source_record_id,match_method) values %s on conflict do nothing", links)
    ev(cur, "insert into atlas.verifications (id,place_id,field,status) values %s on conflict (id) do nothing", vers)
    st["master_rows"] = len(master); st["master_canonical"] = len(canon_rows); st["master_duplicates_linked"] = len(dup_rows); st["master_member_links_missing_source_record"] = miss_links
    # ---------------- settlements (OSM place nodes)
    setl, snames = [], []; sett_pid = {}
    for uid, r in recs.items():
        if r["source"] == "osm_pbf" and (r.get("category_raw") or "").startswith("settlement"):
            pid = U("place", uid); sett_pid[uid] = pid
            setl.append((pid, "osm-" + r["source_record_id"].replace("/", "-"), uid, "settlement", None, None, None, f'SRID=4326;POINT({r["lon"]} {r["lat"]})', "as_published_by_source", "source_published_point",
                         "OSM place node (settlement centre, not a sacred spot)", "settlement", "osm_pbf", False, None, r.get("name_raw") or r.get("name_en"), None))
            nm = r.get("name_raw") or r.get("name_en")
            if nm: snames.append((U("name", uid, "raw"), pid, "hi" if HI.search(nm) else ("gu" if GU.search(nm) else "en"), nm, "primary", "source"))
            for lang in ("hi", "en"):
                v = r.get("name_" + lang)
                if v and v != nm: snames.append((U("name", uid, lang), pid, lang, v, "primary", "source"))
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, setl, tpl, 500)
    ev(cur, "insert into atlas.place_names (id,place_id,language,name,kind,translation_origin) values %s on conflict do nothing", snames)
    ev(cur, "insert into atlas.place_source_records (place_id,source_record_id,match_method) values %s on conflict do nothing", [(sett_pid[u], sr[u], "single_source") for u in sett_pid])
    st["settlements_osm"] = len(setl)
    # ---------------- traditional forests (VAN-)
    van_pid = {}; vrows = []
    for f in rcsv(OUT / "phase3/traditional_forests_inventory.csv"):
        pid = U("place", "VAN-" + f["van_key"]); van_pid[f["name_en"].lower()] = pid; van_pid["VAN-" + f["van_key"]] = pid
        has = f["representative_point_lat"] != ""
        vrows.append((pid, "van-" + f["van_key"], "VAN-" + f["van_key"], "traditional_forest", None, None, None, f'SRID=4326;POINT({f["representative_point_lon"]} {f["representative_point_lat"]})' if has else None,
                      "representative_point_settlement_level", "village_level" if has else "unknown", f["representative_point_basis"], "forest_point", "gupta_paper+gaudiya_guide", True, None, f["name_en"], None))
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, vrows, tpl, 100)
    ev(cur, "insert into atlas.place_names (id,place_id,language,name,kind,translation_origin) values %s on conflict do nothing",
       [(U("name", "VAN-" + f["van_key"], "en"), U("place", "VAN-" + f["van_key"]), "en", f["name_en"], "primary", "source") for f in rcsv(OUT / "phase3/traditional_forests_inventory.csv")]
       + [(U("name", "VAN-" + f["van_key"], "hi"), U("place", "VAN-" + f["van_key"]), "hi", f["name_hi_editorial"], "transliteration", "machine") for f in rcsv(OUT / "phase3/traditional_forests_inventory.csv") if f["name_hi_editorial"]])
    st["traditional_forest_points"] = len(vrows)
    # ---------------- documented places without coordinates (DOC-) + geographic assessments
    drows, dnames, assess = [], [], []; doc_pid = {}
    for d in docs:
        g = docs_geo.get(d["doc_id"], {}); prec = g.get("precision", "unknown")
        pid = U("place", d["doc_id"]); doc_pid[d["doc_id"]] = pid
        sp = g.get("settlement_point"); spid = sett_pid.get(sp)
        exact = prec == "exact_feature_name_match" and g.get("lat") not in ("", None)
        geom = f'SRID=4326;POINT({g["lon"]} {g["lat"]})' if exact else None
        cat = d["classification"] if d["classification"] in cats else "unclassified_documented_place"
        prec = {"exact_feature_name_match": "name_matched_unconfirmed"}.get(prec, prec)
        name = d.get("modern_name") or d["name_as_printed"]
        drows.append((pid, d["doc_id"].lower(), d["doc_id"], cat, None, None, d.get("settlement_context"), geom, d["location_status"][:200], prec if prec in ("name_matched_unconfirmed", "approximate_near_anchor", "village_level", "regional") else "unknown",
                      g.get("basis"), "documented_unlocated", ("gazetteer" if d.get("origin") == "gazetteer" else "growse/vmp"), True, None, name, None))
        k = 0
        for nm, lang, kind, org in ((name, "en", "primary", "source"), (d["name_as_printed"], "en", "historical", "source"), (d.get("hindi_name"), "hi", "transliteration", "machine"), (d.get("gujarati_name"), "gu", "transliteration", "machine")):
            if nm: dnames.append((U("name", d["doc_id"], lang, kind, nm), pid, lang, nm, kind, org))
        assess.append((U("geo", d["doc_id"], prec, g.get("anchor_or_feature"), g.get("settlement_point")), pid, prec, g.get("basis"), g.get("anchor_or_feature") or sp,
                       float(g["lat"]) if g.get("lat") not in ("", None) else (float(g["settlement_lat"]) if g.get("settlement_lat") not in ("", None) else None),
                       float(g["lon"]) if g.get("lon") not in ("", None) else (float(g["settlement_lon"]) if g.get("settlement_lon") not in ("", None) else None), "p3_geolocate ladder", g.get("verification")))
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, drows, tpl, 500)
    ev(cur, "insert into atlas.place_names (id,place_id,language,name,kind,translation_origin) values %s on conflict do nothing", dnames)
    ev(cur, "insert into atlas.place_geo_assessments (id,place_id,precision,basis,anchor_ref,lat,lon,method,verification) values %s on conflict (id) do nothing", assess)
    # settlement association for documented / forest places
    for d in docs:
        sp = docs_geo.get(d["doc_id"], {}).get("settlement_point")
        if sp in sett_pid: cur.execute("update atlas.places set settlement_place_id=%s where id=%s and settlement_place_id is distinct from %s", (sett_pid[sp], doc_pid[d["doc_id"]], sett_pid[sp]))
    for f in rcsv(OUT / "phase3/traditional_forests_inventory.csv"):
        pass
    st["documented_places"] = len(drows)
    # leads without coordinates from source records (not part of the 3,058 universe; kept separate)
    leads = []
    for m in rcsv(OUT / "internal/documented_places_missing_coordinates.csv"):
        if m["uid"] not in sr: continue
        pid = U("place", "NOCOORD:" + m["uid"]); cat = m["category"] if m["category"] in cats else "unclassified_documented_place"
        leads.append((pid, "nocoord-" + pid[:8], "NOCOORD:" + m["uid"], cat, None, None, m["settlement_stated"] or None, None, "no_coordinate_in_source: " + m["reason_no_coordinates"], "unknown", None, "documented_unlocated", m["source"], True, None, m["name"], None))
    ev(cur, "insert into atlas.places " + cols + " values %s " + upd, leads, tpl, 300)
    ev(cur, "insert into atlas.place_names (id,place_id,language,name,kind,translation_origin) values %s on conflict do nothing", [(U("name", l[2], "raw"), l[0], "hi" if HI.search(l[15] or "") else "en", l[15], "primary", "source") for l in leads if l[15]])
    ev(cur, "insert into atlas.place_source_records (place_id,source_record_id,match_method) values %s on conflict do nothing", [(l[0], sr[l[2][8:]], "single_source") for l in leads])
    st["source_leads_without_coordinates"] = len(leads)
    # ---------------- admin areas from Census
    areas = {}
    def area(level, key, nm, parent, **kw):
        i = U("admin", level, key)
        if i not in areas: areas[i] = (i, level, parent, nm, kw.get("code"), kw.get("osm"))
        return i
    for uid, r in recs.items():
        if r["source"] != "census2011": continue
        t = r.get("tags") or {}; stn = r.get("state") or "?"; dn = r.get("district") or "?"
        sa = area("state", stn, stn, None); da = area("district", stn + "|" + dn, dn, sa)
        sub = t.get("census_subdistrict_name") or (t.get("subdistrict") if isinstance(t, dict) else None)
        area("town" if (r.get("category_raw") or "") in ("town",) else "village", r["source_record_id"], r.get("name_en") or r.get("name_raw"), da, code=r["source_record_id"])
    ev(cur, "insert into atlas.admin_areas (id,level,parent_id,name_en,census_2011_code,osm_ref) values %s on conflict (id) do nothing",
       sorted(areas.values(), key=lambda a: {"state": 0, "district": 1}.get(a[1], 2)), "(%s,%s,%s,%s,%s,%s)", 1000)
    vi = rcsv(OUT / "internal/village_inventory.csv"); linked = 0
    for r in vi:
        mp = r["matched_osm_place"]
        if mp in sett_pid:
            code = f'{r["census_state_code"]}-{r["census_district_code"]}-{r["census_subdistrict_code"]}-{r["census_village_town_code"]}'
            cur.execute("update atlas.places set admin_area_id=%s where id=%s and admin_area_id is null", (U("admin", "town" if r["level"] == "town" else "village", code), sett_pid[mp])); linked += cur.rowcount
    st["admin_areas"] = len(areas)
    # ---------------- claims
    all_places = {}
    cur.execute("select canonical_code,id from atlas.places"); all_places = dict(cur.fetchall())
    claims = jl(R / "batch/claims_matched.jsonl")
    if hold_gaz: claims = [x for x in claims if not x["claim_id"].startswith("gaz_")]
    doc_of = {}
    for d in docs:
        for cid_ in d["claims"]: doc_of.setdefault(cid_, d["doc_id"])
    crow, unattached = [], 0
    for x in claims:
        t = x["match"].get("target"); pid = all_places.get(t) if t else None
        if not pid and x["claim_id"] in doc_of: pid = doc_pid.get(doc_of[x["claim_id"]])
        if not pid: unattached += 1
        sc = source_code_of(x["claim_id"]); cl = x["claim_class"] if x["claim_class"] in CLAIM_CLASSES else "other"
        if sc not in src:
            cur.execute("insert into atlas.data_sources (code,name,licence,redistribution_allowed,access_status) values (%s,%s,'unspecified','unknown','acquired') on conflict (code) do nothing returning id", (sc, sc)); cur.execute("select id from atlas.data_sources where code=%s", (sc,)); src[sc] = cur.fetchone()[0]
        crow.append((U("claim", x["claim_id"]), x["claim_id"], sc, str(src[sc]), x.get("loc"), x.get("leaf_or_pdf"), x.get("place_printed"), x.get("place_kind"), x.get("settlement"), cl, x["text"], x.get("quote"),
                     json.dumps(x.get("entities") or {}, ensure_ascii=False), x.get("conflict_note") or None, pid, x["match"].get("method"), json.dumps(x["match"], ensure_ascii=False)))
    crow = list({r[1]: r for r in crow}.values())
    ev(cur, "insert into atlas.claims (id,claim_id,source_code,source_id,loc,page_ref,place_printed,place_kind_printed,settlement_printed,claim_class,text,quote,entities,conflict_note,place_id,match_method,match_detail) values %s "
            "on conflict (claim_id) do update set place_id=excluded.place_id, match_method=excluded.match_method, match_detail=excluded.match_detail, text=excluded.text", crow, "(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s::jsonb)", 500)
    st["claims"] = len(crow); st["claims_unattached_to_a_place"] = unattached
    cur.execute("select claim_id,id from atlas.claims"); claim_uuid = dict(cur.fetchall())
    # ---------------- profiles
    import hashlib
    pid_of = lambda p: U("profile", p["target_id"], hashlib.sha1(json.dumps([p.get("short"), p.get("level_written")], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12])
    def tgt(t): return all_places.get(t) or doc_pid.get(t)
    prof, texts, pclaims, skipped = [], [], [], 0
    def add_profile(p, current):
        nonlocal skipped
        pid = tgt(p["target_id"])
        if not pid: skipped += 1; return None
        i = pid_of(p)
        prof.append((i, pid, (p.get("source_file") or "").split("_")[0] and ("batch" if "batch" not in (p.get("source_file") or "") else "batch"), LEVELS.get(p["level_written"], "unknown"), p["location_status"], p.get("narration_kind"),
                     json.dumps(p.get("citation_audit")), json.dumps(p.get("review_flags")), json.dumps(p.get("names"), ensure_ascii=False), json.dumps(p.get("conflicts_noted"), ensure_ascii=False), current, p.get("source_file")))
        cited = set()
        for sec in ("short", "spiritual", "historical", "narration", "narration_tts"):
            for lang, body in ((p.get(sec) or {}) if isinstance(p.get(sec), dict) else {}).items():
                if lang in ("en", "hi", "gu") and body:
                    texts.append((i, sec, lang, body, "source_en" if lang == "en" else "machine"))
                    if lang == "en" and sec != "narration_tts": cited |= set(re.findall(r"([a-z][a-z0-9_]*\d:\d+)", body))
        for cc in cited:
            if cc in claim_uuid: pclaims.append((i, claim_uuid[cc]))
        return i
    allp = jl(R / "profiles/profiles_all.jsonl")
    if hold_gaz: allp = [p for p in allp if not (p["target_id"].startswith("DOC-") and p["target_id"] in {d["doc_id"] for d in jl(R / "kb/documented_places.jsonl") if d.get("origin") == "gazetteer"})]
    for p in allp: add_profile(p, True)
    sup = jl(R / "profiles/profiles_superseded.jsonl") if (R / "profiles/profiles_superseded.jsonl").exists() else []
    cur_ids = {p["target_id"]: pid_of(p) for p in allp}
    n_cur = len(prof)
    for p in sup: add_profile(p, False)
    # sources of round: derive from the file path folder via source_file name only (batch/batch2/batch3 not stored in record)
    ev(cur, "insert into atlas.profiles (id,place_id,round,level_written,location_status,narration_kind,citation_audit,review_flags,names,conflicts_noted,is_current,created_at) values %s "
            "on conflict (id) do update set is_current=excluded.is_current, location_status=excluded.location_status",
       [(a, b, "merged", d, e, f, g, h, i2, j, k, now()) for a, b, c_, d, e, f, g, h, i2, j, k, l in prof], "(%s,%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s,%s)", 300)
    for p in sup:
        if p["target_id"] in cur_ids and tgt(p["target_id"]): cur.execute("update atlas.profiles set superseded_by=%s where id=%s and superseded_by is null", (cur_ids[p["target_id"]], pid_of(p)))
    ev(cur, "insert into atlas.profile_texts (profile_id,section,language,body,translation_origin) values %s on conflict (profile_id,section,language) do update set body=excluded.body", list({(t[0], t[1], t[2]): t for t in texts}.values()), page=500)
    ev(cur, "insert into atlas.profile_claims (profile_id,claim_id) values %s on conflict do nothing", list(set(pclaims)), page=1000)
    st["profiles_current"] = n_cur; st["profiles_superseded_history"] = len(prof) - n_cur; st["profiles_skipped_no_target_place"] = skipped
    # ---------------- scripture
    srec = rcsv(R / "batch/scripture/scripture_index.csv"); jcache = {}
    def payload(key):
        f, n = key.rsplit(":", 1); f = R / "batch/scripture" / f
        if f not in jcache: jcache[f] = jl(f) if f.exists() else []
        try: return jcache[f][int(n) - 1]
        except Exception: return None
    rr, sl = [], []
    for r in srec:
        lic = "CC-BY-NC-SA-4.0 (GRETIL transcription)" if r["work"].startswith("Bhagavata") else "CC-BY-SA-4.0 (Sanskrit Wikisource)"
        rr.append((U("scr", r["record"]), r["record"], r["work"], r["division"], r["chapter"], r["verses"], r["leela"], r["places_in_text"], r["later_tradition_names"], r["status"], json.dumps(payload(r["record"]) or r, ensure_ascii=False), lic))
        for nm in [x.strip() for x in r["places_in_text"].split(";") if x.strip()]:
            sl.append((U("scrlink", r["record"], "explicit", nm), U("scr", r["record"]), "explicit_in_text", nm, None, None, "name as printed in the text; not a location claim", "scripture_as_cited"))
    ev(cur, "insert into atlas.scripture_records (id,record_key,work,division,chapter,verses,leela,places_in_text,later_tradition_names,review_status,payload,source_licence) values %s on conflict (record_key) do update set payload=excluded.payload", rr, "(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s)", 100)
    for r in rcsv(R / "batch/scripture/scripture_place_links.csv"):
        sl.append((U("scrlink", r["record"], "later", r["later_tradition_name"]), U("scr", r["record"]), "later_tradition_identification", r["later_tradition_name"], all_places.get(r["canonical_id"]) if r["canonical_id"] else None, int(r["n_candidates"] or 0), r["review"], r["evidence_class"]))
    ev(cur, "insert into atlas.scripture_place_links (id,record_id,link_kind,name_as_printed,place_id,n_candidates,review,evidence_class) values %s on conflict (id) do nothing", sl)
    st["scripture_records"] = len(rr); st["scripture_place_links"] = len(sl)
    # ---------------- traditional inventories
    inv = []
    def add_inv(kind, lst, ordv, name, **kw):
        inv.append((U("inv", kind, lst, name, ordv), kind, lst, kw.get("source"), int(ordv) if str(ordv).isdigit() else None, name, kw.get("hi"), kw.get("alt"), kw.get("settlement"), kw.get("place"), kw.get("prec"), json.dumps(kw.get("evid") or {}, ensure_ascii=False), kw.get("conf"), kw.get("url"), kw.get("ret")))
    IV = R / "batch/inventories"
    for f, kind in (("vans_complete.csv", "van"), ("upvans_complete.csv", "upvan")):
        for r in rcsv(IV / f): add_inv(kind, r["list"], r["ordinal"], r["historical_name"], source=r["list_source"], hi=r["hindi_name"], alt=r["alternative_spellings"], settlement=r["modern_associated_settlement"], place=van_pid.get(r["historical_name"].lower()),
                                       prec=r["precision"], evid={"claims": r["all_claim_ids"], "resolution": r["resolution"], "verification": r["verification"], "lat": r["lat"], "lon": r["lon"]}, conf=r["resolution"])
    for r in rcsv(IV / "vans_upvans_sources_v2.csv"): add_inv("van" if "van" in r["list"].lower() and "upvan" not in r["list"].lower() else "upvan", r["list"], None, r["name"], url=r["source_url"], ret=r["retrieved"], evid={"notes": r["notes"]}, place=van_pid.get(r["name"].lower()))
    for r in rcsv(IV / "padav_inventory_v2.csv"): add_inv("route_point" if r["kind"] == "route_point" else "padav", "upbtvp_84kos_page", r["order"], r["name_as_printed"], hi=r["name_hi"], settlement=r["district"], url=r["source_url"], ret=r["retrieved"], conf=r["confidence"], evid={"evidence_class": r["evidence_class"], "notes": r["notes"], "kind": r["kind"]})
    for r in rcsv(IV / "padav_sthals_upbtvp_map_p187.csv"): add_inv("padav", "upbtvp_plan_p187", None, r["padav_label_on_map"], settlement=r["settlement_name"], prec=r["precision"], evid={"designation": r["designation"], "status": r["status"], "state": r["state_on_map"]}, conf="map_icon")
    for r in rcsv(IV / "traditional_halts.csv"): add_inv("halt", r["src"], None, r["place"], evid={"claim_id": r["claim_id"], "text": r["text"]})
    ev(cur, "insert into atlas.traditional_inventory (id,inventory,list_code,list_source,ordinal,name_as_printed,name_hi,alt_spellings,settlement_name,place_id,geo_precision,evidence,confidence,source_url,retrieved_on) values %s on conflict (id) do nothing", inv,
       "(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s)", 200)
    cur.execute("""update atlas.traditional_inventory i set place_id = m.pid from (
        select i2.id iid, (array_agg(distinct n.place_id))[1] pid, count(distinct n.place_id) c from atlas.traditional_inventory i2
        join atlas.place_names n on n.search_key = atlas.search_key(i2.name_as_printed) and length(n.search_key) >= 3
        join atlas.places p on p.id = n.place_id and p.merged_into is null where i2.place_id is null group by i2.id) m where i.id = m.iid and m.c = 1""")
    st["traditional_inventory_rows"] = len(set(i[0] for i in inv))
    # ---------------- media with attribution
    media = []
    for p in (OUT / "internal/media_assets.csv", OUT / "internal/media_assets_v2.csv"):
        for m in rcsv(p):
            pid = all_places.get(m["canonical_place_id"])
            if not pid: continue
            media.append((U("media", m["asset_id"]), pid, m["asset_id"], m["file"], m["source_url"], m["author"], m["licence"] or "unknown", m["licence_url"], m["attribution_text"], m["review_evidence"], m["file"], str(m["share_alike"]).lower() in ("true", "yes", "1"), m["modification"], m["people_flag"] if "people_flag" in m else None,
                          "approved" if "approved" in (m["status"] or "") else "pending", "metadata_only" if m["asset_id"].startswith("IMG2-") else "visual_and_metadata"))
    ev(cur, "insert into atlas.place_media (id,place_id,asset_code,storage_path,source_url,creator,licence,licence_url,attribution_text,identity_evidence,file_title,share_alike,modification_note,people_flag,moderation_status,identity_check) values %s on conflict (id) do update set identity_check=excluded.identity_check", media)
    st["media_assets"] = len(media)
    # ---------------- official visitor info (timings only where an official page was read)
    vis = json.load(open(R / "visitor/official_visitor_info_v2.json", encoding="utf-8")); res = {x["temple"]: x["candidate_id"] for x in json.load(open(R / "kb/identity_resolutions.json", encoding="utf-8"))["resolutions"]}
    tv = []
    for r in vis["records"]:
        cid_ = r.get("candidate_id") or res.get(r["temple"]); pid = all_places.get(cid_) if cid_ else None
        if not pid or not r.get("timings"): continue
        tv.append((U("timing", r["temple"]), pid, json.dumps(r["timings"], ensure_ascii=False), r.get("timings_page_url") or r.get("page_url"), r.get("retrieved_date"), r.get("verification_status"), json.dumps({k: r.get(k2) for k, k2 in (("phone", "contact_phone"), ("email", "contact_email"), ("address", "contact_address"), ("website", "website")) if r.get(k2)}, ensure_ascii=False), r["temple"], r.get("timings_notes")))
    ev(cur, "insert into atlas.temple_timings (id,place_id,darshan,source_url,retrieved_on,verification_status,contact,record_code,notes) values %s on conflict (id) do update set darshan=excluded.darshan, contact=excluded.contact, source_url=excluded.source_url, verification_status=excluded.verification_status, notes=excluded.notes", tv)
    st["temple_timings_official"] = len(tv)
    # ---------------- corrections log + relationships
    cl = [json.loads(l) for l in open(OUT / "internal/corrections/changes.jsonl", encoding="utf-8") if l.strip()]
    ev(cur, "insert into atlas.correction_log (id,correction_id,correction_type,targets,action,evidence,decided_by,status,confidence,payload) values %s on conflict (correction_id) do update set status=excluded.status, payload=excluded.payload",
       [(U("corr", x["id"]), x["id"], x["type"], x["targets"], x.get("action"), x.get("evidence"), x.get("decided_by"), x["status"], x.get("confidence"), json.dumps(x, ensure_ascii=False)) for x in cl], "(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)")
    rel = []
    for x in cl:
        if x["type"] == "relation_proximity_only" and x["status"] == "applied":
            a, b = (all_places.get(t) for t in x["targets"][:2])
            if a and b: rel += [(a, b, "near"), (b, a, "near")]
    for d in docs:
        sp = docs_geo.get(d["doc_id"], {}).get("settlement_point")
        if sp in sett_pid: rel.append((doc_pid[d["doc_id"]], sett_pid[sp], "associated_with"))
    ev(cur, "insert into atlas.place_relationships (from_place_id,to_place_id,relation) values %s on conflict do nothing", rel)
    # ---------------- parikrama route (real OSM geometry only)
    gp = OUT / "osm_govardhan_parikrama_route.geojson"
    if gp.exists():
        ft = json.load(open(gp, encoding="utf-8")); rid = U("sr", "osm:relation/4745103")
        cur.execute("insert into atlas.source_records (id,source_id,source_record_id,source_url,retrieved_at,payload,geom) values (%s,%s,'relation/4745103','https://www.openstreetmap.org/relation/4745103',now(),%s,st_setsrid(st_geomfromgeojson(%s),4326)) on conflict (id) do nothing",
                    (rid, str(src["osm"]), json.dumps(ft["properties"]), json.dumps(ft["geometry"])))
        cur.execute("insert into atlas.parikrama_routes (id,code,name_en,geom,geometry_source_record_id,length_m) values (%s,'govardhan-osm','Govardhan Parikrama (OSM relation 4745103)',st_setsrid(st_geomfromgeojson(%s),4326),%s,%s) on conflict (code) do nothing",
                    (U("route", "govardhan-osm"), json.dumps(ft["geometry"]), rid, ft["properties"].get("length_m_computed")))
    c.commit()
    # ---------------- reconcile counts inside the DB
    q = lambda s: (cur.execute(s), cur.fetchone()[0])[1]
    st["db"] = {"places_total": q("select count(*) from atlas.places"), "canonical_located": q("select count(*) from atlas.places where place_kind='located' and merged_into is null"),
                "duplicates_merged_into": q("select count(*) from atlas.places where merged_into is not null"), "documented_unlocated_doc": q("select count(*) from atlas.places where canonical_code like 'DOC-%'"),
                "source_records": q("select count(*) from atlas.source_records"), "claims": q("select count(*) from atlas.claims"), "profiles_current": q("select count(*) from atlas.profiles where is_current"),
                "profile_texts": q("select count(*) from atlas.profile_texts"), "place_names": q("select count(*) from atlas.place_names")}
    c.close(); return st

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--rebuild", action="store_true"); ap.add_argument("--db", default="braj_atlas_local"); ap.add_argument("--hold-gazetteer", action="store_true")
    a = ap.parse_args(); print(json.dumps(run(a.db, a.rebuild, a.hold_gazetteer), indent=1, ensure_ascii=False))
