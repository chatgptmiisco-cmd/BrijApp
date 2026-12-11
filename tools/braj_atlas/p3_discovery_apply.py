"""Apply discovery-queue classifications (research/batch/discovery_out/*.jsonl) reversibly.

* existing_candidate / osm_settlement with confidence high|medium -> data/braj-atlas/research/batch/discovery_links.json, which the
  matcher applies as reviewed links for the claims of that queue entry (logged; revert by deleting the entry).
* census_village -> link only when the Census row carries an OSM place match (borrowed coordinates); otherwise documented without
  coordinates.
* new_place_no_coordinates (and settlement/existing resolutions with low confidence) -> knowledge-base record DOC-#### in
  research/kb/documented_places.jsonl: names, class, settlement context, claims, no coordinates.
* not_a_place / outside_braj / duplicate_of_queue / unresolved -> recorded in research/kb/discovery_decisions.csv only.
"""
import csv, json, glob, collections
from .common import OUT, ROOT

B = ROOT / "data/braj-atlas/research/batch"
KB = ROOT / "data/braj-atlas/research/kb"

def run():
    packs = {e["queue_key"]: e for f in sorted(glob.glob(str(B / "discovery_packs/dq_*.json"))) for e in json.load(open(f, encoding="utf-8"))}
    rows = []
    for f in sorted(glob.glob(str(B / "discovery_out/dq_*.jsonl"))):
        for l in open(f, encoding="utf-8"):
            if l.strip():
                try: rows.append(json.loads(l))
                except json.JSONDecodeError: pass
    mrows = list(csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")))
    cand_ids = {r["candidate_id"] for r in mrows}
    primary = {r["candidate_id"]: (r["dup_of"] or r["candidate_id"]) for r in mrows}
    census = {}
    for r in csv.DictReader(open(OUT / "internal/village_inventory.csv", encoding="utf-8-sig")):
        census.setdefault(r["name"].lower(), []).append(r)
    links, docs, dec = {}, [], []
    for r in rows:
        qk = r["queue_key"]; res = r.get("resolution") or {}; typ = res.get("type"); conf = res.get("confidence"); tgt = (res.get("target_id") or "").strip()
        tgt = primary.get(tgt, tgt)  # reviewed duplicates resolve to their canonical primary
        e = packs.get(qk, {}); claim_ids = [c["id"] for c in e.get("claims", [])]
        action = typ
        if typ in ("existing_candidate", "osm_settlement") and conf in ("high", "medium") and (tgt in cand_ids or tgt.startswith(("osm_pbf:", "VAN-"))):
            for cid in claim_ids: links[cid] = {"target": tgt, "queue_key": qk, "confidence": conf, "evidence": res.get("evidence", ""), "classification": r.get("classification")}
            action = f"linked:{tgt}"
        elif typ == "census_village":
            nm = tgt.split("+")[0].split(",")[0].strip().lower()
            c = (census.get(nm) or [None])[0]
            if c and c.get("matched_osm_place") and conf in ("high", "medium"):
                action = f"census_village_no_osm_link_used:{c['name']}"  # census rows give borrowed coords only; keep as documented
            typ = "new_place_no_coordinates"
        if typ in ("new_place_no_coordinates",) or (typ in ("existing_candidate", "osm_settlement") and conf == "low"):
            docs.append({"doc_id": f"DOC-{len(docs) + 1:04d}", "queue_key": qk, "name_as_printed": r.get("place_printed"), "modern_name": r.get("modern_name", ""),
                         "hindi_name": r.get("hindi_name", ""), "gujarati_name": r.get("gujarati_name", ""), "names_status": "transliteration - review",
                         "classification": r.get("classification"), "settlement_context": e.get("settlement_printed", ""),
                         "settlement_point_context": (e.get("settlement_point") or [None])[0], "candidate_hint": tgt if typ != "new_place_no_coordinates" else "",
                         "claims": claim_ids, "sources": sorted({c["src"] for c in e.get("claims", [])}), "coordinates": None,
                         "location_status": "documented without coordinates (located only by the settlement named in the source)" if e.get("settlement_point") else "documented without coordinates",
                         "evidence": res.get("evidence", ""), "notes": r.get("notes", "")})
            action = f"documented:{docs[-1]['doc_id']}"
        dec.append({"queue_key": qk, "place_printed": r.get("place_printed"), "settlement": e.get("settlement_printed", ""), "classification": r.get("classification"),
                    "resolution_type": res.get("type"), "target_id": tgt, "confidence": conf, "action": action, "evidence": res.get("evidence", ""), "notes": r.get("notes", "")})
    # cross-pack de-duplication: same normalised name (modern or printed) in the same settlement context -> one record
    from .p3_review import core
    merged, seen = [], {}
    for d in docs:
        key = (core(d["modern_name"] or d["name_as_printed"] or ""), core((d["settlement_context"] or "").split(",")[0]) or (d["settlement_point_context"] or ""))
        if key[0] and key in seen:
            m = seen[key]; m["claims"] = sorted(set(m["claims"]) | set(d["claims"])); m["sources"] = sorted(set(m["sources"]) | set(d["sources"]))
            m.setdefault("merged_queue_keys", []).append(d["queue_key"])
            for x in dec:
                if x["action"] == f"documented:{d['doc_id']}": x["action"] = f"documented:{m['doc_id']} (merged)"
        else:
            seen[key] = d; merged.append(d)
    for i, d in enumerate(merged, 1):
        old = d["doc_id"]; d["doc_id"] = f"DOC-{i:04d}"
        for x in dec:
            if x["action"].startswith(f"documented:{old}"): x["action"] = x["action"].replace(old, d["doc_id"])
    docs = merged
    KB.mkdir(parents=True, exist_ok=True)
    (B / "discovery_links.json").write_text(json.dumps(links, ensure_ascii=False, indent=0), encoding="utf-8")
    with open(KB / "documented_places.jsonl", "w", encoding="utf-8") as f:
        for d in docs: f.write(json.dumps(d, ensure_ascii=False) + "\n")
    with open(KB / "discovery_decisions.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(dec[0])); w.writeheader(); w.writerows(dec)
    return {"classified": len(rows), "of_queue": len(packs), "by_classification": dict(collections.Counter(r.get("classification") for r in rows)),
            "by_resolution": dict(collections.Counter((r.get("resolution") or {}).get("type") for r in rows)),
            "claims_linked": len(links), "linked_targets": len({v["target"] for v in links.values()}), "documented_places_created": len(docs)}

if __name__ == "__main__":
    print(run())
