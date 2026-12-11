"""Scripture index: every Bhagavata (Skandha 10) and Garga Samhita record, its explicit places and its later-tradition identifications.

Output (internal): research/batch/scripture/scripture_index.csv (one row per record), scripture_place_links.csv (one row per
later-tradition identification, with the canonical place it can be matched to, if exactly one), plus scripture_summary.json.
Rules: the text's own place forms are never turned into modern places; only the record's `braj_locations_by_later_tradition` names are
matched, uniquely, by normalised name; ambiguous or missing names go to the review column. Evidence class is scripture_as_cited."""
import csv, json, glob, collections
from .common import OUT, ROOT
from .p3_review import core

S = ROOT / "data/braj-atlas/research/batch/scripture"

def run():
    m = [r for r in csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")) if not r["dup_of"]]
    idx = collections.defaultdict(set)
    for r in m:
        for n in (r["name_en"], r["name"]):
            k = core(n or "")
            if k: idx[k].add((r["candidate_id"], r["category"]))
    recs = []
    for f in sorted(glob.glob(str(S / "*.jsonl"))):
        for i, l in enumerate(open(f, encoding="utf-8"), 1):
            if l.strip():
                r = json.loads(l); r["_file"] = f.replace("\\", "/").split("/")[-1]; r["_line"] = i; recs.append(r)
    rows, links = [], []
    for r in recs:
        ref = r["ref"]; rid = f'{r["_file"]}:{r["_line"]}'
        rows.append({"record": rid, "work": r["work"], "division": ref["division"], "chapter": ref["chapter"], "verses": ref["verses"], "leela": r["leela"],
                     "places_in_text": "; ".join(f'{p["as_printed_iast"]} ({p.get("verse","")})' for p in r.get("places_in_text", [])),
                     "later_tradition_names": "; ".join(x["name"] for x in r.get("braj_locations_by_later_tradition", [])), "status": r["interpretation_status"]})
        for x in r.get("braj_locations_by_later_tradition", []):
            base = x["name"].split("(")[0].strip()
            hit = idx.get(core(base), set())
            links.append({"record": rid, "ref": f'{ref["division"]} {ref["chapter"]}.{ref["verses"]}', "leela": r["leela"], "later_tradition_name": x["name"],
                          "canonical_id": next(iter(hit))[0] if len(hit) == 1 else "", "n_candidates": len(hit),
                          "evidence_class": "scripture_as_cited (text) + later-tradition identification (not stated by the text)",
                          "review": "unique name match; confirm identity" if len(hit) == 1 else ("ambiguous: several canonical places share this name" if hit else "no canonical match")})
    for name, data in (("scripture_index.csv", rows), ("scripture_place_links.csv", links)):
        with open(S / name, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(data[0])); w.writeheader(); w.writerows(data)
    summ = {"records": len(rows), "by_work": dict(collections.Counter(r["work"] for r in recs)),
            "by_file": dict(collections.Counter(r["_file"] for r in recs)), "later_tradition_links": len(links),
            "unique_match": sum(1 for x in links if x["n_candidates"] == 1), "ambiguous": sum(1 for x in links if x["n_candidates"] > 1), "no_match": sum(1 for x in links if x["n_candidates"] == 0),
            "explicit_place_mentions": sum(len(r.get("places_in_text", [])) for r in recs)}
    (S / "scripture_summary.json").write_text(json.dumps(summ, indent=1), encoding="utf-8")
    return summ

if __name__ == "__main__":
    print(run())
