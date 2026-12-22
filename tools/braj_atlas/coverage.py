import json, csv, collections
from .common import OUT
from . import export_phase2 as ex, build_master as bm

def run():
    recs, cands, cands1, decisions, vill, recon, loc = ex.run()
    cat = collections.Counter(c["category"] for c in cands)
    named_temples = sum(1 for c in cands if c["category"] == "temple" and c["named"])
    unnamed_rel = sum(1 for c in cands if c["category"] in ("temple", "shrine", "other_place_of_worship") and not c["named"])
    kunds = [c for c in cands if c["category"] == "kund"]
    vc = collections.Counter(v["match_status"] for v in vill)
    by_d = collections.defaultdict(lambda: collections.Counter())
    for v in vill: by_d[(v["state"], v["district_2011"])]["villages" if v["level"] == "village" else "towns"] += 1
    for v in vill:
        by_d[(v["state"], v["district_2011"])][v["match_status"]] += 1
    src = {}
    for s in sorted({r["source"] for r in recs}):
        rs = [r for r in recs if r["source"] == s]
        src[s] = {"raw_records": len(rs), "valid_coordinates": sum(r["has_coord"] for r in rs), "dispositions": dict(collections.Counter(r["disp"][0] for r in rs)), "licence_tier": bm.LICENCE_TIER[s],
                  "candidates_containing_source": sum(1 for c in cands if s in c["sources"] or (s == "osm_pbf" and "osm" in c["sources"]))}
    src["census2011"] = {"raw_records": len(vill), "valid_coordinates": 0, "note": "Census has no coordinates", "licence_tier": bm.LICENCE_TIER["census2011"]}
    geo = collections.Counter((c["state_derived"] or "(unassigned)", c["district_derived"] or "(unassigned)") for c in cands)
    settle = collections.Counter(c["settlement_stated"] or "(not stated)" for c in cands)
    ver = collections.Counter(c["verification_level"] for c in cands)
    grp = collections.Counter(c["group"] for c in cands)
    trad = list(csv.DictReader(open(OUT / "internal/traditional_heritage_inventory.csv", encoding="utf-8-sig")))
    tg = collections.Counter((t["inventory_group"], t["has_coordinates"]) for t in trad)
    rep = {"generated_at": bm.now(), "scope": bm.SCOPE_VERSION, "scope_note": "provisional bbox only; NOT an authoritative Braj boundary. No independently established inventory exists to measure coverage against.",
           "raw_records": recon["phase2_total_raw_records"], "raw_by_source": recon["phase2_by_source"], "unique_candidates": len(cands), "public_ready_candidates": sum(c["public_ready"] for c in cands),
           "candidates_with_coordinates": len(cands), "documented_places_without_coordinates": sum(1 for r in recs if r["disp"][0] in ("missing_coordinates", "invalid_coordinates")),
           "named_temples": named_temples, "unnamed_religious_structures": unnamed_rel, "kunds": len(kunds), "kunds_by_source_combination": dict(collections.Counter("+".join(c["sources"]) for c in kunds)),
           "candidates_by_category": dict(cat.most_common()), "candidates_by_group": dict(grp), "verification_levels": dict(ver), "field_verified": 0, "published": 0,
           "awaiting_manual_review_candidates": sum(c["awaiting_review"] for c in cands), "candidates_by_state_district_derived": {f"{a} / {b}": n for (a, b), n in geo.most_common()},
           "candidates_by_stated_settlement": dict(settle.most_common(40)), "census_village_inventory": {"total_records": len(vill), "match_status": dict(vc),
               "by_district_2011": {f"{a} / {b}": dict(v) for (a, b), v in sorted(by_d.items())}, "in_documented_braj_district": sum(v["in_documented_braj_district"] for v in vill),
               "with_braj_name_association(name_match_only)": sum(1 for v in vill if v["braj_name_association"])},
           "traditional_inventory_rows_by_group_and_has_coords": {f"{g} | coords={h}": n for (g, h), n in sorted(tg.items())}, "per_source": src, "duplicates": {"decisions": dict(collections.Counter(d["decision"] for d in decisions)), "auto_links_final": sum(1 for d in decisions if d.get("final") == "linked")},
           "reconciliation": recon}
    (OUT / "source_coverage_report.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False), encoding="utf-8")
    return rep

if __name__ == "__main__":
    r = run()
    for k in ("raw_records", "unique_candidates", "public_ready_candidates", "documented_places_without_coordinates", "named_temples", "unnamed_religious_structures", "kunds", "verification_levels", "awaiting_manual_review_candidates", "candidates_by_state_district_derived", "duplicates"): print(k, json.dumps(r[k], ensure_ascii=False))
    print(json.dumps(r["census_village_inventory"], ensure_ascii=False)[:1800]); print(json.dumps(r["traditional_inventory_rows_by_group_and_has_coords"], indent=0, ensure_ascii=False)); print(json.dumps(r["candidates_by_category"]))
