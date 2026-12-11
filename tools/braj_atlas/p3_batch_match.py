"""Source-first batch: match extracted claims (research/batch/claims/*.jsonl) to canonical places.

Canonical targets:
  * located candidates (corrected view; reviewed duplicates resolve to their primary),
  * the 7 VAN representative points (forests),
  * OSM settlement nodes (towns/villages), id 'osm_pbf:node/N'.
Rules (conservative; a wrong link is worse than no link):
  * town/village claims -> a settlement node with the same name core; if several share the name, the one nearest Mathura's
    Braj core is NOT chosen automatically - the claim goes to the discovery queue as ambiguous.
  * other kinds -> a candidate whose name core equals (or is >=0.9 similar to) the claim's name/alt/modern guess, in a compatible
    category, AND within 4 km of the settlement named in the claim when that settlement resolves; with no resolvable
    settlement the name must be unique among compatible candidates.
Unmatched places go to the discovery queue with all their claims. Nothing is created in the master."""
import csv, json, math, re, difflib, collections
from .common import OUT, ROOT
from .p3_review import core

B = ROOT / "data/braj-atlas/research/batch"
KCATS = {"kund": {"kund", "pond_lake", "well_baoli"}, "ghat": {"ghat"}, "temple": {"temple", "other_place_of_worship", "shrine", "heritage_structure", "other_heritage", "ashram_math", "baithak"},
         "van": {"forest_grove", "garden_park", "temple", "traditional_forest"}, "upvan": {"forest_grove", "garden_park", "temple"}, "samadhi": {"samadhi", "temple", "heritage_structure", "other_heritage"},
         "baithak": {"baithak", "temple"}, "ashram": {"ashram_math", "temple"}, "monument": {"heritage_structure", "other_heritage", "temple", "samadhi"},
         "hill": {"temple", "heritage_structure", "other_heritage"}, "tree": {"temple", "forest_grove", "other_heritage"}, "other": {"temple", "kund", "ghat", "heritage_structure", "other_heritage"}}
GENERIC = {"", "temple", "mandir", "kund", "ghat", "tank", "shrine", "well", "pond", "grove"}

# Historical / source spellings -> OSM settlement node, each checked by name and location (2026-12-10).
ALIASES = {"node/617987467": ["Brinda-ban", "Brindaban", "Vrindavana", "Vrindavan", "Brindavan"], "node/6173925608": ["Maha-ban", "Mahavana", "Mahaban"],
           "node/6281738783": ["Kosi", "Kosi Kalan"], "node/1838401830": ["Kamyavana", "Kam-ban", "Kamavana", "Kama", "Kaman", "Kamyavana (Kamavana)"],
           "node/3429749321": ["Nand-ganw", "Nandagaon", "Nand-gaon", "Nandganw", "Nandgaon", "Nandisvara"], "node/6283358905": ["Baladeva", "Dauji", "Baldeo", "Dauji (Ridha)", "Ridha"],
           "node/6301409196": ["Javata", "Jav", "Jao", "Yava", "Yava-grama", "Javat"], "node/1307180290": ["Mat", "Mata-gaon", "Matavana", "Mant"],
           "node/6283571490": ["Bathi", "Bati", "Bahulavana", "Bahula-ban"], "node/6290752965": ["Maholi", "Maholi-grama", "Madhuvana", "Madhu-ban"],
           "node/6300927393": ["Anyor", "Anyora", "Aanyor"], "node/6173815087": ["Pani-ganw", "Pani-gaon", "Panigaon"], "node/245762908": ["Hodal", "Hodala"],
           "node/2377766084": ["Gokula", "Gokul"], "node/6173925611": ["Raval", "Rawal"], "node/6304113494": ["Uncha-ganw", "Uncagaon", "Unchagaon", "Uchagaon", "Ucha-ganw"],
           "node/6304593116": ["Karahla", "Karehla", "Karhela"], "node/245761113": ["Barsana", "Varsana", "Varsana (Vrishabhanupura)", "Vrisabhanupura"],
           "node/2275304393": ["Gobardhan", "Govardhana", "Govardhan"], "node/1929484600": ["Dig", "Deeg"], "node/2263085440": ["Sher-garh", "Sergarh", "Shergarh"],
           "node/1838398001": ["Sonkh"], "node/617987464": ["Radha-kunda", "Radha-kund", "Sri Radha-kunda", "Radha Kund", "Arita", "Arit", "Sri-kund", "Sri kund"],
           "node/568283868": ["Mathura", "Madhupuri", "Muttra"], "node/245761454": ["Chhata"], "node/6306790235": ["Sehi"], "node/245759628": ["Aring"],
           "node/6292013997": ["Satoha"], "node/6300927392": ["Jatipura"]}

