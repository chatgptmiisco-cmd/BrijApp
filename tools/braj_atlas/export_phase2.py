"""Writes every Phase-2 deliverable to data/braj-atlas/out/{public,internal}/ and the shared reports."""
import csv, json, collections, math
from pathlib import Path
from . import build_master as bm, match_villages as mv
from .common import OUT, now
from .names import token_compare, skeleton
from .scope import SCOPE_VERSION
from .schema import STAGING

PUB, INT = OUT / "public", OUT / "internal"
def w(path, rows, cols=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    cols = cols or list(rows[0].keys())
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        x = csv.DictWriter(f, cols, extrasaction="ignore"); x.writeheader(); x.writerows(rows)

def geojson(path, feats, name):
    path.write_text(json.dumps({"type": "FeatureCollection", "name": name, "features": feats}, ensure_ascii=False), encoding="utf-8")

def run():
    recs, cands, decisions, loc = bm.build()
    P1 = ["upbtvp_bdp", "osm", "wikidata", "braj_foundation_public"]
    recs1, cands1, dec1, _ = bm.build(P1)            # Phase-1 universe under the Phase-2 rules, for the 5,125 -> N reconciliation
    bm.bc.SOURCES = bm.SRC
    p1 = {r["uid"] for r in recs1}
    disp1 = {r["uid"]: r["disp"] for r in recs1}
    # ---- raw_record_reconciliation.csv
    rows = []
    for r in recs:
        rows.append({"uid": r["uid"], "source": r["source"], "source_record_id": r["source_record_id"], "name": r["name_raw"], "category": r["category"],
                     "disposition": r["disp"][0], "detail": r["disp"][1], "flags": ";".join(r.get("flags", [])), "has_valid_coordinates": r["has_coord"],
                     "lat": r["lat"], "lon": r["lon"], "universe": "phase1_original" if r["uid"] in p1 and r["source"] in P1 else "phase2_added",
                     "phase1_rules_disposition": disp1.get(r["uid"], ("", ""))[0], "licence_tier": bm.LICENCE_TIER[r["source"]]})
    w(INT / "raw_record_reconciliation.csv", rows)
    c2 = collections.Counter(r["disposition"] for r in rows)
    c1 = collections.Counter(r["disposition"] for r in rows if r["universe"] == "phase1_original" and False)
    p1c = collections.Counter(d[0] for d in disp1.values())
    recon = {"phase2_total_raw_records": len(rows), "phase2_by_source": dict(collections.Counter(r["source"] for r in rows)), "phase2_by_disposition": dict(c2),
             "phase2_unique_candidates": len(cands), "phase1_universe_raw_records": len(recs1), "phase1_universe_by_disposition_under_phase2_rules": dict(p1c),
             "phase1_universe_unique_candidates_under_phase2_rules": len(cands1), "phase1_reported_candidates_originally": 1810,
             "note_overpass_tile_elements": "Overpass tiles returned 3,092 elements; 47 were the same element returned by overlapping tiles and are collapsed in the 3,045 staged records ('repeated source record' at tile level).",
             "sums_reconcile": sum(c2.values()) == len(rows) and sum(p1c.values()) == len(recs1)}
    (OUT / "raw_record_reconciliation_summary.json").write_text(json.dumps(recon, indent=1), encoding="utf-8")
    # ---- master locations
    pub_rows, pub_feats, int_rows, int_feats = [], [], [], []
    for c in cands:
        base = {"candidate_id": c["candidate_id"], "category": c["category"], "name": c["name"], "name_hi": c["name_hi"], "name_en": c["name_en"], "named": c["named"],
                "lat": c["lat"], "lon": c["lon"], "coord_status": c["coord_status"], "state_derived": c["state_derived"], "district_derived": c["district_derived"],
                "settlement_stated_by_source": c["settlement_stated"], "in_provisional_bbox": c["in_provisional_bbox"], "scope": SCOPE_VERSION,
                "verification_level": c["verification_level"], "field_verified": False, "published": False, "awaiting_manual_review": c["awaiting_review"],
                "sources": "+".join(c["sources"]), "n_source_records": c["n_source_records"], "member_ids": " ; ".join(c["members"]), "licence_tiers": " | ".join(c["licence_tiers"])}
        int_rows.append(base)
        int_feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [c["lon"], c["lat"]]}, "properties": base})
        pv = c["public_view"]
        if pv:
            pr = {"candidate_id": c["candidate_id"], "category": pv["category"], "name": pv["name"], "named": bool(pv["name"]), "lat": pv["lat"], "lon": pv["lon"],
                  "state_derived": c["state_derived"], "district_derived": c["district_derived"], "verification_level": pv["verification_level"],
                  "sources": "+".join(pv["sources"]), "source_ids": " ; ".join(pv["member_ids"]), "licence": "ODbL-1.0 (OSM) / CC0-1.0 (Wikidata)",
                  "attribution": "(c) OpenStreetMap contributors; Wikidata", "field_verified": False, "published": False}
            pub_rows.append(pr); pub_feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [pv["lon"], pv["lat"]]}, "properties": pr})
    w(PUB / "braj_master_locations.csv", pub_rows); geojson(PUB / "braj_master_locations.geojson", pub_feats, "braj_master_locations_public_ready_ODbL")
    w(INT / "braj_master_locations_internal.csv", int_rows); geojson(INT / "braj_master_locations_internal.geojson", int_feats, "braj_master_locations_INTERNAL")
    # ---- documented places missing coordinates (with proposed coordinates for the UPBTVP defect rows and name-match suggestions)
    issues = {i["source_record_id"]: i for i in json.loads((OUT / "coordinate_issue_rows.json").read_text(encoding="utf-8"))}
    named = [c for c in cands if c["name"]]
    nm = collections.defaultdict(list)
    for c in named: nm[skeleton(c["name"])[:2]].append(c)
    miss = []
    for r in recs:
        if r["disp"][0] not in ("missing_coordinates", "invalid_coordinates"): continue
        sugg = []
        for c in nm.get(skeleton(r["name_raw"])[:2], []) if r["name_raw"] else []:
            m, oa, ob = token_compare(r["name_raw"], c["name"])
            if m and not oa and not ob: sugg.append(c)
        iss = issues.get(r["source_record_id"]) if r["source"] == "upbtvp_bdp" else None
        miss.append({"uid": r["uid"], "name": r["name_raw"], "source": r["source"], "inventory": (r["tags"].get("documented_in") or [r["source"]])[0] if isinstance(r["tags"].get("documented_in"), list) else r["source"],
                     "category": r["category"], "settlement_stated": r["settlement"], "reason_no_coordinates": r["disp"][1], "source_url": r["source_url"],
                     "proposed_lat_UNCONFIRMED": iss["h1_lat"] if iss and iss["status"] == "hypothesis_unconfirmed" else "", "proposed_lon_UNCONFIRMED": iss["h1_lon"] if iss and iss["status"] == "hypothesis_unconfirmed" else "",
                     "proposal_basis": iss["method"] if iss and iss["status"] == "hypothesis_unconfirmed" else "",
                     "n_name_matches_in_candidates": len(sugg), "candidate_name_matches_top3": " ; ".join(f'{c["candidate_id"]}({c["district_derived"]},{c["category"]})' for c in sugg[:3]),
                     "licence_tier": bm.LICENCE_TIER[r["source"]]})
    w(INT / "documented_places_missing_coordinates.csv", miss)
    # ---- coordinate issues
    ci = []
    for i in issues.values():
        ci.append({"source_record_id": i["source_record_id"], "name": i["name"], "settlement": i["settlement"], "pdf_page": i["pdf_page"], "lat_raw": i["lat_raw"], "lon_raw": i["lon_raw"],
                   "defect": i["defect"], "origin": "original document (rendered page shows the same strings)", "h1_lat": i["h1_lat"], "h1_lon": i["h1_lon"], "name_matches_within_200m": i["name_matches_within_200m"],
                   "nearest_plan_valid_row_m": i["nearest_plan_valid_row_m"], "status": i["status"], "method": i["method"]})
    for x in decisions:
        if x["decision"] == "auto_link" and x.get("final") == "linked" and x["distance_m"] > 50:
            ci.append({"source_record_id": f'{x["a"]} <> {x["b"]}', "name": f'{x["a_name"]} / {x["b_name"]}', "defect": f'linked members {x["distance_m"]} m apart (conflicting coordinates)', "status": "kept_primary_source_coordinate", "method": "coordinate taken from highest-priority source; other kept in member list"})
    w(INT / "coordinate_issues.csv", ci, ["source_record_id", "name", "settlement", "pdf_page", "lat_raw", "lon_raw", "defect", "origin", "h1_lat", "h1_lon", "name_matches_within_200m", "nearest_plan_valid_row_m", "status", "method"])
    # ---- duplicate review queue (+ full decisions)
    q = [x for x in decisions if x["decision"] == "needs_human"]
    w(INT / "duplicate_review_queue.csv", sorted(q, key=lambda x: x["distance_m"]), ["a", "b", "a_name", "b_name", "a_cat", "b_cat", "distance_m", "name_similarity", "basis"])
    w(INT / "duplicate_decisions_all.csv", [x for x in decisions if x["decision"] != "reject_distinct" or (x["name_similarity"] or 0) >= 0.8], ["a", "b", "a_name", "b_name", "a_cat", "b_cat", "distance_m", "name_similarity", "decision", "basis"])
    # ---- villages
    doc = [(r["name_raw"], r["evidence"].get("document") or r["source"]) for r in recs if r["source"] in ("traditional_docs", "braj_foundation_public") and r["category"] != "parikrama_route"]
    doc += [(r["settlement"], "UPBTVP BDP settlement") for r in recs if r["source"] == "upbtvp_bdp" and r["settlement"]]
    vill = mv.run(loc, list({d for d in doc if d[0]}))
    vc = mv.write(vill); (INT / "village_inventory.csv").parent.mkdir(exist_ok=True)
    (OUT / "village_inventory.csv").replace(INT / "village_inventory.csv")
    # ---- traditional heritage inventory
    cidx = {u: c for c in cands for u in c["members"]}
    inv = []
    for r in recs:
        if r["source"] == "traditional_docs" or r["source"] == "braj_foundation_public" or (r["source"] == "upbtvp_bdp" and r["category"] in ("kund", "baithak", "samadhi", "ghat", "forest_grove")):
            doc_in = r["tags"].get("documented_in")
            grp = {"twelve_vans_iskcondesiretree": "twelve_vans (secondary tradition source)", "upbtvp_84kos_2022": "84kos_stops_UPBTVP_2022_gallery", "dai_deck_p13_map": "84kos_UP_route_map_labels_DAI_deck",
                   "mathura_nic_parikrama": "parikrama_routes_Mathura_NIC", "mathura_nic_major_place": "major_places_on_parikramas_Mathura_NIC", "dai_deck_p15_padav": "padav_sthal_named_in_deck",
                   "braj_foundation_public": "restoration_projects_Braj_Foundation_public_page"}.get(r["source"] if r["source"] != "traditional_docs" else r["evidence"].get("document"), None) or {"kund": "kunds_in_UPBTVP_BDP", "baithak": "baithaks_in_UPBTVP_BDP", "samadhi": "samadhis_in_UPBTVP_BDP", "ghat": "ghats_in_UPBTVP_BDP", "forest_grove": "vans_groves_in_UPBTVP_BDP"}.get(r["category"], "other")
            c = cidx.get(r["uid"])
            inv.append({"inventory_group": grp, "name": r["name_raw"], "category": r["category"], "documented_in": " | ".join(doc_in) if isinstance(doc_in, list) else r["source"], "source": r["source"],
                        "sequence_in_source": r["tags"].get("sequence_in_source", ""), "stated_length": r["tags"].get("stated_length", ""), "has_coordinates": bool(c) or r["has_coord"],
                        "candidate_id": c["candidate_id"] if c else "", "lat": c["lat"] if c else "", "lon": c["lon"] if c else "", "geolocation_note": "" if c else "documented, awaiting geolocation (see documented_places_missing_coordinates.csv)",
                        "source_url": r["source_url"], "claim_kind": r["tags"].get("claim_kind", "documented_listing"), "licence_tier": bm.LICENCE_TIER[r["source"]]})
    w(INT / "traditional_heritage_inventory.csv", inv)
    return recs, cands, cands1, decisions, vill, recon, loc

if __name__ == "__main__":
    recs, cands, cands1, decisions, vill, recon, loc = run()
    print(json.dumps(recon, indent=1))
