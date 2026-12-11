"""Geolocation pass for the documented places (research/kb/documented_places.jsonl) - a reversible overlay, the KB is not edited.

Precision tiers, best supported first (a village centre is NEVER an exact point):
  exact_feature_name_match  a named OSM / Wikidata / UPBTVP feature with the same normalised name and a compatible category, within
                            8 km of the settlement the source names (or the only such feature in Braj). Coordinates are that
                            feature's own. Identity rests on the name: verification = name_matched, not field-checked.
  approximate_near_anchor   the source's own words (claim text) place it beside/near/north of... a named feature that has exact
                            coordinates within 6 km of its settlement; only the anchor and a 1 km radius are recorded.
  village_level             the source names a village/town that resolves to one settlement point (alias or unique name within 50 km
                            of Mathura, or Census row with a matched OSM place). Only the settlement point is stored, as context.
  regional                  only a Census/district association (no point).
  unknown                   nothing locates it.
Output: research/kb/documented_places_geo.jsonl and out/internal/documented_places_geolocation.csv."""
import csv, json, re, collections
from .common import OUT, ROOT
from .p3_review import core
from . import p3_batch_match as M

R = ROOT / "data/braj-atlas/research"
STG = ROOT / "data/braj-atlas/staging"
COMPAT = {"temple": {"temple", "other_place_of_worship", "shrine", "heritage_structure", "other_heritage", "ashram_math", "baithak", "religious", "other", "temple"},
          "kund_sarovar": {"kund", "pond_lake", "well_baoli", "water", "pond_lake"}, "ghat": {"ghat"}, "forest_grove": {"forest_grove", "garden_park", "ecology"},
          "sacred_hill": {"other_heritage", "temple", "heritage_structure"}, "samadhi": {"samadhi", "temple", "heritage_structure", "other_heritage"},
          "ashram_bhajan_kutir": {"ashram_math", "temple", "baithak"}, "leela_sthal": {"temple", "kund", "ghat", "other_heritage", "forest_grove", "kund", "pond_lake"},
          "pilgrimage_stop": {"temple", "kund", "ghat", "other_heritage"}, "heritage_site": {"heritage_structure", "other_heritage", "temple"}, "other_documented": {"other_heritage", "heritage_structure"}}
GENERIC = {"", "temple", "mandir", "kund", "ghat", "tank", "shrine", "well", "pond", "grove", "baithak", "samadhi", "van", "ban"}
LINEAR = re.compile(r"canal|nahar|river|road|bridge|railway|highway|drain", re.I)
STOP = {"temple", "mandir", "devi", "shiv", "shiva", "hanuman", "natural", "kund", "ghat", "ram", "krishna", "radha", "ji", "baba", "the", "of", "mata", "ganesh", "sarovar", "tank", "well", "park", "school", "mound", "idgah", "ghats", "masjid", "mosque", "fort", "kot", "jama", "sarai", "tila", "garden", "pond", "lake"}
def _norm(t): return re.sub(r"[^a-z ]+", " ", t.lower().replace("-", " ")).split()
REL = re.compile(r"\b(north|south|east|west|beside|adjoin\w*|near|next to|bank of|close to|opposite|behind|side of)\b", re.I)

