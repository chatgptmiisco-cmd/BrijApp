"""Local point-in-polygon admin derivation (no network): OSM district (admin_level=5) polygons from the PBFs.
State of each district: polygon test against UP/Haryana state polygons; for districts outside both (Rajasthan, whose state relation is
truncated at Geofabrik zone borders) the state comes from the earlier Overpass area results (empirical majority). DERIVED data, not LGD."""
import json, glob, collections
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
from shapely.prepared import prep
from .common import RAW, OUT, log
from .schema import STAGING

def polys():
    d, st = {}, {}
    for f in glob.glob(str(RAW / "geofabrik" / "*.admin.geojsonseq")):
        for l in open(f, encoding="utf-8"):
            l = l.lstrip("\x1e").strip()
            if not l: continue
            ft = json.loads(l); p = ft["properties"]
            if p.get("boundary") != "administrative": continue
            g = shape(ft["geometry"])
            if p.get("admin_level") == "5": d[p["@id"]] = (p.get("name") or p.get("name:en"), g)
            elif p.get("admin_level") == "4": st[p["@id"]] = (p.get("name"), g)
    return d, st

def run():
    dist, state = polys()
    emp = collections.defaultdict(collections.Counter)
    f = OUT / "osm_admin_derived.json"
    if f.exists():
        for v in json.loads(f.read_text(encoding="utf-8")).values():
            if v.get("district") and v.get("state"): emp[v["district"]][v["state"]] += 1
    d2s = {}
    for i, (nm, g) in dist.items():
        c = g.representative_point(); s = next((n for n, sg in state.values() if sg.contains(c)), None)
        if not s and emp.get(nm): s = emp[nm].most_common(1)[0][0]
        d2s[i] = s
    items = list(dist.items()); tree = STRtree([g for _, (_, g) in items]); prepd = [prep(g) for _, (_, g) in items]
    out = {}
    for src in ("osm_pbf",):
        for l in open(STAGING / f"{src}.jsonl", encoding="utf-8"):
            r = json.loads(l)
            if r["lat"] is None: continue
            pt = Point(r["lon"], r["lat"])
            for ix in tree.query(pt):
                if prepd[ix].contains(pt):
                    i, (nm, _) = items[ix]; out[r["source_record_id"]] = {"district": nm, "state": d2s[i]}; break
    (OUT / "osm_pbf_admin_derived.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    (OUT / "district_state_table.json").write_text(json.dumps({nm: d2s[i] for i, (nm, _) in dist.items()}, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    log("admin_local", mapped=len(out), districts=len(dist)); return out

if __name__ == "__main__":
    run()
