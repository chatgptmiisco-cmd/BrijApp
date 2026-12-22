"""Load the gazetteer claims (research/batch/claims_new/*.jsonl; Drake-Brockman 1905/1911, Gurgaon 1884, Powlett 1878) as new documented places.

* every claim gets an ID '<source>:<line>' and is appended to claims_matched.jsonl with match.target = None (idempotent: earlier gaz_ entries are replaced)
* summary rows with already_known == 'no' become DOC records (origin 'gazetteer'); 'yes' and 'maybe' rows are NOT created (they may be parts of known places)
  and are left in new_places_summary.csv for review. No coordinates, no Hindi/Gujarati names are invented here.
Run after p3_batch_match.run() and p3_discovery_apply.run() (both regenerate their files)."""
import csv, json, glob, collections
from .common import ROOT

B = ROOT / "data/braj-atlas/research/batch"
KB = ROOT / "data/braj-atlas/research/kb"
CLS = {"tomb/mosque/dargah": "heritage_site", "temple/shrine": "temple", "other": "other_documented", "town": "historical_settlement_name", "village": "historical_settlement_name",
       "kund/tank/spring": "kund_sarovar", "fort/palace": "heritage_site", "river": "other_documented", "monument": "heritage_site", "van/grove": "forest_grove", "temple": "temple", "shrine": "temple", "tomb": "heritage_site", "mosque": "heritage_site", "dargah": "heritage_site", "fort": "heritage_site", "palace": "heritage_site", "cenotaph": "heritage_site", "sarai": "heritage_site", "gate": "heritage_site", "baoli": "kund_sarovar", "tank": "kund_sarovar", "kund": "kund_sarovar", "lake": "kund_sarovar", "tank/lake": "kund_sarovar", "mound": "heritage_site", "archaeological site": "heritage_site", "inscription": "other_documented", "fair": "other_documented", "baithak": "pilgrimage_stop", "ghat": "ghat", "samadhi": "samadhi", "hill": "sacred_hill"}

def load_new_claims():
    out = {}
    for f in sorted(glob.glob(str(B / "claims_new/*.jsonl"))):
        for i, l in enumerate(open(f, encoding="utf-8"), 1):
            if not l.strip(): continue
            c = json.loads(l)
            cid = f"{c['src']}:{i}"
            assert cid not in out, f"duplicate claim id {cid}: two files share src {c['src']}"
            out[cid] = {**c, "claim_id": cid, "match": {"target": None}}
    return out

def run():
    new = load_new_claims()
    # claims_matched: drop earlier gazetteer entries, append the current ones
    cm = B / "claims_matched.jsonl"
    keep = [l for l in open(cm, encoding="utf-8") if l.strip() and not json.loads(l)["claim_id"].startswith("gaz_")]
    with open(cm, "w", encoding="utf-8") as f:
        for l in keep: f.write(l if l.endswith("\n") else l + "\n")
        for c in new.values(): f.write(json.dumps(c, ensure_ascii=False) + "\n")
    by_place = collections.defaultdict(list)
    for cid, c in new.items(): by_place[(c["src"], c["place_printed"])].append(cid)
    kbp = KB / "documented_places.jsonl"
    docs = [json.loads(l) for l in open(kbp, encoding="utf-8") if l.strip()]
    keep_ids = {(d["sources"][0], d["name_as_printed"]): d["doc_id"] for d in docs if d.get("origin") == "gazetteer"}   # stable ids across rebuilds
    docs = [d for d in docs if d.get("origin") != "gazetteer"]
    n = max(int(d["doc_id"].split("-")[1]) for d in docs)
    n = max([n] + [int(v.split("-")[1]) for v in keep_ids.values()])
    added = 0
    rows = [r for f in sorted(glob.glob(str(B / "claims_new/new_places_*.csv")), key=lambda x: (not x.endswith("new_places_summary.csv"), x)) for r in csv.DictReader(open(f, encoding="utf-8"))]
    seen = set()
    for r in rows:
        if r["already_known"] != "no": continue
        if (r["source_id"], r["place_printed"]) in seen: continue
        seen.add((r["source_id"], r["place_printed"]))
        ids = by_place.get((r["source_id"], r["place_printed"]))
        if not ids: continue
        did = keep_ids.get((r["source_id"], r["place_printed"]))
        if not did: n += 1; did = f"DOC-{n:04d}"
        added += 1
        docs.append({"doc_id": did, "origin": "gazetteer", "queue_key": "", "name_as_printed": r["place_printed"], "modern_name": "", "hindi_name": "", "gujarati_name": "",
                     "names_status": "none yet - transliteration pending review", "classification": CLS.get(r["category"], "other_documented"), "settlement_context": r["settlement"],
                     "settlement_point_context": None, "candidate_hint": "", "claims": ids, "sources": [r["source_id"]], "coordinates": None,
                     "district": r["district"], "state": r["state"], "location_status": "documented without coordinates (located only by the settlement named in the source)" if r["settlement"] else "documented without coordinates",
                     "evidence": f"{r['source_id']} {r['page']}", "notes": r["compared_to"]})
    # ---- integrate "already known" rows: attach the gazetteer claims to the single existing target named in compared_to
    # (never to gazetteer-origin DOCs, whose numbers are only stable within this file)
    import re
    orig_docs = {d["doc_id"]: d for d in docs if d.get("origin") != "gazetteer"}
    linked = collections.Counter(); target_of = {}; maybe = []
    for r in rows:
        ids = by_place.get((r["source_id"], r["place_printed"])) or []
        if r["already_known"] == "maybe": maybe.append(r)
        if r["already_known"] != "yes" or not ids: continue
        t = {x for x in re.findall(r"(?:DOC-\d{4}|BRJ-\d{5}|osm_pbf:node/\d+)", r["compared_to"]) if x.startswith(("BRJ", "osm_pbf")) or x in orig_docs}
        if len(t) != 1: linked["skipped_not_single_target"] += 1; continue
        t = next(iter(t))
        if t.startswith("DOC-"):
            orig_docs[t]["claims"] = sorted(set(orig_docs[t]["claims"]) | set(ids)); linked["to_documented_place"] += 1
        else:
            for cid in ids: target_of[cid] = t
            linked["to_canonical_or_settlement"] += 1
    if target_of:
        lines = []
        for l in open(cm, encoding="utf-8"):
            if not l.strip(): continue
            c = json.loads(l)
            if c["claim_id"] in target_of: c["match"] = {"target": target_of[c["claim_id"]], "method": "gazetteer_known_row", "settlement_attach": None}
            lines.append(json.dumps(c, ensure_ascii=False))
        open(cm, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    with open(KB / "gazetteer_maybe_review.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(maybe[0]) if maybe else ["place_printed"]); w.writeheader(); w.writerows(maybe)
    with open(kbp, "w", encoding="utf-8") as f:
        for d in docs: f.write(json.dumps(d, ensure_ascii=False) + "\n")
    return {"known_rows": dict(linked), "maybe_rows_queued_for_review": len(maybe), "claims_loaded": len(new), "documented_places_added": added, "documented_places_total": len(docs)}

if __name__ == "__main__":
    print(run())
