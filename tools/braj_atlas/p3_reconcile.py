"""Reconciliation of place, location and profile counts, generated only from files on disk -> docs/braj-atlas/batch/RECONCILIATION.md.
Separates six different things: documented identity, village/regional association, approximate location, exact coordinates,
evidence-backed profile, field-verified location. No place is counted twice within a row."""
import csv, json, collections, glob
from .common import OUT, ROOT
from .p3_review import core

R = ROOT / "data/braj-atlas/research"
D = ROOT / "docs/braj-atlas/batch"
def jl(p): return [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()]

def run():
    m = list(csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")))
    prim = [r for r in m if not r["dup_of"] and r["suppressed_coordinate"] != "yes"]
    docs = jl(R / "kb/documented_places.jsonl"); geo = {g["doc_id"]: g for g in jl(R / "kb/documented_places_geo.jsonl")}
    prof = jl(R / "profiles/profiles_all.jsonl"); sup = jl(R / "profiles/profiles_superseded.jsonl")
    b1 = sum(1 for f in glob.glob(str(R / "profiles/batch/profiles_*.jsonl")) for l in open(f, encoding="utf-8") if l.strip())
    b3 = sum(1 for f in glob.glob(str(R / "profiles/batch3/profiles_*.jsonl")) for l in open(f, encoding="utf-8") if l.strip())
    b4 = sum(1 for f in glob.glob(str(R / "profiles/batch4/profiles_*.jsonl")) for l in open(f, encoding="utf-8") if l.strip())
    b2 = sum(1 for f in glob.glob(str(R / "profiles/batch2/profiles_*.jsonl")) for l in open(f, encoding="utf-8") if l.strip())
    pilot = json.load(open(R / "pilot/claims.json", encoding="utf-8"))["places"]
    conf = [p for p in prof if p["location_status"] == "confirmed_match"]
    held = [p for p in prof if p["location_status"] != "confirmed_match"]
    cs = collections.Counter(r["coord_status"] for r in prim)
    # possible overlaps between canonical and documented (same normalised name): reported, not merged
    pk = collections.defaultdict(list)
    for r in prim:
        for n in {r["name"], r["name_en"]}:
            if len(core(n or "")) >= 4: pk[core(n)].append(r["candidate_id"])
    overlap = [d["doc_id"] for d in docs if len(core(d["modern_name"] or d["name_as_printed"] or "")) >= 4 and core(d["modern_name"] or d["name_as_printed"]) in pk]
    pc = collections.Counter(g["precision"] for g in geo.values())
    unresolved = sum(1 for d in docs if d["classification"] == "unresolved")
    byt = collections.Counter(p["target_id"].split(":")[0].split("-")[0] for p in prof)
    L = ["# Reconciliation (generated from files on disk)", "", "## 1. Unique places", "",
         "| Item | Count |", "|---|---|",
         f"| Canonical located places (master minus reviewed duplicates and suppressed coordinates) | {len(prim)} |",
         f"| Documented places without coordinates (DOC-) | {len(docs)} |",
         f"| **Combined inventory** | **{len(prim) + len(docs)}** |",
         f"| - DOC records whose normalised name equals a canonical place name (possible overlap; kept separate, queued for review) | {len(overlap)} |",
         f"| - DOC records with classification 'unresolved' (kept in the knowledge base, not shown in the app) | {unresolved} |",
         f"| Additional settlement points (OSM villages/towns) and traditional-forest points that carry a profile but are not in the 1,876 | {byt['osm_pbf'] + byt['osm'] + byt['VAN']} |", "",
         "These counts come from the files and match the database (`db_integrity.py` reconciles both).", "",
         "## 2. Profiles: how the current count arises", "",
         f"- Written by round: batch 1 **{b1}**, batch 2 **{b2}**, batch 3 (gazetteer places) **{b3}**, batch 4 (gazetteer, Cunningham, Pushtimarg places and enrichments) **{b4}**; total written {b1 + b2 + b3 + b4}.",
         f"- **{len(sup)}** batch-1 profiles were rewritten by batch 2 (enrichment) and kept only as history, so {b1 + b2 + b3 + b4} - {len(sup)} = **{len(prof)}** current profiles.",
         f"- The 10 pilot profiles are held separately ({len(pilot)} pilot place records) and are not inside the {len(prof)}.",
         f"- Current profile targets: DOC {byt['DOC']}, canonical BRJ {byt['BRJ']}, settlements {byt['osm_pbf'] + byt['osm']}, vans {byt['VAN']}.",
         f"- 'Earlier 210' was an interim count before the second round and the pilot; it is superseded by these definitions.",
         f"- **{len(conf)}** are `confirmed_match` and **{len(held)}** are held back (excluded from every coverage count).", "",
         "### What 'confirmed_match' means", "",
         "It is an **identity-link** status, not a geographical one: the claims cited by the profile still attach to that target after the stricter matcher and the writer raised no doubt. "
         "For a documented place it says nothing about coordinates. Geographic precision is a separate field (section 3).", "",
         "## 3. Six separate metrics", "", "| Metric | What it measures | Count |", "|---|---|---|",
         f"| 1. Documented place identity | unique places with a named, sourced record | {len(prim) + len(docs)} |",
         f"| 2. Village or regional association | documented places tied to a resolved village/town/district (no own point) | {pc['village_level'] + pc['regional']} (village-level {pc['village_level']}, district {pc['regional']}) |",
         f"| 3. Approximate location | source text places it near a named feature that has coordinates (about 1 km, unreviewed) | {pc['approximate_near_anchor']} |",
         f"| 4. Exact coordinates | canonical places with a coordinate published by a source or a corroborated correction ({', '.join(f'{k}: {v}' for k, v in cs.most_common())}) | {len(prim)} + {pc['exact_feature_name_match']} documented place matched to a feature by name |",
         f"| 5. Evidence-backed profile | places with a profile written from cited claims, location-confirmed | {len(conf)} (+10 pilot) |",
         f"| 6. Field-verified location | verified on the ground | **0** |",
         f"| Documented places with no geographical identification | settlement context missing or ambiguous | {pc['unknown']} |", ""]
    D.mkdir(parents=True, exist_ok=True)
    (D / "RECONCILIATION.md").write_text("\n".join(L), encoding="utf-8")
    return {"unique": len(prim) + len(docs), "overlap_possible": len(overlap), "precision": dict(pc), "profiles": len(prof), "b1": b1, "b2": b2, "superseded": len(sup), "coord_status": dict(cs)}

if __name__ == "__main__":
    print(run())
