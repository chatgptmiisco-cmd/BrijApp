"""Builds the structured archive of everything that is NOT uploaded to Supabase (restricted tier) at ../braj-atlas-restricted-archive/.
Reads the COMPLETE bundle (written by db_app_bundle) and the database. Safe to re-run: the archive is regenerated, manifest hashes are rewritten.
Layout: README.md, MANIFEST.json, 01_places/, 02_claims/, 03_sources/, 04_full_bundle/, 05_database_exports/, 06_restore/."""
import os, csv, json, hashlib, shutil, collections
from .common import ROOT, OUT, now
from . import db_import as I, db_app_bundle as B

A = B.ARCHIVE

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for ch in iter(lambda: f.read(1 << 20), b""): h.update(ch)
    return h.hexdigest()

def run(db="braj_atlas_local"):
    full = json.load(open(B.BUNDLE, encoding="utf-8"))
    cur = I.conn(db, os.environ["BRAJ_TEST_DB_PASSWORD"]).cursor()
    q = lambda s: (cur.execute(s), cur.fetchall())[1]
    restricted = [p for p in full["places"] if p["tier"] != "public_candidate"]
    public_ids = {p["id"] for p in full["places"] if p["tier"] == "public_candidate"}
    for d in ("01_places/by_group", "02_claims", "03_sources", "05_database_exports", "06_restore"): (A / d).mkdir(parents=True, exist_ok=True)

    # why each place is restricted: the sources behind it and their licences
    why = collections.defaultdict(list)
    for code, src, lic, red in q("""select p.canonical_code, d.code, d.licence, d.redistribution_allowed from atlas.places p
            join atlas.place_source_records l on l.place_id=p.id join atlas.source_records sr on sr.id=l.source_record_id join atlas.data_sources d on d.id=sr.source_id
            where not atlas.place_is_publicly_redistributable(p.id) group by 1,2,3,4"""):
        why[code].append(f"{src} ({lic}; redistribution {red})")
    groups = collections.defaultdict(list)
    for p in restricted: groups[p["g"]].append(p)
    for g, ps in groups.items():
        json.dump({"group": g, "count": len(ps), "tier": "restricted", "places": ps}, open(A / f"01_places/by_group/{g}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open(A / "01_places/restricted_places_index.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["id", "name_en", "name_hi", "name_gu", "group", "category", "kind", "state", "district", "settlement", "geo_precision", "lat", "lon", "has_profile", "restriction_reason"])
        for p in sorted(restricted, key=lambda x: x["id"]):
            w.writerow([p["id"], p["n"]["en"] or p["n"]["raw"], p["n"]["hi"], p["n"]["gu"], p["g"], p["cat"], p["k"], p["st"], p["di"], p["set"], p["gp"], p["lat"], p["lon"], int("pf" in p),
                        "; ".join(why.get(p["id"], [])) or "no source record that allows redistribution"])
    cited = {c for p in restricted for c in (p.get("pf") or {}).get("c", [])}
    json.dump({"note": "Claims cited by restricted places (full text).", "count": len(cited & set(full["claims"])), "claims": {c: full["claims"][c] for c in sorted(cited) if c in full["claims"]}},
              open(A / "02_claims/claims_cited_by_restricted_places.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    pub = json.load(open(B.PUBLIC, encoding="utf-8"))
    with open(A / "02_claims/public_claims_with_text_withheld.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["claim_id", "source", "class", "reason"])
        for c, cl in sorted(pub["claims"].items()):
            if cl.get("w"): w.writerow([c, cl["s"], cl["c"], "source does not allow redistribution: id, source and class are public, text is not"])
    with open(A / "03_sources/data_sources_and_licences.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["code", "name", "licence", "redistribution_allowed", "share_alike", "access_status", "notes"])
        for r in q("select code,name,licence,redistribution_allowed,share_alike,access_status,notes from atlas.data_sources order by 1"): w.writerow(r)
    cnt = collections.Counter(x.split(" (")[0] for p in restricted for x in why.get(p["id"], ["none"]))
    json.dump(dict(cnt.most_common()), open(A / "03_sources/restriction_reasons_summary.json", "w", encoding="utf-8"), indent=1)
    # database exports (internal, include restricted rows)
    src = OUT / "internal/exports"
    for f in sorted(src.glob("*")):
        if f.is_file() and f.suffix in (".csv", ".json", ".geojson"): shutil.copy2(f, A / "05_database_exports" / f.name)
    bk = OUT / "internal/db_backup"
    if bk.exists():
        (A / "05_database_exports/db_backup").mkdir(exist_ok=True)
        for f in bk.iterdir():
            if f.is_file(): shutil.copy2(f, A / "05_database_exports/db_backup" / f.name)

    by_tier = collections.Counter(p["tier"] for p in full["places"])
    man = {"generated_at": now(), "purpose": "Restricted-tier Braj Atlas data kept OUT of Supabase and the repository. Uploaded to Supabase: public_candidate tier only.",
           "counts": {"complete_bundle_entries": len(full["places"]), "public_candidate_uploaded": len(public_ids), "restricted_archived": len(restricted),
                      "restricted_by_group": {g: len(ps) for g, ps in sorted(groups.items())}, "restricted_by_kind": dict(collections.Counter(p["k"] for p in restricted)),
                      "restricted_with_profile": sum(1 for p in restricted if "pf" in p), "claims_cited_by_restricted": len(cited & set(full["claims"])),
                      "public_claims_with_text_withheld": sum(1 for c in pub["claims"].values() if c.get("w")), "tier_counts": dict(by_tier)},
           "restriction_reasons": dict(cnt.most_common()), "files": {}}
    for f in sorted(A.rglob("*")):
        if f.is_file() and f.name not in ("MANIFEST.json",): man["files"][str(f.relative_to(A)).replace("\\", "/")] = {"bytes": f.stat().st_size, "sha256": sha(f)}
    (A / "MANIFEST.json").write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")
    write_docs(man)
    return man["counts"]

def write_docs(man):
    c = man["counts"]
    (A / "README.md").write_text(f"""# Braj Atlas: restricted-tier archive

Generated {man["generated_at"]} by `mera-braj/tools/braj_atlas/db_restricted_archive.py`. Keep this folder: it is the structured record of everything that is
**not** stored in Supabase.

## What is where
| Folder / file | Content |
|---|---|
| `MANIFEST.json` | counts, restriction reasons, size and SHA-256 of every file |
| `01_places/by_group/<group>.json` | the {c["restricted_archived"]} restricted entries, complete records (names in EN/HI/GU, coordinates and precision, profiles, scripture links, photos, timings), one file per display group |
| `01_places/restricted_places_index.csv` | one row per restricted entry with the reason it is restricted |
| `02_claims/claims_cited_by_restricted_places.json` | full text of the {c["claims_cited_by_restricted"]} source claims cited by restricted profiles |
| `02_claims/public_claims_with_text_withheld.csv` | {c["public_claims_with_text_withheld"]} claims behind PUBLIC places whose text is not uploaded (the source does not allow redistribution); id, source and class are public |
| `03_sources/` | all data sources with licence and redistribution flag; summary of why records are restricted |
| `04_full_bundle/atlas-full.generated.json` | the COMPLETE schema-2 bundle ({c["complete_bundle_entries"]} entries, both tiers) |
| `05_database_exports/` | internal exports generated from the local database (CSV/JSON/GeoJSON) and the database backup |
| `06_restore/HOW_TO_RESTORE.md` | how to regenerate everything and how to publish records later |

## Why these records are restricted
A record is public only when every source behind it allows redistribution. Restricted: UP Braj Teerth Vikas Parishad plan (reuse permission pending), mixed-terms traditional documents, copyright-reserved site content, and entries with no redistributable source record (including all {c["restricted_by_kind"].get("D", 0)} documented-without-coordinates places). Counts per reason: `03_sources/restriction_reasons_summary.json`.

## Counts
Uploaded to Supabase: **{c["public_candidate_uploaded"]}** public-candidate entries. Archived here: **{c["restricted_archived"]}** restricted entries ({", ".join(f"{k} {v}" for k, v in c["restricted_by_group"].items())}).

## Rules
* Never upload anything from this folder to Supabase, the repository or an app build without the owner's decision per source.
* The master of all data is the local database `braj_atlas_local` (WSL PostgreSQL); this folder is a derived, regenerable record.
""", encoding="utf-8")
    (A / "06_restore/HOW_TO_RESTORE.md").write_text("""# Regenerate and publish

All commands from `mera-braj/tools` with PostgreSQL running (`wsl -u root -- bash -c "service postgresql start; sleep 100000"` in a separate terminal),
`set PYTHONPATH=.` and `set BRAJ_TEST_DB_PASSWORD=<local password>`.

1. Rebuild the database-derived files and this archive: `python -P -m braj_atlas.db_pipeline --skip-data` (runs import, 61 integrity tests, exports, `db_app_bundle`, bundle tests, reconciliation) then `python -P -m braj_atlas.db_restricted_archive`.
2. Upload the PUBLIC tier to Supabase (project dptvnpbwbmyjwydqevyh, shared by dev/staging/production): from `mera-braj/apps/mobile` run `node scripts/atlas-upload.mjs --apply` (add `--migrate` once on a new project).
3. To publish a restricted record later: first record the owner's decision for its source (`atlas.data_sources.redistribution_allowed`, or the place's licence tier in `place_is_publicly_redistributable`), re-run step 1; the record then moves into the public bundle automatically and step 2 uploads it. Do not edit the JSON by hand.

Restoring the database from the backup: see `05_database_exports/db_backup/` and `mera-braj/docs/braj-atlas/DB_HANDOVER.md`.
""", encoding="utf-8")

if __name__ == "__main__": print(json.dumps(run(), indent=1))
