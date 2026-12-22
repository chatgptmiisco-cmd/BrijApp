"""OSM Overpass tile manifest built from files on disk + manifest.jsonl + pipeline.log.jsonl (no invented values).
Columns: tile bounds, query category, attempts, HTTP statuses seen, parse status, record count, completion status, failure reason."""
import json, csv, collections
from .common import ROOT, OUT, RAW
from .scope import tiles
from .ingest_osm import THEMES

def run():
    man = [json.loads(l) for l in open(ROOT / "data/braj-atlas/manifest.jsonl", encoding="utf-8")]
    log = [json.loads(l) for l in open(ROOT / "data/braj-atlas/pipeline.log.jsonl", encoding="utf-8")]
    by = collections.defaultdict(list)
    for m in man:
        if m["source"] == "osm": by[m["path"].split("/")[-1].replace(".tmp", "")].append(m)
    fails = collections.defaultdict(list)
    for e in log:
        if e["event"] == "osm_job_failed": fails[e["name"]].append(e["error"])
    tl = list(tiles()); rows = []
    jobs = [(f"{t}_t{i}.json", t, tl[i]) for t in THEMES for i in range(len(tl))] + [("parikrama_routes.json", "parikrama", None)]
    for name, cat, bb in jobs:
        p = RAW / "osm" / name; ms = by.get(name, []); parse, n, reason = "missing", None, ""
        if p.exists():
            try:
                b = json.loads(p.read_text(encoding="utf-8")); n = len(b.get("elements", []))
                parse = "ok"; 
                if "remark" in b: parse, reason = "remark_present", b["remark"][:120]
            except Exception as ex: parse, reason = "unparseable", str(ex)[:100]
        att = len([m for m in ms if m["http_status"]]) + len(fails.get(name, []))
        st = sorted({m["http_status"] for m in ms if m.get("http_status")} | {int(x.split("HTTP ")[1][:3]) for x in fails.get(name, []) if "HTTP " in x})
        complete = parse == "ok" and p.exists()
        rows.append({"file": name, "query_category": cat, "south": bb[0] if bb else "", "west": bb[1] if bb else "", "north": bb[2] if bb else "", "east": bb[3] if bb else "",
                     "attempts": att, "failed_attempts": len(fails.get(name, [])), "http_statuses_seen": " ".join(map(str, st)), "parse_status": parse, "element_count": n,
                     "completion_status": "complete" if complete else "incomplete", "failure_reason": "; ".join(sorted(set(fails.get(name, []))))[:200] or reason,
                     "sha256": ms[-1]["sha256"] if ms else "", "retrieved_at": ms[-1]["retrieved_at"] if ms else ""})
    with open(OUT / "osm_tile_manifest.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    xc = json.load(open(OUT / "osm_overpass_vs_pbf.json", encoding="utf-8")) if (OUT / "osm_overpass_vs_pbf.json").exists() else {}
    summ = {"tiles": len(rows), "complete": sum(r["completion_status"] == "complete" for r in rows), "incomplete": [r["file"] for r in rows if r["completion_status"] != "complete"],
            "tiles_with_retries": [r["file"] for r in rows if r["failed_attempts"]], "total_elements": sum(r["element_count"] or 0 for r in rows), "pbf_crosscheck": xc,
            "note": "Overpass tile files are NOT a completeness proof; the independent check is the Geofabrik PBF cross-check (pbf_crosscheck)."}
    (OUT / "osm_tile_manifest_summary.json").write_text(json.dumps(summ, indent=1, ensure_ascii=False), encoding="utf-8")
    return summ
if __name__ == "__main__":
    s = run(); print({k: v for k, v in s.items() if k != "pbf_crosscheck"}); print(json.dumps(s["pbf_crosscheck"])[:600])
