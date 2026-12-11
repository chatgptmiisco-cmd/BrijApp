"""Phase 3: leela associations, relationships, enrichment, new documented places, R/H coverage, coordinate recovery, trust-registry assessment."""
import csv, json, re, collections
from .common import OUT, DATA
from .names import skeleton
from .p3_match import hav, _ratio, skv
from .p3_build import run as build, P3, W, GUPTA, GAUD, TRUST

KR, RR = "krishna_leela", "radha_rani_leela"
def run():
    R = build(); cands, sett = R["cands"], R["sett"]
    cby = {c["candidate_id"]: c for c in cands}
    # ---------------- leela associations
    L = []
    def add(place, link, kind, event, src, page, ev, note=""): L.append({"place_name": place, "place_link": link, "association_kind": kind, "event_or_theme": event, "source": src, "locator": page, "evidence_class": ev, "note": note})
    # (a) explicit in Gupta (facts as printed; scripture attributions are Gupta's)
    kk = [c for c in cands if skeleton(c["name"]) == skeleton("Kusum Sarovar")]
    add("Kusum Sarovar", ";".join(c["candidate_id"] for c in kk), RR, "Rasa-lila glimpsed by Narada while searching for Radha (attributed to Padma Purana, Patala Khanda)", GUPTA, "p.292", "source_statement", "scripture attribution is the paper's; not verified by us")
    add("Mahavana / Gokula", "", KR, "Yamalarjuna (twin arjuna trees) - place visited in Caitanya's yatra", GUPTA, "p.293", "source_statement")
    add("Yamalarjuna lila sthala (Mahavana)", "", KR, "Yamalarjuna pastime site visited on day 6 of Vitthalanatha's yatra", GUPTA, "p.294", "source_statement")
    add("Ramaghata (via Khidaravana)", "", KR, "spot of Pralambasura vadha (killing) - visited on day 5 of Vitthalanatha's yatra", GUPTA, "p.294", "source_statement")
    add("Sakhachuda killing spot (near Charan Pahari / Bacchavana)", "", KR, "spot where Sankhachuda was killed - visited on day 4", GUPTA, "p.294", "source_statement")
    add("Rasasthala (Vrindavana)", "", RR, "Rasa-sthala visited by Caitanya in Vrindavana", GUPTA, "p.293", "name_implies", "the paper gives only the name; association with Radha is by the name of the Rasa-lila site")
    # (b) Gaudiya book index entries that name an event or Radha
    for g in R["gi_rows"]:
        nm = g["printed_ascii"]
        if g["event_named_in_entry"] and not re.search(r"Path to go|Cowshed", nm):
            add(nm, g["matched_id"], KR, "event named in the index entry text", GAUD, f'index; book p.{g["printed_pages"]}', "source_statement", "only the entry title is recorded, no narrative")
        elif re.search(r"Radh(a|ika)|Rasa-(mandala|sthali)|Rasa-vadi|Seva-kunja|Nikunja|Nidhuvana", nm):
            add(nm, g["matched_id"], RR, "place named for Radha or the Rasa dance", GAUD, f'index; book p.{g["printed_pages"]}', "name_implies")
    # (c) trust-site claims (unverified)
    for p in json.load(open(DATA / "staging/_thebraj_pages.json", encoding="utf-8")):
        slug = p["url"].rsplit("/", 1)[1]
        if slug in ("nidhivan", "seva-kunj", "bhandirvan", "radha-kund", "belvan", "vrindavan-forest"):
            add(slug, "", RR, {"nidhivan": "Raas Leela with Radha nightly (claim)", "seva-kunj": "Krishna braiding/decorating Radha's hair (claim)", "bhandirvan": "Gandharva marriage of Radha and Krishna officiated by Brahma (claim)", "radha-kund": "kund self-manifested by Radha (claim)", "belvan": "Mahalakshmi's austerity to witness Rasa (claim)", "vrindavan-forest": "Maha-Rasa pastimes (claim)"}[slug], "thebraj.org " + p["url"], "page", "third_party_claim_unverified", "no scriptural check; the site's own chapter/verse citations were not verified")
        elif slug in ("mahavan-forest", "talavan-tarauli", "khadiravan-khaira", "madhuvan-maholi", "lohavan", "kumudvan", "manasi-ganga"):
            add(slug, "", KR, {"mahavan-forest": "infant Krishna, Yamalarjuna, Putana (claim)", "talavan-tarauli": "Balarama and Dhenukasura (claim)", "khadiravan-khaira": "Krishna and Bakasura (claim)", "madhuvan-maholi": "Dhruva's penance (claim; not a Krishna-lila)", "lohavan": "Krishna/Balarama and Lohasura (claim)", "kumudvan": "water sports with cowherd friends (claim)", "manasi-ganga": "Ganga manifested by Krishna's mind (claim)"}[slug], "thebraj.org " + p["url"], "page", "third_party_claim_unverified")
    W("leela_associations.csv", L)
    # ---------------- relationships (edges) + enrichment of existing candidates
    E = []
    def edge(s, pred, o, src, ev, trad, note=""): E.append({"subject": s, "predicate": pred, "object": o, "source": src, "evidence_class": ev, "tradition": trad, "note": note})
    enrich = collections.defaultdict(lambda: {"roles": set(), "sequences": set(), "traditions": set(), "events": set()})
    for r in R["seq_rows"]:
        if r["match_status"] in ("matched_existing_candidate",) and r["matched_id"].startswith("BRJ-"):
            e = enrich[r["matched_id"]]; e["roles"].add("pilgrimage_stop"); e["sequences"].add(f'{r["seq_id"][:3]}#{r["ordinal"]}'); e["traditions"].add(r["seq_id"])
            edge(r["matched_id"], "listed_as_stop_in", f'{r["seq_id"]}#{r["ordinal"]}', r["source"], "source_statement", r["seq_id"])
    for g in R["gi_rows"]:
        if g["status"] == "matched_existing_candidate":
            e = enrich[g["matched_id"]]; e["roles"].add("gaudiya_index_place:" + g["chapter"]); e["traditions"].add("gaudiya_book")
            edge(g["matched_id"], "indexed_in_chapter", g["chapter"], f'{GAUD}, p.{g["printed_pages"]}', "source_statement", "Gaudiya")
    for f in R["forest_rows"]:
        if f["representative_point_lat"] != "":
            edge("van:" + f["van_key"], "represented_by_settlement", f["representative_point_basis"], "; ".join(a for a, _ in [(x, 0) for x in f["modern_association_per_source"].split(" ; ")]), "source_statement+osm_point", "multiple", "settlement-level point, not forest extent")
        for lst in f["listed_in"].split("; "):
            edge("van:" + f["van_key"], "listed_in", lst, "see traditional_van_lists.csv", "source_statement", lst)
    for l in L:
        if l["place_link"]:
            for pid in l["place_link"].split(";"):
                if pid.startswith("BRJ-"): enrich[pid]["events"].add(l["event_or_theme"][:60]); enrich[pid]["roles"].add("leela_site:" + l["association_kind"])
                edge(pid, "associated_with", l["event_or_theme"], l["source"], l["evidence_class"], l["association_kind"])
    W("place_relationships.csv", E)
    en_rows = [{"candidate_id": k, "name": cby[k]["name"], "category": cby[k]["category"], "district": cby[k]["district_derived"], "state": cby[k]["state_derived"], "n_new_classifications": len(v["roles"]),
                "roles": " | ".join(sorted(v["roles"])), "sequence_positions": " ".join(sorted(v["sequences"])), "traditions": " | ".join(sorted(v["traditions"])), "events": " | ".join(sorted(v["events"]))} for k, v in sorted(enrich.items()) if k in cby]
    W("enriched_existing_places.csv", en_rows)
    # ---------------- new documented places (not already a candidate)
    seen = {}
    def regd(name, src, ctx, matched_id, lat, lon, state, dist, status):
        key = skv(name) + "|" + ctx
        if key in seen: seen[key]["sources"].add(src); return
        seen[key] = {"name_ascii": name, "context": ctx, "sources": {src}, "status": status, "matched_id": matched_id, "lat": lat, "lon": lon, "state_derived": state, "district_derived": dist}
    for r in R["seq_rows"]:
        if r["match_status"] in ("matched_existing_candidate",): continue
        st = {"matched_osm_settlement": "representative_point_settlement_level", "matched_adjacency": "representative_point_settlement_level_adjacency_disambiguated"}.get(r["match_status"], "documented_no_coordinates" if r["match_status"] == "unmatched_no_coordinates" else r["match_status"])
        regd(r["name_ascii"], r["seq_id"][:3], r["kind_guess"], r["matched_id"], r["lat"], r["lon"], r["state_derived"], r["district_derived"], st)
    for g in R["gi_rows"]:
        if g["status"] == "matched_existing_candidate": continue
        st = {"matched_osm_settlement": "representative_point_settlement_level"}.get(g["status"], "documented_no_coordinates" if g["status"] == "listed_no_match" else g["status"])
        regd(g["name_main"], "GI", g["kind_guess"], g["matched_id"], g["lat"], g["lon"], "", "", st)
    nd = [{**v, "sources": "+".join(sorted(v["sources"]))} for v in seen.values()]
    # derive state/district for index-settlement points
    try:
        from .build_master import Locator
        loc = Locator()
        for v in nd:
            if v["lat"] != "" and not v["state_derived"]: v["state_derived"], v["district_derived"] = loc(float(v["lat"]), float(v["lon"]))
    except Exception: pass
    W("newly_documented_spiritual_places.csv", nd)
    # ---------------- R/H coverage
    rh = [v for v in nd if v["state_derived"] in ("Rajasthan", "Haryana") and v["lat"] != ""]
    rh += [{"name_ascii": c["name"], "context": "existing_candidate_enriched", "sources": "p3", "status": "existing", "matched_id": c["candidate_id"], "lat": c["lat"], "lon": c["lon"], "state_derived": c["state_derived"], "district_derived": c["district_derived"]} for c in cands if c["state_derived"] in ("Rajasthan", "Haryana") and c["candidate_id"] in enrich]
    W("rajasthan_haryana_documented_places.csv", rh)
    # ---------------- recover coordinates for the documented-without-coordinates set (strict; settlement-level only)
    sby = collections.defaultdict(list)
    for r in sett: sby[skv(r["name_raw"])].append(r)
    rec = []
    for m in csv.DictReader(open(OUT / "internal/documented_places_missing_coordinates.csv", encoding="utf-8-sig")):
        nm = m["name"]; row = {"uid": m["uid"], "name": nm, "category": m["category"], "settlement_stated": m["settlement_stated"], "recovery": "not_recovered", "lat": "", "lon": "", "basis": "", "precision": ""}
        if m["category"] in ("kund", "ghat", "forest_grove") and False: pass
        c = [r for r in sby.get(skv(nm), []) if _ratio(nm, r["name_raw"]) >= 0.85]
        if len(c) == 1 and m["category"] not in ("kund", "ghat", "samadhi"):
            row.update(recovery="recovered_settlement_level", lat=c[0]["lat"], lon=c[0]["lon"], basis=f'unique OSM {c[0]["category_raw"]} named {c[0]["name_raw"]} ({c[0]["source_record_id"]})', precision="settlement-level; the named thing may be a site inside/near the settlement")
        elif m["proposed_lat_UNCONFIRMED"]:
            row.update(recovery="unconfirmed_proposal_only", basis="H1 decimal reinterpretation, not confirmed (see coordinate_issues.csv)")
        rec.append(row)
    W("coordinate_recovery_phase3.csv", rec)
    return dict(L=L, E=E, en=en_rows, nd=nd, rh=rh, rec=rec, **R)

if __name__ == "__main__":
    X = run()
    print("leela", len(X["L"]), collections.Counter((l["association_kind"], l["evidence_class"]) for l in X["L"]))
    print("edges", len(X["E"]), "enriched", len(X["en"]), "multi-class", sum(1 for e in X["en"] if e["n_new_classifications"] >= 2))
    print("new docs", len(X["nd"]), collections.Counter(v["status"] for v in X["nd"]))
    print("R/H", len(X["rh"]), collections.Counter(v["state_derived"] for v in X["rh"]))
    print("recovered", collections.Counter(r["recovery"] for r in X["rec"]))
