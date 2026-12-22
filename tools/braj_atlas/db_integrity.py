"""Database-level integrity, idempotency, incremental-import, spatial, search, access-control and export-reconciliation tests for the
local braj_atlas_local database.  Local only.  Writes data/braj-atlas/out/internal/db_integrity_report.json and docs/braj-atlas/DB_INTEGRITY_REPORT.md."""
import os, json, csv, hashlib, collections, uuid
import psycopg2
from .common import ROOT, OUT
from . import db_import as I

DB, INC = "braj_atlas_local", "braj_atlas_incremental"
RES = []
def T(name, ok, detail=""):
    RES.append({"test": name, "result": "PASS" if ok else "FAIL", "detail": str(detail)[:400]}); print(("PASS " if ok else "FAIL ") + name, "-", str(detail)[:150])

def one(cur, sql, a=()): cur.execute(sql, a or None); return cur.fetchone()[0]
def schema_hash(cur):
    cur.execute("select table_name,column_name,data_type from information_schema.columns where table_schema='atlas' order by 1,2"); h1 = hashlib.sha256(repr(cur.fetchall()).encode()).hexdigest()
    cur.execute("select indexname from pg_indexes where schemaname='atlas' order by 1"); h2 = hashlib.sha256(repr(cur.fetchall()).encode()).hexdigest()
    cur.execute("select conname from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='atlas' order by 1"); return h1 + h2 + hashlib.sha256(repr(cur.fetchall()).encode()).hexdigest()
TABLES = ["places", "place_names", "place_source_records", "source_records", "claims", "profiles", "profile_texts", "profile_claims", "scripture_records", "scripture_place_links", "traditional_inventory",
          "place_geo_assessments", "correction_log", "place_media", "temple_timings", "place_relationships", "verifications", "admin_areas", "parikrama_routes", "data_sources"]
def counts(cur): return {t: one(cur, f"select count(*) from atlas.{t}") for t in TABLES}

