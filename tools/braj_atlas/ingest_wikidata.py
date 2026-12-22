"""Wikidata (CC0) entities with coordinates inside the provisional scope -> raw JSON -> staging.

Preserves QID, coordinates, labels (en/hi/gu), instance-of (P31) QIDs+labels, located-in (P131) and the
retrieval date. Wikidata statements are NOT treated as verified. Only items with an instance-of class are kept
raw; relevance filtering happens in normalisation (classify.py), never by guessing here.
"""
from __future__ import annotations
import json, sys
from .common import ROOT, fetch, log
from .schema import record, write_staging
from .scope import BBOX, SCOPE_VERSION, tiles

ENDPOINT = "https://query.wikidata.org/sparql"

def query(bb):
    s, w, n, e = bb
    return f"""SELECT ?item ?coord
  (SAMPLE(?en) AS ?label_en) (SAMPLE(?hi) AS ?label_hi) (SAMPLE(?gu) AS ?label_gu)
  (GROUP_CONCAT(DISTINCT STRAFTER(STR(?inst),"/entity/");separator="|") AS ?instances)
  (GROUP_CONCAT(DISTINCT ?instLabel;separator="|") AS ?instance_labels)
  (SAMPLE(?adminLabel) AS ?located_in) (SAMPLE(?osmrel) AS ?osm_relation)
WHERE {{
  SERVICE wikibase:box {{ ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "Point({w} {s})"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point({e} {n})"^^geo:wktLiteral . }}
  OPTIONAL {{ ?item rdfs:label ?en FILTER(LANG(?en)="en") }}
  OPTIONAL {{ ?item rdfs:label ?hi FILTER(LANG(?hi)="hi") }}
  OPTIONAL {{ ?item rdfs:label ?gu FILTER(LANG(?gu)="gu") }}
  OPTIONAL {{ ?item wdt:P31 ?inst . ?inst rdfs:label ?instLabel FILTER(LANG(?instLabel)="en") }}
  OPTIONAL {{ ?item wdt:P131 ?admin . ?admin rdfs:label ?adminLabel FILTER(LANG(?adminLabel)="en") }}
  OPTIONAL {{ ?item wdt:P402 ?osmrel }}
}} GROUP BY ?item ?coord"""

def fetch_all(dry_run=False):
    for i, bb in enumerate(tiles(2, 2)):
        name = f"wd_t{i}.json"
        if (ROOT / "data/braj-atlas/raw/wikidata" / name).exists() and "--refresh" not in sys.argv:
            log("wd_cached", name=name); continue
        fetch(ENDPOINT, "wikidata", name, params={"query": query(bb), "format": "json"},
              headers={"Accept": "application/sparql-results+json"}, timeout=300, dry_run=dry_run)

def parse():
    rows = [json.loads(l) for l in open(ROOT / "data/braj-atlas/manifest.jsonl", encoding="utf-8")]
    latest = {r["path"]: r for r in rows if r["source"] == "wikidata"}
    out = {}
    for path, m in latest.items():
        for b in json.loads((ROOT / path).read_text(encoding="utf-8"))["results"]["bindings"]:
            qid = b["item"]["value"].rsplit("/", 1)[1]
            if qid in out: continue
            lon, lat = (float(x) for x in b["coord"]["value"][6:-1].split())
            v = lambda k: b.get(k, {}).get("value")
            out[qid] = record("wikidata", qid, name_raw=v("label_en") or v("label_hi") or v("label_gu"), name_en=v("label_en"),
                name_hi=v("label_hi"), category_raw=v("instance_labels"), lat=lat, lon=lon,
                coord_source="Wikidata P625 (unverified community statement)", source_url=f"https://www.wikidata.org/wiki/{qid}",
                retrieved_at=m["retrieved_at"], sha256=m["sha256"], license="CC0-1.0",
                tags={"name:gu": v("label_gu"), "instance_of": (v("instances") or "").split("|"), "located_in": v("located_in"),
                      "osm_relation_P402": v("osm_relation")}, evidence={"scope": SCOPE_VERSION})
    write_staging("wikidata", list(out.values()))
    log("wikidata_staged", records=len(out))
    return list(out.values())

if __name__ == "__main__":
    fetch_all("--dry-run" in sys.argv)
    if "--dry-run" not in sys.argv: parse()
