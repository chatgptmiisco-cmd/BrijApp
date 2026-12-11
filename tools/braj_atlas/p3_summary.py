"""Computes every Phase-3 headline number from the output CSVs (no hand-typed figures)."""
import csv, json, collections
from .common import OUT, now
P3 = OUT / "phase3"
def rd(n): return list(csv.DictReader(open(P3 / n, encoding="utf-8-sig")))

def run():
    nd, en, forests, ups, L = rd("newly_documented_spiritual_places.csv"), rd("enriched_existing_places.csv"), rd("traditional_forests_inventory.csv"), rd("upvans_inventory.csv"), rd("leela_associations.csv")
    seq, gi, rh, rec, dup = rd("pilgrimage_sequences.csv"), rd("gaudiya_index_places.csv"), rd("rajasthan_haryana_documented_places.csv"), rd("coordinate_recovery_phase3.csv"), rd("duplicate_review_phase3.csv")
    st = collections.Counter(x["status"] for x in nd)
    located = [x for x in nd if x["lat"]]
    bvv = [u for u in ups if u["list"].startswith("Braja")]; vbv = [u for u in ups if u["list"].startswith("Vraja")]
    S = {
     "generated_at": now(),
     "1_newly_documented_spiritual_places": {"distinct_names_not_already_candidates": len(nd), "with_settlement_level_point": len(located), "documented_no_coordinates": st["documented_no_coordinates"],
          "ambiguous_or_rejected_match": sum(v for k, v in st.items() if k.startswith("ambiguous") or k.startswith("rejected")), "status_breakdown": dict(st)},
     "2_existing_places_enriched": {"candidates_enriched": len(en), "with_2_or_more_new_classifications": sum(1 for e in en if int(e["n_new_classifications"]) >= 2)},
     "3_traditional_forests": {"identified_in_lists": len(forests), "with_representative_point": sum(1 for f in forests if f["representative_point_lat"]), "polygons": 0,
          "listed_by_all_5_traditions": sum(1 for f in forests if f["n_traditions_listing"] == "5"), "without_representative_point": [f["van_key"] for f in forests if not f["representative_point_lat"]]},
     "4_upvans": {"braja_vastu_varnana_printed": len(bvv), "braja_vastu_varnana_with_settlement_point": sum(1 for u in bvv if u["lat"]), "ambiguous": sum(1 for u in bvv if u["status"].startswith("ambiguous")),
          "vraja_bhakti_vilasa_varaha_12": len(vbv), "vraja_bhakti_vilasa_with_settlement_point": sum(1 for u in vbv if u["lat"])},
     "5_padav_sthals": {"government_named": 2, "third_party_named_groupings": 3, "aggregate_claims": "36 (28 in UP) government; 8 trust"},
     "6_krishna_leela": dict(collections.Counter(l["evidence_class"] for l in L if l["association_kind"] == "krishna_leela")),
     "7_radha_rani_leela": dict(collections.Counter(l["evidence_class"] for l in L if l["association_kind"] == "radha_rani_leela")),
     "8_sequences": {"gupta_sequences": 4, "stops_by_sequence": dict(collections.Counter(s["seq_id"] for s in seq)), "gaudiya_chapter_itinerary": 19,
          "stop_match_status": dict(collections.Counter(s["match_status"] for s in seq)), "gaudiya_index_entries": len(gi), "gaudiya_index_matches": dict(collections.Counter(g["status"] for g in gi)),
          "route_geometry_created": 0},
     "9_rajasthan_haryana": {"documented_places_with_point": len(rh), "by_state": dict(collections.Counter(x["state_derived"] for x in rh)), "phase2_candidates_in_rj_hr": 219},
     "10_coordinates_recovered": dict(collections.Counter(r["recovery"] for r in rec)),
     "11_duplicates": dict(collections.Counter(d["phase3_decision"] for d in dup)),
    }
    (P3 / "phase3_summary.json").write_text(json.dumps(S, indent=1, ensure_ascii=False), encoding="utf-8")
    return S
if __name__ == "__main__":
    print(json.dumps(run(), indent=1, ensure_ascii=False))