# Reviewed match corrections (2026-12-10): (regex on place_printed, wrongly proposed target) -> replacement target or None.
OVERRIDES = [(r"Sitala", "BRJ-01364", None), (r"Ramesvara", "BRJ-01864", None), (r"Gobind|Govind", "BRJ-00918", "BRJ-00919"),
             (r"Govindadeva", "BRJ-00227", "BRJ-00919"), (r"Radha Kishan", "BRJ-01436", None), (r"Ancient Sri Radha-Krisna", "BRJ-01201", None), (r"Jaipura|Jaipur", "BRJ-01285", None)]

import pathlib as _pl
_RS = _pl.Path(__file__).resolve().parents[2] / "data/braj-atlas/research/batch/rejected_settlement_matches.json"
REJECTED_SETTLEMENTS = set(json.load(open(_RS, encoding="utf-8"))) if _RS.exists() else set()

_DL = _pl.Path(__file__).resolve().parents[2] / "data/braj-atlas/research/batch/discovery_links.json"
DISCOVERY_LINKS = json.load(open(_DL, encoding="utf-8")) if _DL.exists() else {}

def hav(a, b, c, d):
    a, b, c, d = map(math.radians, (a, b, c, d))
    return 6371 * 2 * math.asin(math.sqrt(math.sin((c - a) / 2) ** 2 + math.cos(a) * math.cos(c) * math.sin((d - b) / 2) ** 2))

