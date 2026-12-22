"""Census 2011 villages/towns -> village_inventory. Census has NO coordinates: coordinates here are only borrowed from a UNIQUE,
mutually-unique name match to an OSM place node in a compatible current district, and are flagged 'name_match_unverified'.
Census 2011 is NOT current LGD. `in_documented_braj_area` is a DISTRICT-level statement from the Braj Foundation page ('Mathura district of UP,
Bharatpur district in Rajasthan and Hodal Subdivision of Palwal'); `braj_name_association` = the village name also appears in a Braj
document list (name match only: same-named villages elsewhere cannot be excluded)."""
import csv, json, collections, difflib
from .common import OUT
from .names import token_compare, skeleton
from .schema import STAGING

# 2011 district -> current OSM district names that can contain it (administrative change handling)
COMPAT = {"Mathura": {"Mathura"}, "Agra": {"Agra"}, "Aligarh": {"Aligarh"}, "Mahamaya Nagar": {"Hathras"}, "Bharatpur": {"Bharatpur", "Deeg"}, "Alwar": {"Alwar"},
          "Mewat": {"Nuh"}, "Palwal": {"Palwal"}, "Faridabad": {"Faridabad"}, "Gurgaon": {"Gurugram", "Gurgaon"}, "Karauli": {"Karauli"}}
BRAJ_DISTRICT_2011 = {"Mathura", "Bharatpur"}   # + Palwal / Hodal sub-district (below)

def load(s): return [json.loads(l) for l in open(STAGING / f"{s}.jsonl", encoding="utf-8")]

def run(loc, doc_names):
    census = load("census2011"); osm = [r for r in load("osm_pbf") if r["category_raw"].startswith("settlement") and r["name_raw"]]
    for r in osm:
        st, di = loc(r["lat"], r["lon"]); r["_di"] = di
    wd = [r for r in load("wikidata") if r["lat"] is not None and "settlement" in (r["category_raw"] or "").lower() + "village town"]
    by_di = collections.defaultdict(list)
    for r in osm: by_di[r["_di"]].append(r)
    sk = collections.defaultdict(list)
    for r in osm: sk[(r["_di"], skeleton(r["name_raw"]))].append(r)
    cen_sk = collections.Counter((c["district"].strip(), skeleton(c["name_raw"])) for c in census)
    docsk = collections.defaultdict(set)
    for nm, src in doc_names: docsk[skeleton(nm)].add(src)
    rows = []
    for c in census:
        d11 = c["district"].strip(); cur = COMPAT.get(d11, {d11})
        s = skeleton(c["name_raw"])
        cands = [r for di in cur for r in sk.get((di, s), [])]
        # also accept token-equal spelling variants whose skeleton differs slightly
        status, o = "no_osm_match", None
        if not cands and len(s) >= 4:      # spelling-variant fallback: skeleton ratio >= 0.9 against OSM names of the compatible districts
            pool = {k: v for di in cur for (d2, k), v in sk.items() if d2 == di}
            hit = difflib.get_close_matches(s, list(pool), n=2, cutoff=0.9)
            if len(hit) == 1: cands = pool[hit[0]]
            elif len(hit) > 1: status = "ambiguous_name_match"
        if cands:
            close_census = [k for (dd, k) in cen_sk if dd == d11 and difflib.SequenceMatcher(None, k, skeleton(cands[0]["name_raw"])).ratio() >= 0.9]
            mutual = len(cands) == 1 and len(close_census) == 1
            if mutual: status, o = "unique_name_match_unverified", cands[0]
            else: status = "ambiguous_name_match"
        braj = d11 in BRAJ_DISTRICT_2011 or (d11 == "Palwal" and (c["tehsil"] or "").strip().lower() == "hodal")
        rows.append({"census_ref_year": 2011, "census_state_code": c["tags"]["census_state_code"], "census_district_code": c["tags"]["census_district_code"],
            "census_subdistrict_code": c["tags"]["census_subdistrict_code"], "census_village_town_code": c["tags"]["census_village_town_code"],
            "state": c["state"], "district_2011": d11, "district_2011_note": c["tags"].get("district_2011_note") or "", "subdistrict_2011": (c["tehsil"] or "").strip(),
            "name": c["name_raw"], "level": c["category_raw"], "population_2011": c["tags"]["population_2011"], "households_2011": c["tags"]["households_2011"],
            "is_lgd_record": False, "in_documented_braj_district": braj, "braj_name_association": "; ".join(sorted(docsk.get(s, []))) or "",
            "match_status": status, "matched_osm_place": o["source_record_id"] if o else "", "borrowed_lat": o["lat"] if o else "", "borrowed_lon": o["lon"] if o else "",
            "matched_osm_current_district": o["_di"] if o else "", "coordinate_note": "borrowed from OSM place node by unique name match; not a Census coordinate" if o else "no coordinate",
            "licence_tier": "permission_pending (confirm Census terms)"})
    return rows

def write(rows):
    cols = list(rows[0].keys())
    with open(OUT / "village_inventory.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, cols); w.writeheader(); w.writerows(rows)
    return collections.Counter(r["match_status"] for r in rows)
