"""Independent assessment of the Braj Dham Seva Trust (thebraj.org) 'digital registry' claim: compare its published coordinates with OSM."""
import json, csv, re, collections, statistics
from .common import OUT, DATA
from .names import skeleton, token_compare
from .p3_match import load_pool, hav, skv, _ratio, _plain
from .p3_build import W

def run():
    cands, sett = load_pool()
    pages = json.load(open(DATA / "staging/_thebraj_pages.json", encoding="utf-8"))
    rows = []
    for p in pages:
        if not p["geo"]: continue
        slug = p["url"].rsplit("/", 1)[1]; kind = "van" if "/vans/" in p["url"] else "kund" if "/kunds/" in p["url"] else "ghat" if "/ghats/" in p["url"] else "town/dham"
        g = p["geo"][0]; lat, lon = g[1], g[2]
        base = re.sub(r"-(maholi|tarauli|bati|kama|khaira|kamyavan|forest|gokul|forest)$", "", slug).replace("-", " ")
        nm = {"vimal-kund-kamyavan": "Vimal Kund", "brahmand-ghat-gokul": "Brahmand Ghat", "kusum-sarovar": "Kusum Sarovar", "manasi-ganga": "Manasi Ganga", "radha-kund": "Radha Kund", "shyam-kund": "Shyam Kund", "shantanu-kund": "Shantanu Kund", "vishram-ghat": "Vishram Ghat", "kesi-ghat": "Kesi Ghat"}.get(slug, base.title())
        best = None
        pool = "sett" if kind == "town/dham" else "cand"
        if kind == "van" and slug not in ("nidhivan", "seva-kunj"): pool = None   # a van has no single OSM counterpart; see forests inventory
        if pool == "cand":
            for c in cands:
                if not c["name"]: continue
                m, oa, ob = token_compare(nm, c["name"])
                if m and not oa and not ob and _plain(nm) == _plain(c["name"]):
                    d = hav((lat, lon), (c["lat"], c["lon"]))
                    if best is None or d < best[0]: best = (d, "candidate " + c["candidate_id"], c["name"])
        elif pool == "sett":
            for r in sett:
                if skv(r["name_raw"]) == skv(nm) and _ratio(nm, r["name_raw"]) >= 0.85:
                    d = hav((lat, lon), (r["lat"], r["lon"]))
                    if best is None or d < best[0]: best = (d, "osm settlement " + r["source_record_id"], r["name_raw"])
        rows.append({"trust_page": p["url"], "kind": kind, "name_used_for_comparison": nm, "trust_lat": lat, "trust_lon": lon, "trust_decimals": len(str(lat).split(".")[-1]),
                     "nearest_same_name_osm_record": best[1] if best else "", "osm_name": best[2] if best else "", "distance_km": round(best[0], 3) if best else ""})
    W("trust_registry_coordinate_check.csv", rows)
    ds = [r["distance_km"] for r in rows if r["distance_km"] != ""]
    return rows, ds

if __name__ == "__main__":
    rows, ds = run()
    print(len(rows), "compared", len(ds), "median km", statistics.median(ds) if ds else None, "within 0.5km", sum(1 for d in ds if d <= .5), "over 2km", sum(1 for d in ds if d > 2))
    for r in rows: print(r["kind"], r["name_used_for_comparison"], r["trust_lat"], r["trust_lon"], "=>", r["osm_name"], r["distance_km"])
