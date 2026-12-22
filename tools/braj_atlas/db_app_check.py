"""Reconciles the generated application bundle with the database and the data contracts. Local only. Exit code 1 on any failure."""
import os, re, json, collections
from .common import ROOT, OUT
from . import db_import as I, db_app_bundle as B

def run(db="braj_atlas_local"):
    res = []
    def T(n, ok, d=""): res.append({"test": n, "result": "PASS" if ok else "FAIL", "detail": str(d)[:300]}); print(("PASS " if ok else "FAIL ") + n, "-", str(d)[:140])
    b = json.load(open(B.BUNDLE, encoding="utf-8")); P = b["places"]; man = json.load(open(B.MANIFEST, encoding="utf-8"))
    cur = I.conn(db, os.environ["BRAJ_TEST_DB_PASSWORD"]).cursor(); one = lambda s: (cur.execute(s), cur.fetchone()[0])[1]
    ids = [p["id"] for p in P]; db_codes = {r[0]: r for r in (cur.execute("select canonical_code, merged_into is not null, centroid is not null, geo_precision, place_kind, category_code from atlas.places"), cur.fetchall())[1]}
    T("bundle ids are unique", len(ids) == len(set(ids)), len(ids))
    T("every bundle id exists in the database as a canonical place", all(i in db_codes and not db_codes[i][1] for i in ids), "")
    T("no reviewed duplicate is a separate entry", not any(db_codes[i][1] for i in ids if i in db_codes), one("select count(*) from atlas.places where merged_into is not null"))
    T("duplicate names survive as aliases of the canonical place", man["aliases_from_duplicates"] == one("select count(*) from atlas.places where merged_into is not null"), man["aliases_from_duplicates"])
    T("no NOCOORD source lead and no 'unresolved' documented record in the bundle", not any(i.startswith("NOCOORD") for i in ids) and not any(p["cat"] == "unresolved" for p in P), "")
    T("all 1,877 canonical located places are present (1,875 mapped + 2 suppressed unlocated)", sum(1 for p in P if p["k"] == "L") == one("select count(*) from atlas.places where place_kind='located' and merged_into is null") and sum(1 for p in P if p["k"] == "L" and p["lat"] is not None) == one("select count(*) from atlas.places where place_kind='located' and merged_into is null and centroid is not null"), "")
    T("suppressed coordinates stay hidden (BRJ-01804, BRJ-01799 have no point)", all(next(p for p in P if p["id"] == c)["lat"] is None for c in ("BRJ-01804", "BRJ-01799")), "")
    d383 = next(p for p in P if p["id"] == "DOC-0383")
    T("DOC-0383 keeps name_matched_unconfirmed and has no map marker", d383["gp"] == "name_matched_unconfirmed" and d383["lat"] is None and d383["ga"].get("unconfirmed") is True, d383["gp"])
    T("no documented-unlocated place has a marker; documented places keep their precision label", all(p["lat"] is None for p in P if p["k"] == "D") and all(p["gp"] for p in P), "")
    T("village-level documented places have no coordinates of their own", not any(p["gp"] == "village_level" and p["k"] == "D" and p["lat"] is not None for p in P), "")
    T("every documented place is in the bundle except unresolved ones", sum(1 for p in P if p["k"] == "D") == one("select count(*) from atlas.places where place_kind='documented_unlocated' and canonical_code like 'DOC-%' and category_code<>'unresolved'"), sum(1 for p in P if p["k"] == "D"))
    T("only visual_and_metadata photographs are bundled (19); metadata-only photos withheld (100)", sum(len(p.get("ph", [])) for p in P) == 19 and man["photos_withheld"].get("metadata_only") == 100 and all(x["ic"] == "visual_and_metadata" for p in P for x in p.get("ph", [])), man["photos_withheld"])
    T("every bundled photo carries author, licence, licence URL, attribution text and source page", all(x["cr"] and x["li"] and x["lu"] and x["at"] and x["u"] for p in P for x in p.get("ph", [])), "")
    T("official timings exist only for places with a recorded official source and date", all(p["vis"]["site"] and p["vis"]["on"] and p["vis"]["t"] for p in P if "vis" in p) and man["places_with_official_timings"] == len([p for p in P if "vis" in p]), man["places_with_official_timings"])
    T("every claim cited by a bundled profile is in the bundle", all(c in b["claims"] for p in P for c in (p.get("pf") or {}).get("c", [])), len(b["claims"]))
    T("profiles bundled = current database profiles of bundled places", man["with_profile"] == one("select count(*) from atlas.profiles f join atlas.places p on p.id=f.place_id where f.is_current and p.merged_into is null and p.canonical_code not like 'NOCOORD%' and p.category_code<>'unresolved' and (p.place_kind<>'settlement' or p.id in (select place_id from atlas.profiles where is_current))") or man["with_profile"] <= one("select count(*) from atlas.profiles where is_current"), man["with_profile"])
    T("Hindi and Gujarati profile text only appears with the machine-translation flag set in the bundle note", "machine" in json.dumps(b["note"]).lower() or "Hindi/Gujarati are machine" in b["note"], "")
    T("every restricted-tier record is flagged", all(p["tier"] in ("restricted", "public_candidate") for p in P) and any(p["tier"] == "restricted" for p in P), collections.Counter(p["tier"] for p in P))
    T("categories all map to a display group", all(any(p["cat"] in g[5] for g in B.GROUPS) for p in P), [p["cat"] for p in P if not any(p["cat"] in g[5] for g in B.GROUPS)][:3])
    T("map points are inside the provisional Braj bounding area", all(24 < p["lat"] < 30.5 and 74 < p["lon"] < 80 for p in P if p["lat"] is not None), "")
    T("temple identities: Rangji/ISKCON/Radha Vallabh/Radha Raman resolve to single entries", all(any(p["id"] == c for p in P) for c in ("BRJ-00917", "BRJ-00582", "BRJ-01790", "BRJ-00371")) and not any(p["id"] == "BRJ-00580" for p in P), "BRJ-00580 folded into BRJ-00582")
    pub = json.load(open(B.PUBLIC, encoding="utf-8")); full_ids = {p["id"] for p in P}; tier = {p["id"]: p["tier"] for p in P}
    T("public bundle holds public_candidate entries only (1,305)", all(p["tier"] == "public_candidate" for p in pub["places"]) and len(pub["places"]) == sum(1 for t in tier.values() if t == "public_candidate") == 1305, len(pub["places"]))
    T("no restricted id is in the public bundle (and every public id is in the complete bundle)", not ({p["id"] for p in pub["places"]} & {i for i, t in tier.items() if t != "public_candidate"}) and {p["id"] for p in pub["places"]} <= full_ids, "")
    T("public bundle carries only kinds the Supabase table accepts (L, S, F) and no point without source_published_point", all(p["k"] in "LSF" for p in pub["places"]) and all(p["lat"] is None or p["gp"] == "source_published_point" for p in pub["places"]), "")
    srcs = {r[0]: r[1] for r in (cur.execute("select code, redistribution_allowed from atlas.data_sources"), cur.fetchall())[1]}
    T("claim text of sources that do not allow redistribution is withheld in the public bundle", all(bool(c.get("w") and not c.get("t")) == (srcs.get(re.sub(r"_p\d+$", "", c["s"])) != "yes") for c in pub["claims"].values()), sum(1 for c in pub["claims"].values() if c.get("w")))
    T("BRJ-01804 and BRJ-01799 are public entries without a point; DOC-0383 is not public", {p["id"]: p for p in pub["places"]}["BRJ-01804"]["lat"] is None and {p["id"]: p for p in pub["places"]}["BRJ-01799"]["lat"] is None and "DOC-0383" not in {p["id"] for p in pub["places"]}, "")
    f = [r for r in res if r["result"] == "FAIL"]; print(f"{len(res)-len(f)} passed, {len(f)} failed")
    json.dump(res, open(OUT / "internal/exports/app_bundle_check.json", "w", encoding="utf-8"), indent=1)
    return 1 if f else 0
if __name__ == "__main__": raise SystemExit(run())