def run():
    docs = [json.loads(l) for l in open(R / "kb/documented_places.jsonl", encoding="utf-8")]
    claims = {}
    for l in open(R / "batch/claims_matched.jsonl", encoding="utf-8"):
        c = json.loads(l); claims[c["claim_id"]] = c
    cands, idx, sett = M.load_targets()
    byrec = {h["source_record_id"]: h for v in sett.values() for h in v}
    # pool of located named features
    pool = []
    for r in cands:
        if r["category"] in ("traditional_forest", "settlement") or not r["lat"]: continue
        for n in {r["name"], r["name_en"], r["name_hi"]}:
            k = core(n or "")
            if len(k) >= 3: pool.append((k, "master", r["candidate_id"], r["category"], float(r["lat"]), float(r["lon"]), r["name_en"] or r["name"]))
    seen = {p[2] for p in pool}
    for f, src in (("osm_pbf", "osm"), ("wikidata", "wikidata"), ("upbtvp_bdp", "upbtvp")):
        for l in open(STG / f"{f}.jsonl", encoding="utf-8"):
            r = json.loads(l)
            if not r.get("lat") or not r.get("name_raw") or (r.get("category_raw") or "").startswith("settlement"): continue
            rid = f"{f}:{r['source_record_id']}"
            for n in {r["name_raw"], r.get("name_en") or "", r.get("name_hi") or ""}:
                k = core(n or "")
                if len(k) >= 3: pool.append((k, src, rid, (r.get("category_raw") or "").lower(), float(r["lat"]), float(r["lon"]), r["name_raw"]))
    pidx = collections.defaultdict(list)
    for p in pool: pidx[p[0]].append(p)
    census = collections.defaultdict(list)
    for r in csv.DictReader(open(OUT / "internal/village_inventory.csv", encoding="utf-8-sig")):
        census[core(r["name"])].append(r)
    cats = {r["candidate_id"]: r for r in cands}
    named_anchor = [(core(p[6]), p) for p in pool if p[1] == "master" and len(core(p[6])) >= 4 and core(p[6]) not in GENERIC]
    resol = {}
    rp = R / "kb/settlement_resolutions.csv"
    if rp.exists():
        for r in csv.DictReader(open(rp, encoding="utf-8-sig")):
            if r["resolved_to"]: resol[r["settlement_context"].strip()] = r
    rows = []
    for d in docs:
        rs = resol.get((d["settlement_context"] or "").strip()) if not d.get("settlement_point_context") else None
        spt = byrec.get((d.get("settlement_point_context") or "").replace("osm_pbf:", "")) if d.get("settlement_point_context") else None
        how = "source-named point" if spt else ""
        if not spt and rs and rs["resolved_to"].startswith("osm_pbf:") and rs["confidence"] in ("high", "medium"):
            spt = byrec.get(rs["resolved_to"].replace("osm_pbf:", "")); how = f"reviewed settlement resolution ({rs['confidence']}: {rs['evidence'][:90]})"
        if not spt and d["settlement_context"]:
            for part in re.split(r"[,;/]", d["settlement_context"])[:2]:
                spt, how = M.resolve_settlement(part.strip(), sett)
                if spt: break
        out = {"doc_id": d["doc_id"], "name": d["name_as_printed"], "classification": d["classification"], "settlement_context": d["settlement_context"],
               "precision": "unknown", "lat": "", "lon": "", "anchor_or_feature": "", "settlement_point": "", "settlement_lat": "", "settlement_lon": "", "basis": "", "verification": "documented; not field-verified"}
        if spt:
            out.update(settlement_point="osm_pbf:" + spt["source_record_id"], settlement_lat=spt["lat"], settlement_lon=spt["lon"])
        names = [n for n in {core(d["name_as_printed"] or ""), core(d["modern_name"] or "")} if len(n) >= 3 and n not in GENERIC]
        compat = COMPAT.get(d["classification"], set())
        hits = {}
        for n in names:
            for p in pidx.get(n, []):
                if LINEAR.search(p[6] or "") or LINEAR.search(d["name_as_printed"] or ""): continue
                if compat and not any(c in (p[3] or "") or (p[3] or "") in c for c in compat): continue
                if spt and M.hav(float(spt["lat"]), float(spt["lon"]), p[4], p[5]) > 8: continue
                if not spt and not (26.5 < p[4] < 28.3 and 76.4 < p[5] < 78.6): continue
                hits[p[2]] = p
        if len(hits) == 1 and (spt or d["classification"] != "historical_settlement_name"):
            p = next(iter(hits.values()))
            out.update(precision="exact_feature_name_match", lat=p[4], lon=p[5], anchor_or_feature=f"{p[2]} ({p[6]}; {p[1]})",
                       basis="same normalised name and compatible category within 8 km of the named settlement" if spt else "only feature of this name and category in Braj", verification="name_matched; identity unconfirmed")
        elif len(hits) > 1:
            out["basis"] = f"{len(hits)} same-name features: ambiguous, not assigned"
        if out["precision"] == "unknown":
            text = " ".join(claims[c]["text"] for c in d["claims"] if c in claims)
            anchors = []
            if spt and REL.search(text):
                words = re.findall(r"[A-Za-zĀ-ɏ'-]+", text)
                grams = {core(" ".join(words[i:i + n])) for n in (1, 2, 3) for i in range(len(words) - n + 1)}
                for k, p in named_anchor:
                    w = _norm(p[6])
                    if not w or all(x in STOP for x in w) or k in names or k == core(d["settlement_context"].split(",")[0]): continue
                    if k in grams and M.hav(float(spt["lat"]), float(spt["lon"]), p[4], p[5]) <= 6: anchors.append(p)
            ids = {a[2] for a in anchors}
            if len(ids) == 1:
                a = anchors[0]
                out.update(precision="approximate_near_anchor", lat=a[4], lon=a[5], anchor_or_feature=f"{a[2]} ({a[6]})", basis="source text places it near this named feature; radius about 1 km, direction not applied")
            elif spt:
                out.update(precision="village_level", basis=f"settlement resolved by {how}; the place's own position inside it is unknown")
            elif d["settlement_context"] and any(r.get("borrowed_lat") for r in census.get(core(re.sub(r"(pargana|parganah|town|village)", "", d["settlement_context"].split(",")[0], flags=re.I)), [])) and len({(r["borrowed_lat"], r["borrowed_lon"]) for r in census.get(core(re.sub(r"(pargana|parganah|town|village)", "", d["settlement_context"].split(",")[0], flags=re.I)), []) if r.get("borrowed_lat")}) == 1:
                r0 = next(r for r in census.get(core(re.sub(r"(pargana|parganah|town|village)", "", d["settlement_context"].split(",")[0], flags=re.I)), []) if r.get("borrowed_lat"))
                out.update(precision="village_level", settlement_point="census:" + r0["name"], settlement_lat=r0["borrowed_lat"], settlement_lon=r0["borrowed_lon"],
                           basis=f"Census 2011 village/town '{r0['name']}' ({r0['district_2011']}) matched to an OSM place by the census pipeline; the place's own position is unknown")
            elif rs and rs["resolved_to"].startswith("census:"):
                out.update(precision="regional", basis=f"reviewed settlement resolution to Census row {rs['resolved_to'][7:]} ({rs['confidence']} confidence; {rs['district']}, {rs['state']}); no coordinates for that row, so no point")
            elif rs and rs["resolved_to"].startswith("osm_pbf:"):
                out.update(precision="regional", basis=f"reviewed settlement resolution to {rs['modern_name']} ({rs['confidence']} confidence, not verified enough for a point); district {rs['district']}")
            elif d["settlement_context"]:
                ch = census.get(core(d["settlement_context"].split(",")[0])) or []
                dist = {c["district_2011"] for c in ch}
                if len(dist) == 1 and ch[0]["in_documented_braj_district"] in ("True", "TRUE", "true", "1", "yes"):
                    out.update(precision="regional", basis=f"Census name match, district {next(iter(dist))} (no point)")
                else:
                    out["basis"] = "settlement context did not resolve to one place"
        rows.append(out)
    with open(R / "kb/documented_places_geo.jsonl", "w", encoding="utf-8") as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    with open(OUT / "internal/documented_places_geolocation.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    return dict(collections.Counter(r["precision"] for r in rows))

if __name__ == "__main__":
    print(run())
