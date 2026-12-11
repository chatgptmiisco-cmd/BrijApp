"""Discovery queue -> classification packs. Each unmatched source name gets its claims plus context hints (candidates near its
settlement, similar Census 2011 villages in Braj districts, similar OSM settlements within 60 km of Mathura) so a reviewer can
classify it without guessing. Hints are suggestions only."""
import csv, json, difflib, collections
from .common import OUT, ROOT
from .p3_review import core
from . import p3_batch_match as M

B = ROOT / "data/braj-atlas/research/batch"

def run(n_packs=4):
    claims = {}
    for l in open(B / "claims_matched.jsonl", encoding="utf-8"):
        c = json.loads(l); claims[c["claim_id"]] = c
    q = list(csv.DictReader(open(B / "discovery_queue.csv", encoding="utf-8")))
    cands, idx, sett = M.load_targets()
    census = [r for r in csv.DictReader(open(OUT / "internal/village_inventory.csv", encoding="utf-8-sig")) if r["in_documented_braj_district"] == "True"]
    cidx = collections.defaultdict(list)
    for r in census: cidx[core(r["name"])].append(r)
    near_s = {k: [h for h in v if M.hav(27.4956, 77.6856, float(h["lat"]), float(h["lon"])) <= 60] for k, v in sett.items()}
    near_s = {k: v for k, v in near_s.items() if v}
    entries = []
    for i, r in enumerate(q):
        ids = r["claim_ids"].split(";")
        cl = [{"id": x, "src": claims[x]["src"], "loc": claims[x]["loc"], "kind": claims[x]["place_kind"], "class": claims[x]["claim_class"],
               "text": claims[x]["text"][:220], "alt": claims[x].get("alt_names", []), "modern_guess": claims[x].get("modern_name_guess", "")} for x in ids if x in claims][:5]
        k = core(r["place_printed"])
        s, _ = M.resolve_settlement(r["settlement"], sett)
        nearby = []
        if s:
            nearby = sorted(({"id": c["candidate_id"], "name": c["name"], "km": round(M.hav(float(s["lat"]), float(s["lon"]), float(c["lat"]), float(c["lon"])), 2)}
                             for c in cands if M.hav(float(s["lat"]), float(s["lon"]), float(c["lat"]), float(c["lon"])) <= 5), key=lambda x: x["km"])[:12]
        cen = [{"name": x["name"], "district": x["district_2011"], "subdistrict": x["subdistrict_2011"], "lat": x["borrowed_lat"], "lon": x["borrowed_lon"]}
               for m_ in difflib.get_close_matches(k, list(cidx), n=3, cutoff=0.8) for x in cidx[m_]][:6] if len(k) >= 3 else []
        osm = [{"id": "osm_pbf:" + x["source_record_id"], "name": x["name_raw"], "type": x["category_raw"], "lat": x["lat"], "lon": x["lon"]}
               for m_ in difflib.get_close_matches(k, list(near_s), n=3, cutoff=0.82) for x in near_s[m_]][:6] if len(k) >= 3 else []
        entries.append({"queue_key": f"Q{i + 1:04d}", "place_printed": r["place_printed"], "settlement_printed": r["settlement"], "kind": r["kind"],
                        "settlement_point": ("osm_pbf:" + s["source_record_id"], s["name_raw"]) if s else None, "claims": cl,
                        "hint_candidates_within_5km_of_settlement": nearby, "hint_census_villages_similar_name": cen, "hint_osm_settlements_similar_name_60km": osm})
    out = B / "discovery_packs"; out.mkdir(exist_ok=True)
    for f in out.glob("*.json"): f.unlink()
    size = (len(entries) + n_packs - 1) // n_packs
    for j in range(n_packs):
        (out / f"dq_{j + 1}.json").write_text(json.dumps(entries[j * size:(j + 1) * size], ensure_ascii=False, indent=0), encoding="utf-8")
    return {"queue_entries": len(entries), "packs": n_packs, "with_settlement_point": sum(1 for e in entries if e["settlement_point"]),
            "with_census_hint": sum(1 for e in entries if e["hint_census_villages_similar_name"]), "with_osm_hint": sum(1 for e in entries if e["hint_osm_settlements_similar_name_60km"])}

if __name__ == "__main__":
    print(run())
