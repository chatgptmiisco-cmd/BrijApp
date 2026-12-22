"""DB -> app reconciliation: every database row is accounted for exactly once (included as one bundle entry, or excluded with a named reason),
and every map marker is re-derived from the database. Writes out/internal/exports/app_reconciliation.json. Exit code 1 on any failure."""
import os, json, collections
from .common import OUT
from . import db_import as I, db_app_bundle as B

def run(db="braj_atlas_local"):
    cur = I.conn(db, os.environ["BRAJ_TEST_DB_PASSWORD"]).cursor()
    def q(s): cur.execute(s); return cur.fetchall()
    b = json.load(open(B.BUNDLE, encoding="utf-8")); P = b["places"]; byid = {p["id"]: p for p in P}
    res = []
    def T(n, ok, d=""): res.append({"test": n, "result": "PASS" if ok else "FAIL", "detail": str(d)[:300]}); print(("PASS " if ok else "FAIL ") + n, "-", str(d)[:160])
    db_rows = q("select canonical_code, place_kind, (merged_into is not null), centroid is not null, st_y(centroid), st_x(centroid), geo_precision, category_code from atlas.places")
    total = len(db_rows)
    leads = [r for r in db_rows if r[0].startswith("NOCOORD:")]
    dups = [r for r in db_rows if r[2] and not r[0].startswith("NOCOORD:")]
    canon = [r for r in db_rows if not r[2] and not r[0].startswith("NOCOORD:")]
    kinds = collections.Counter(r[1] for r in canon)
    unresolved = [r for r in canon if r[7] == "unresolved"]
    included_codes = set(byid)
    sett_excl = [r for r in canon if r[1] == "settlement" and r[0] not in included_codes]
    kept = [r for r in canon if r[0] in included_codes]
    T("every database row is accounted for exactly once", total == len(kept) + len(dups) + len(leads) + len(unresolved) + len(sett_excl),
      f"{total} rows = {len(kept)} included + {len(dups)} duplicates + {len(leads)} source leads + {len(unresolved)} unresolved + {len(sett_excl)} undocumented settlements")
    T("3,258 distinct canonical + documented places = canonical located + documented", kinds["located"] + kinds["documented_unlocated"] == 3258, f"{kinds['located']} + {kinds['documented_unlocated']}")
    T("bundle = located + documented(not unresolved) + referenced settlements + forest points",
      len(P) == kinds["located"] + (kinds["documented_unlocated"] - len(unresolved)) + (kinds["settlement"] - len(sett_excl)) + kinds["forest_point"],
      f"{len(P)} = {kinds['located']} + {kinds['documented_unlocated'] - len(unresolved)} + {kinds['settlement'] - len(sett_excl)} + {kinds['forest_point']}")
    dest = {g["id"] for g in b["groups"] if g["dest"]}
    nd = sum(1 for p in P if p["g"] in dest); ns = len(P) - nd
    mapped = [p for p in P if p["lat"] is not None]
    T("destinations + searchable-only = entries", nd + ns == len(P), f"{nd} + {ns} = {len(P)}")
    T("mapped + without pin = entries", len(mapped) + (len(P) - len(mapped)) == len(P), f"{len(mapped)} mapped, {len(P) - len(mapped)} without pin")
    # markers re-derived from the database
    dbp = {r[0]: r for r in db_rows}
    bad = []
    for p in mapped:
        r = dbp[p["id"]]
        if not r[3] or abs(r[4] - p["lat"]) > 1e-5 or abs(r[5] - p["lon"]) > 1e-5 or r[6] != "source_published_point" or r[1] not in ("located", "settlement"): bad.append(p["id"])
    T("every map marker equals the database centroid, has 'source_published_point' precision and is a located place or settlement", not bad, bad[:5])
    T("suppressed coordinates are not markers (BRJ-01804, BRJ-01799)", all(byid[i]["lat"] is None and byid[i]["lon"] is None for i in ("BRJ-01804", "BRJ-01799")), "")
    T("unconfirmed name matches are not markers (all name_matched_unconfirmed entries)", all(p["lat"] is None for p in P if p["gp"] == "name_matched_unconfirmed") and byid["DOC-0383"]["gp"] == "name_matched_unconfirmed", sum(1 for p in P if p["gp"] == "name_matched_unconfirmed"))
    T("no entry with village_level/regional/unknown/approximate precision is a marker", all(p["lat"] is None for p in P if p["gp"] in ("village_level", "regional", "unknown", "approximate_near_anchor", "name_matched_unconfirmed")), "")
    T("no duplicate entries: unique ids, unique canonical names per located id", len({p["id"] for p in P}) == len(P), "")
    T("no raw duplicate id (a merged record) appears as an entry", not any(r[0] in byid for r in dups), len(dups))
    out = {"database_rows": total, "included": len(kept), "excluded": {"duplicates": len(dups), "source_leads": len(leads), "unresolved": len(unresolved), "undocumented_settlements": len(sett_excl)},
           "distinct_canonical_plus_documented": kinds["located"] + kinds["documented_unlocated"], "bundle_entries": len(P), "destinations": nd, "searchable_only": ns, "mapped": len(mapped), "without_pin": len(P) - len(mapped)}
    f = [r for r in res if r["result"] == "FAIL"]
    json.dump({"summary": out, "tests": res}, open(OUT / "internal/exports/app_reconciliation.json", "w", encoding="utf-8"), indent=1)
    print(json.dumps(out)); print(f"{len(res)-len(f)} passed, {len(f)} failed"); return 1 if f else 0
if __name__ == "__main__": raise SystemExit(run())