def load_targets():
    m = list(csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")))
    cands = [r for r in m if not r["dup_of"] and r["suppressed_coordinate"] != "yes"]
    for f in csv.DictReader(open(OUT / "phase3/traditional_forests_inventory.csv", encoding="utf-8-sig")):
        if f["representative_point_lat"]:
            cands.append({"candidate_id": "VAN-" + f["van_key"], "name": f["name_en"], "name_hi": "", "name_en": f["variant_spellings_in_sources"].replace(" | ", ";"),
                          "category": "traditional_forest", "lat": f["representative_point_lat"], "lon": f["representative_point_lon"]})
    idx = collections.defaultdict(list)
    for c in cands:
        for n in {c["name"], c["name_hi"], *(c["name_en"] or "").split(";")}:
            k = core(n)
            if len(k) >= 3: idx[k].append(c)
    sett = collections.defaultdict(list)
    for l in open(ROOT / "data/braj-atlas/staging/osm_pbf.jsonl", encoding="utf-8"):
        r = json.loads(l)
        if (r.get("category_raw") or "").startswith("settlement") and r.get("name_raw"):
            for n in {r["name_raw"], (r.get("tags") or {}).get("name:hi") or "", (r.get("tags") or {}).get("name:en") or ""}:
                k = core(n)
                if len(k) >= 3: sett[k].append(r)
    return cands, idx, sett

def names_of(cl):
    ns = [cl["place_printed"], *cl.get("alt_names", []), cl.get("modern_name_guess", "")]
    out = []
    for n in ns:
        n = re.sub(r"\(.*?\)", " ", n or "")
        n = re.sub(r"\b(temple of|shrine of|tank|temple|shrine|of|the|at|near|village|town|modern|old|ancient|site)\b", " ", n, flags=re.I)
        k = core(n)
        if len(k) >= 3 and k not in GENERIC: out.append(k)
    return list(dict.fromkeys(out))

_ALIAS = None
def resolve_settlement(name, sett):
    global _ALIAS
    if _ALIAS is None:
        byid = {h["source_record_id"]: h for v in sett.values() for h in v}
        _ALIAS = {core(a): byid[i] for i, al in ALIASES.items() if i in byid for a in al if len(core(a)) >= 3}
        for i, al in ALIASES.items():  # aliases whose core collapses (e.g. 'Sri-kund' -> '') are matched on their lowercase form
            for a in al:
                if len(core(a)) < 3 and i in byid: _ALIAS["raw:" + a.lower()] = byid[i]
    if not (name or "").strip(): return None, "none"
    for cand in (name or "", re.sub(r"\(.*?\)", " ", name or "")):
        k0 = core(cand.split(",")[0])
        a = _ALIAS.get(k0) if len(k0) >= 3 else _ALIAS.get("raw:" + cand.strip().lower())
        if a: return a, "alias"
    k = core(re.sub(r"\(.*?\)", " ", name or ""))
    if len(k) < 3: return None, "none"
    hits = sett.get(k) or []
    if not hits:
        cm = difflib.get_close_matches(k, list(sett), n=1, cutoff=0.9)
        hits = sett[cm[0]] if cm else []
    # only settlements within 50 km of Mathura city (the Braj core) are eligible for name-only resolution; reviewed aliases above
    # bypass this. Writers' reviewed rejections (REJECTED_SETTLEMENTS) are never used.
    uniq = {h["source_record_id"]: h for h in hits if hav(27.4956, 77.6856, float(h["lat"]), float(h["lon"])) <= 50
            and ("osm_pbf:" + h["source_record_id"]) not in REJECTED_SETTLEMENTS}
    if len(uniq) == 1: return list(uniq.values())[0], "unique"
    if len(uniq) > 1:
        # prefer a town over villages/hamlets when exactly one town carries the name
        towns = [h for h in uniq.values() if h["category_raw"] in ("settlement:town", "settlement:city")]
        if len(towns) == 1: return towns[0], "town_preferred"
        return None, f"ambiguous({len(uniq)})"
    return None, "none"

def run():
    cands, idx, sett = load_targets()
    claims = []
    for p in sorted((B / "claims").glob("*.jsonl")):
        for i, l in enumerate(open(p, encoding="utf-8")):
            l = l.strip()
            if not l: continue
            try: c = json.loads(l)
            except json.JSONDecodeError: continue
            c["claim_id"] = f"{p.stem}:{i + 1}"; claims.append(c)
    out, disc = [], collections.defaultdict(list)
    for c in claims:
        kind = c.get("place_kind", "other")
        ns = names_of(c)
        s, sstat = resolve_settlement(c.get("settlement") or "", sett)
        tgt = meth = None
        if kind in ("town", "village"):
            for n in ns + [core(c.get("settlement") or "")]:
                hit, st = resolve_settlement(n, sett)
                if hit: tgt, meth = "osm_pbf:" + hit["source_record_id"], f"settlement_{st}"; break
        elif kind not in ("route",) and c.get("claim_class") != "sequence":
            cats = KCATS.get(kind, KCATS["other"])
            pool = []
            for n in ns:
                hits = idx.get(n) or []
                if not hits:
                    cm = [x for x in difflib.get_close_matches(n, list(idx), n=1, cutoff=0.93) if x[:1] == n[:1]]
                    hits = idx[cm[0]] if cm else []
                pool += [h for h in hits if h["category"] in cats]
            pool = list({h["candidate_id"]: h for h in pool}.values())
            if s:
                near = [h for h in pool if hav(float(s["lat"]), float(s["lon"]), float(h["lat"]), float(h["lon"])) <= 4]
                if len(near) == 1: tgt, meth = near[0]["candidate_id"], "name+settlement<=4km"
                elif len(near) > 1:
                    near.sort(key=lambda h: hav(float(s["lat"]), float(s["lon"]), float(h["lat"]), float(h["lon"])))
                    tgt, meth = near[0]["candidate_id"], f"name+settlement nearest of {len(near)}"
            elif len(pool) == 1 and sstat == "none" and not c.get("settlement"):
                tgt, meth = pool[0]["candidate_id"], "unique name, no settlement given"
        dl = DISCOVERY_LINKS.get(c["claim_id"])
        if dl and not tgt:
            tgt, meth = dl["target"], f"discovery review ({dl['confidence']}): {dl['queue_key']}"
        for rx, bad, good in OVERRIDES:
            if tgt == bad and re.search(rx, c["place_printed"]):
                tgt, meth = good, (f"review override -> {good}" if good else None)
        c["match"] = {"target": tgt, "method": meth, "settlement_resolution": sstat, "settlement_point": ("osm_pbf:" + s["source_record_id"]) if s else None,
                      # unmatched spot inside a resolvable village/town: attach to the settlement at SETTLEMENT precision only
                      "settlement_attach": ("osm_pbf:" + s["source_record_id"]) if (not tgt and s and kind not in ("town", "village")) else None}
        out.append(c)
        if not tgt and c.get("claim_class") != "sequence":
            disc[(c["place_printed"].strip(), (c.get("settlement") or "").strip(), kind)].append(c["claim_id"])
    with open(B / "claims_matched.jsonl", "w", encoding="utf-8") as f:
        for c in out: f.write(json.dumps(c, ensure_ascii=False) + "\n")
    with open(B / "discovery_queue.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["place_printed", "settlement", "kind", "n_claims", "claim_ids"])
        for (p, s_, k), ids in sorted(disc.items(), key=lambda x: -len(x[1])): w.writerow([p, s_, k, len(ids), ";".join(ids)])
    st = collections.Counter((c["src"], bool(c["match"]["target"])) for c in out)
    return {"claims": len(out), "by_src_matched": {f"{a}:{'matched' if b else 'unmatched'}": v for (a, b), v in st.items()},
            "targets": len({c["match"]["target"] for c in out if c["match"]["target"]}),
            "candidate_targets": len({c["match"]["target"] for c in out if (c["match"]["target"] or "").startswith(("BRJ", "VAN"))}),
            "settlement_targets": len({c["match"]["target"] for c in out if (c["match"]["target"] or "").startswith("osm")}), "discovery_places": len(disc),
            "claims_attached_at_settlement_level": sum(1 for c in out if c["match"].get("settlement_attach"))}

if __name__ == "__main__":
    print(run())
