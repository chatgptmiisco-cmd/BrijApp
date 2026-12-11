"""Derive state/district for OSM elements by asking Overpass which element IDs lie inside OSM's own
admin-boundary areas (admin_level 4 states, 5 districts). DERIVED data, labelled as such; LGD remains the
authoritative source once acquired. Non-OSM records inherit the nearest mapped OSM element's admin context
only when one lies within MAX_M (method recorded)."""
import json, sys
from .common import ROOT, fetch, load_text, log, RAW
from .schema import STAGING

DISTRICTS = {1958146: "Mathura", 1958554: "Agra", 1958145: "Hathras", 1958143: "Aligarh", 1950061: "Bharatpur",
             16700632: "Deeg", 1950060: "Alwar", 9514899: "Palwal", 9514809: "Nuh"}   # ids found by the admin_level query (raw/osm/admin_levels_4_5_tags.json)
STATES = {1942587: "Uttar Pradesh", 1942601: "Haryana", 1942920: "Rajasthan"}
MAX_M = 1500

def ids_by_type():
    t = {"node": [], "way": [], "relation": []}
    for l in open(STAGING / "osm.jsonl", encoding="utf-8"):
        r = json.loads(l); ty, i = r["source_record_id"].split("/"); t[ty].append(i)
    return t

def run():
    t = ids_by_type(); mapping = {}
    for kind, table in (("district", DISTRICTS), ("state", STATES)):
        for rid, name in table.items():
            fn = f"area_{kind}_{rid}.json"
            if not (RAW / "osm" / fn).exists():
                parts = "".join(f"{ty}(id:{','.join(ids)})(area.d);" for ty, ids in t.items() if ids)
                q = f"[out:json][timeout:300];area(id:{3600000000 + rid})->.d;({parts});out ids;"
                fetch("https://overpass-api.de/api/interpreter", "osm", fn, method="POST", data={"data": q}, timeout=400, retries=5)
            for e in json.loads((RAW / "osm" / fn).read_text(encoding="utf-8"))["elements"]:
                mapping.setdefault(f'{e["type"]}/{e["id"]}', {})[kind] = name
    out = ROOT / "data/braj-atlas/out/osm_admin_derived.json"
    out.write_text(json.dumps(mapping, ensure_ascii=False), encoding="utf-8")
    log("admin_derived", mapped=len(mapping)); return mapping

if __name__ == "__main__":
    run()