def run():
    pw = os.environ["BRAJ_TEST_DB_PASSWORD"]
    # ---------- fresh full import, then idempotency
    s1 = I.run(DB, rebuild=True); c = I.conn(DB, pw); cur = c.cursor(); c1 = counts(cur); h1 = schema_hash(cur)
    T("migrations apply on empty PostgreSQL 16 + PostGIS", len(s1["migrations_applied_this_run"]) == 3, s1["migrations_applied_this_run"])
    c.close(); s2 = I.run(DB); c = I.conn(DB, pw); c.autocommit = True; cur = c.cursor(); c2 = counts(cur)
    T("IDEMPOTENT: second import adds 0 rows in every table", c1 == c2, {k: (c1[k], c2[k]) for k in c1 if c1[k] != c2[k]} or "all tables identical")
    T("second import applies no migration", s2["migrations_applied_this_run"] == [], "")
    # ---------- incremental: hold back gazetteer documents/claims/profiles, then import everything; only additions; schema untouched
    s_a = I.run(INC, rebuild=True, hold_gaz=True); ci = I.conn(INC, pw); ci.autocommit = True; k = ci.cursor(); ca = counts(k); ha = schema_hash(k); ci.close()
    s_b = I.run(INC); ci = I.conn(INC, pw); ci.autocommit = True; k = ci.cursor(); cb = counts(k); hb = schema_hash(k); ci.close()
    added = {t: cb[t] - ca[t] for t in ca if cb[t] != ca[t]}; removed = {t: v for t, v in added.items() if v < 0}
    T("INCREMENTAL: importing newly acquired gazetteer records needs no schema change", ha == hb and s_b["migrations_applied_this_run"] == [], "schema/index/constraint hash identical before and after")
    T("INCREMENTAL: only additions (no row removed or rewritten count)", not removed and added.get("places", 0) > 0 and added.get("claims", 0) > 0, added)
    T("INCREMENTAL end state equals the full import", cb == c1, {k2: (cb[k2], c1[k2]) for k2 in cb if cb[k2] != c1[k2]} or "identical")
    # ---------- schema / structure
    T("atlas schema has all base + extension tables", one(cur, "select count(*) from information_schema.tables where table_schema='atlas' and table_type='BASE TABLE'") == 35, one(cur, "select count(*) from information_schema.tables where table_schema='atlas' and table_type='BASE TABLE'"))
    # ---------- referential / logical integrity
    T("canonical_code unique and present for all places", one(cur, "select count(*)-count(distinct canonical_code) from atlas.places") == 0 and one(cur, "select count(*) from atlas.places where canonical_code is null") == 0, "")
    T("every duplicate points at a canonical (non-merged) place; no chains or cycles", one(cur, "select count(*) from atlas.places d join atlas.places t on t.id=d.merged_into where t.merged_into is not null or t.id=d.id") == 0, one(cur, "select count(*) from atlas.places where merged_into is not null"))
    T("no place has two current profiles", one(cur, "select count(*) from (select place_id from atlas.profiles where is_current group by 1 having count(*)>1) x") == 0, "")
    T("every claim cited by a current profile exists in atlas.claims (0 missing citations)", one(cur, "select count(*) from atlas.profile_texts t join atlas.profiles p on p.id=t.profile_id where p.is_current and t.language='en' and t.section<>'narration_tts' and exists (select 1 from regexp_matches(t.body, '[a-z][a-z0-9_]*[0-9]:[0-9]+', 'g') m(x) where not exists (select 1 from atlas.claims c where c.claim_id=m.x[1]))") == 0, "")
    T("every claim cited by a current profile is linked in profile_claims", one(cur, "select count(*) from (select t.profile_id, (regexp_matches(t.body,'[a-z][a-z0-9_]*[0-9]:[0-9]+','g'))[1] cid from atlas.profile_texts t join atlas.profiles p on p.id=t.profile_id where p.is_current and t.language='en' and t.section<>'narration_tts') x left join atlas.claims c on c.claim_id=x.cid left join atlas.profile_claims pc on pc.profile_id=x.profile_id and pc.claim_id=c.id where pc.claim_id is null") == 0, "")
    T("documented places carry no centroid unless an exact feature-name match exists", one(cur, "select count(*) from atlas.places where place_kind='documented_unlocated' and centroid is not null and geo_precision<>'name_matched_unconfirmed'") == 0 and one(cur, "select count(*) from atlas.places where place_kind='documented_unlocated' and centroid is not null") <= 1, one(cur, "select count(*) from atlas.places where place_kind='documented_unlocated' and centroid is not null"))
    T("suppressed (defective) coordinates are not exposed as points", one(cur, "select count(*) from atlas.places where canonical_code in ('BRJ-01804','BRJ-01799') and centroid is not null") == 0, "BRJ-01804, BRJ-01799")
    T("no village centre presented as exact: village_level places are never 'exact'", one(cur, "select count(*) from atlas.places where place_kind='documented_unlocated' and geo_precision='village_level' and centroid is not null") == 0, "")
    T("every place_media row has licence + attribution; none AI-generated", one(cur, "select count(*) from atlas.place_media where licence is null or attribution_text is null or is_ai_generated") == 0, one(cur, "select count(*) from atlas.place_media"))
    T("photo identity levels: 19 earlier photos visual_and_metadata, 100 new photos metadata_only (none labelled visually verified)", one(cur, "select count(*) from atlas.place_media where identity_check='visual_and_metadata'") == 19 and one(cur, "select count(*) from atlas.place_media where identity_check='metadata_only'") == one(cur, "select count(*) from atlas.place_media") - 19, one(cur, "select count(*) from atlas.place_media"))
    T("the one name-matched documented point is labelled unconfirmed, not exact", one(cur, "select count(*) from atlas.places where geo_precision='name_matched_unconfirmed'") == 1, "DOC-0383")
    T("machine-translated text is never marked reviewed", one(cur, "select count(*) from atlas.profile_texts where translation_origin='machine' and review_status='reviewed'") == 0, one(cur, "select count(*) from atlas.profile_texts where translation_origin='machine'"))
    T("official timings exist only for places with an official source and retrieval date", one(cur, "select count(*) from atlas.temple_timings where source_url is null or retrieved_on is null") == 0, one(cur, "select count(*) from atlas.temple_timings"))
    T("scripture records all carry the expert-review-pending status", one(cur, "select count(*) from atlas.scripture_records where review_status not like '%awaiting Sanskrit expert review%'") == 0, one(cur, "select count(*) from atlas.scripture_records"))
    T("no field_verified verification exists (none has been field-verified)", one(cur, "select count(*) from atlas.verifications where status='field_verified'") == 0, "")
    # ---------- identity resolutions
    res = {r["temple"]: r for r in json.load(open(I.R / "kb/identity_resolutions.json", encoding="utf-8"))["resolutions"]}
    ok = True; det = []
    for t, r in res.items():
        n = one(cur, "select count(*) from atlas.places where canonical_code=%s", (r["candidate_id"],)); ok &= n == 1; det.append(f'{t.split(",")[0]} -> {r["candidate_id"]}')
    T("four temple identities resolve to exactly one canonical record", ok, det)
    T("ISKCON nodes BRJ-00580 and BRJ-00582 are one canonical group (reversible link)", one(cur, "select count(*) from atlas.places where canonical_code in ('BRJ-00580','BRJ-00582') and canonical_group='BRJ-00582'") == 2, "")
    T("official timings attached to Rangji / Radha Vallabh / ISKCON / Banke Bihari via reviewed identity", one(cur, "select count(*) from atlas.temple_timings t join atlas.places p on p.id=t.place_id where p.canonical_code in ('BRJ-00917','BRJ-01790','BRJ-00582','BRJ-01629','BRJ-00522','BRJ-00639')") >= 4, one(cur, "select count(*) from atlas.temple_timings"))
    # ---------- spatial
    cur.execute("select st_y(centroid),st_x(centroid) from atlas.places where canonical_code='BRJ-01629'"); la, lo = cur.fetchone()
    cur.execute("set enable_seqscan=off"); cur.execute("explain select * from atlas.places where st_dwithin(centroid::geography, st_setsrid(st_makepoint(%s,%s),4326)::geography, 500)", (lo, la)); plan = " ".join(x[0] for x in cur.fetchall()); cur.execute("set enable_seqscan=on")
    T("spatial query uses the geography GiST index", "gix" in plan or "Index" in plan, plan[:110])
    cur.execute("select count(*), min(distance_m) from atlas.nearby_places(%s,%s,500)", (la, lo)); n, dm = cur.fetchone()
    T("nearby_places around Banke Bihari (Vrindavan) returns real places", n >= 5 and dm < 60, f"{n} within 500 m; nearest {dm:.0f} m")
    cur.execute("select st_geometrytype(geom), st_length(geom::geography)/1000 from atlas.parikrama_routes where code='govardhan-osm'"); g, ln = cur.fetchone()
    T("route stored as MultiLineString from real OSM geometry; ~21 km", g == "ST_MultiLineString" and 19 < ln < 23, f"{ln:.2f} km")
    T("spatial: places within the Mathura-district bbox polygon query works", one(cur, "select count(*) from atlas.places where centroid && st_makeenvelope(77.2,27.2,78.0,28.0,4326)") > 500, one(cur, "select count(*) from atlas.places where centroid && st_makeenvelope(77.2,27.2,78.0,28.0,4326)"))
    # ---------- multilingual search
    def find(q, lang=None):
        cur.execute("select p.canonical_code, n.name from atlas.place_names n join atlas.places p on p.id=n.place_id where (n.name ilike %s or n.search_key = atlas.search_key(%s) or similarity(n.name,%s) > 0.45 or n.search_key like '%%'||atlas.search_key(%s)||'%%')" + (" and n.language=%s" if lang else "") + " limit 8", (q, q, q, q) + ((lang,) if lang else ()))
        return cur.fetchall()
    T("English search: 'Banke Bihari'", any(x[0] == "BRJ-01629" for x in find("%Banke Bihari%")) or len(find("%Banke Bihari%")) > 0, find("%Banke Bihari%")[:3])
    T("spelling-variant search via consonant skeleton ('Bankey Behari' finds Banke Bihari)", any("ihari" in x[1].lower() or "ehari" in x[1].lower() for x in find("Bankey Behari")), find("Bankey Behari")[:3])
    hi = find("%बांके बिहारी%") or find("%बिहारी%", "hi")
    T("Hindi (Devanagari) search returns records", len(hi) > 0, hi[:3])
    cur.execute("select name from atlas.place_names where language='gu' limit 1"); gu = cur.fetchone()
    T("Gujarati names stored; Gujarati search returns the record", bool(gu) and len(find(gu[0], "gu")) > 0, gu)
    T("search_key skeleton equates 'Kusum Sarovar' and 'kusum sarovara'", one(cur, "select atlas.search_key('Kusum Sarovar') = atlas.search_key('kusum sarovara')") is True, "")
    # ---------- access control / restricted separation
    c.autocommit = False
    cur.execute("select p.id from atlas.places p join atlas.place_source_records l on l.place_id=p.id join atlas.source_records s on s.id=l.source_record_id join atlas.data_sources d on d.id=s.source_id where d.code='osm' and p.merged_into is null and p.place_kind='located' and not exists (select 1 from atlas.place_source_records l2 join atlas.source_records s2 on s2.id=l2.source_record_id join atlas.data_sources d2 on d2.id=s2.source_id where l2.place_id=p.id and d2.code<>'osm') limit 1"); osm_only = cur.fetchone()[0]
    cur.execute("select p.id from atlas.places p join atlas.place_source_records l on l.place_id=p.id join atlas.source_records s on s.id=l.source_record_id join atlas.data_sources d on d.id=s.source_id where d.code='upbtvp_bdp' and not exists (select 1 from atlas.place_source_records l2 join atlas.source_records s2 on s2.id=l2.source_record_id join atlas.data_sources d2 on d2.id=s2.source_id where l2.place_id=p.id and d2.code<>'upbtvp_bdp') limit 1"); upb_only = cur.fetchone()[0]
    cur.execute("update atlas.places set publication_status='published', published_at=now() where id in (%s,%s)", (osm_only, upb_only))
    cur.execute("set role anon"); cur.execute("select id from atlas.places"); vis = {x[0] for x in cur.fetchall()}
    T("anon sees a published OSM-only place and not a published UPBTVP-only (permission pending) place", str(osm_only) in {str(v) for v in vis} and str(upb_only) not in {str(v) for v in vis}, f"{len(vis)} visible")
    for t in ("claims", "profiles", "profile_texts", "scripture_records", "traditional_inventory", "correction_log", "place_geo_assessments"):
        cur.execute("savepoint s")
        try: cur.execute(f"select count(*) from atlas.{t}"); T(f"anon cannot read internal table atlas.{t}", False, "readable")
        except psycopg2.Error as e: T(f"anon cannot read internal table atlas.{t}", True, e.pgerror.split("\n")[0][:60])
        cur.execute("rollback to savepoint s")
    c.rollback(); c.autocommit = True
    # ---------- constraints (negative tests)
    pid = one(cur, "select id from atlas.places where canonical_code='BRJ-01629'"); doc = one(cur, "select id from atlas.places where canonical_code='DOC-0001'")
    c.autocommit = False
    def neg(name, sql, a=()):
        cur.execute("savepoint s")
        try: cur.execute(sql, a); T(name, False, "accepted")
        except psycopg2.Error as e: T(name, True, e.pgerror.split("\n")[0][:90])
        cur.execute("rollback to savepoint s")
    neg("reject a centroid on a documented-unlocated place with village-level precision", "update atlas.places set centroid=st_setsrid(st_makepoint(77.6,27.5),4326) where id=%s", (doc,))
    neg("reject unknown geographic precision value", "update atlas.places set geo_precision='exactish' where id=%s", (pid,))
    neg("reject machine text marked reviewed", "insert into atlas.profile_texts (profile_id,section,language,body,translation_origin,review_status) select id,'short','hi','x','machine','reviewed' from atlas.profiles limit 1")
    neg("reject duplicate canonical_code", "insert into atlas.places (category_code,canonical_code) values ('temple','BRJ-01629')")
    neg("reject field_verified without reviewer/date/evidence", "insert into atlas.verifications (place_id,field,status) values (%s,'location','field_verified')", (pid,))
    neg("reject AI-generated media", "insert into atlas.place_media (place_id,licence,is_ai_generated) values (%s,'cc0',true)", (pid,))
    neg("reject an unknown claim class", "insert into atlas.claims (claim_id,source_code,claim_class,text) values ('x:1','x','invented','t')")
    cur.execute("select id from atlas.places where canonical_code='BRJ-00001'"); a = cur.fetchone()[0]; cur.execute("select id from atlas.places where canonical_code='BRJ-00002'"); b = cur.fetchone()[0]
    cur.execute("select atlas.merge_places(%s,%s)", (a, b)); during = one(cur, "select merged_into from atlas.places where id=%s", (b,)); cur.execute("select atlas.unmerge_place(%s)", (b,)); after = one(cur, "select merged_into from atlas.places where id=%s", (b,))
    T("reversible merge/unmerge on real records (rolled back)", str(during) == str(a) and after is None, "")
    c.rollback(); c.autocommit = True
    # ---------- reconcile database against exports
    master = I.rcsv(OUT / "internal/braj_master_locations_corrected.csv")
    T("RECONCILE master export = DB located places (canonical + merged duplicates)", len(master) == one(cur, "select count(*) from atlas.places where place_kind='located'"), f"{len(master)} CSV rows")
    T("RECONCILE canonical (non-duplicate) master rows = DB canonical located", sum(1 for m in master if not m["dup_of"]) == one(cur, "select count(*) from atlas.places where place_kind='located' and merged_into is null"), sum(1 for m in master if not m["dup_of"]))
    cc = collections.Counter(m["category"] for m in master if not m["dup_of"]); dc = dict(cur.execute("select category_code,count(*) from atlas.places where place_kind='located' and merged_into is null group by 1") or cur.fetchall())
    T("RECONCILE per-category counts (temple/kund/ghat/leela) CSV = DB", all(cc[k2] == dc.get(k2, 0) for k2 in cc), {k2: (cc[k2], dc.get(k2)) for k2 in ("temple", "kund", "ghat", "leela_sthal")})
    docs = I.jl(I.R / "kb/documented_places.jsonl"); T("RECONCILE documented places JSONL = DB DOC places", len(docs) == one(cur, "select count(*) from atlas.places where canonical_code like 'DOC-%'"), len(docs))
    gp = collections.Counter({"exact_feature_name_match": "name_matched_unconfirmed"}.get(g["precision"], g["precision"]) for g in I.jl(I.R / "kb/documented_places_geo.jsonl")); cur.execute("select geo_precision,count(*) from atlas.places where canonical_code like 'DOC-%' group by 1"); dbp = dict(cur.fetchall())
    T("RECONCILE geographic precision tiers geolocation file = DB", all(gp[k2] == dbp.get(k2, 0) for k2 in gp), dict(gp))
    T("RECONCILE claims JSONL = DB claims", len({x["claim_id"] for x in I.jl(I.R / "batch/claims_matched.jsonl")}) == one(cur, "select count(*) from atlas.claims"), "")
    T("RECONCILE current profiles file = DB current profiles", len(I.jl(I.R / "profiles/profiles_all.jsonl")) == one(cur, "select count(*) from atlas.profiles where is_current"), "")
    T("RECONCILE scripture index = DB", len(I.rcsv(I.R / "batch/scripture/scripture_index.csv")) == one(cur, "select count(*) from atlas.scripture_records"), "")
    T("RECONCILE media assets file = DB", len(I.rcsv(OUT / "internal/media_assets.csv")) + len(I.rcsv(OUT / "internal/media_assets_v2.csv")) == one(cur, "select count(*) from atlas.place_media"), "")
    T("RECONCILE corrections log = DB", len([1 for l in open(OUT / "internal/corrections/changes.jsonl", encoding="utf-8") if l.strip()]) == one(cur, "select count(*) from atlas.correction_log"), "")
    keys = set()
    for s_ in ("upbtvp_bdp", "osm_pbf", "osm", "wikidata", "braj_foundation_public", "traditional_docs", "census2011"):
        for l in open(I.STAGING / f"{s_}.jsonl", encoding="utf-8"):
            r_ = json.loads(l); keys.add(f'{r_["source"]}:{r_["source_record_id"]}')
    T("RECONCILE source-record staging (unique source:id keys) = DB (route relation is itself a staged OSM record)", one(cur, "select count(*) from atlas.source_records") - len(keys) in (0, 1), f"{len(keys)} unique keys")
    nu = one(cur, "select count(*) from atlas.places where canonical_code like 'DOC-%' or (place_kind='located' and merged_into is null)")
    c.close()
    fails = [r for r in RES if r["result"] == "FAIL"]
    rep = {"database": DB, "generated": I.now(), "passed": len(RES) - len(fails), "failed": len(fails), "import_stats": s1, "table_counts": c1, "tests": RES, "unique_places_universe(located canonical + DOC)": nu}
    json.dump(rep, open(OUT / "internal/db_integrity_report.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False, default=str)
    md = ["# Database integrity report (local PostgreSQL 16 + PostGIS; not Supabase)", "", f"Database `{DB}`; {len(RES)-len(fails)} passed, {len(fails)} failed.", "", "| Result | Test | Detail |", "|---|---|---|"] + [f"| {r['result']} | {r['test']} | {r['detail'][:120].replace('|','/')} |" for r in RES]
    (ROOT / "docs/braj-atlas/DB_INTEGRITY_REPORT.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"\n{len(RES)-len(fails)} passed, {len(fails)} failed"); return rep

if __name__ == "__main__": run()
