"""Batch C: traditional vans, upvans and halting places, compared across every list now extracted (Growse 1883, the Gaudiya
guide, Gupta via Phase 3). Each list stays separate; geolocation is settlement-level only (via p3_batch_match.resolve_settlement)."""
import csv, json, glob, collections, re
from .common import ROOT, OUT
from .p3_review import core
from . import p3_batch_match as M

B = ROOT / "data/braj-atlas/research/batch"
LISTS = {  # list_id -> (claim id, kind, label)
    "growse_manual_12_bans": ("growse_2:64", "van", "Mathura pilgrim manual, as given by Growse 1883 p. 80"),
    "growse_vbv_12_bans": ("growse_2:180", "van", "Vraja-bhakti-vilasa, as given by Growse 1883 p. 90"),
    "vmp_padma_12_vanas": ("vmp_1:15", "van", "Gaudiya guide p. 16, per the Padma Purana"),
    "vmp_vrindavan_12_forests": ("vmp_4:191", "van_of_vrindavan", "Gaudiya guide p. 655 (the twelve forests within Vrindavan - a different set)"),
    "growse_manual_24_upabans": ("growse_2:66", "upvan", "Mathura pilgrim manual, as given by Growse 1883 p. 81"),
    "growse_vbv_12_upabans": ("growse_2:181", "upvan", "Vraja-bhakti-vilasa, as given by Growse 1883 p. 90"),
    "vmp_varaha_12_upavanas": ("vmp_1:16", "upvan", "Gaudiya guide p. 17, per the Varaha Purana"),
    "growse_vbv_12_pratibans": ("growse_2:182", "prativan", "Vraja-bhakti-vilasa, as given by Growse 1883 p. 90"),
    "growse_vbv_12_adhibans": ("growse_2:183", "adhivan", "Vraja-bhakti-vilasa, as given by Growse 1883 p. 90"),
}

def run():
    L = {}
    for f in sorted(glob.glob(str(B / "claims/*.jsonl"))):
        stem = f.replace("\\", "/").split("/")[-1][:-6]
        for i, l in enumerate(open(f, encoding="utf-8"), 1): L[f"{stem}:{i}"] = json.loads(l)
    _, _, sett = M.load_targets()
    rows = []
    for lid, (cid, kind, label) in LISTS.items():
        names = L[cid]["entities"]["related_places"]
        for n, name in enumerate(names, 1):
            base = name.split("(")[0].strip()
            q = base
            for suf in ("-ban", "ban", "-vana", "vana", "vana "):
                pass
            s, how = M.resolve_settlement(base, sett)
            rows.append({"list_id": lid, "kind": kind, "list_source": label, "source_claim": cid, "ordinal": n, "name_as_printed": name,
                         "name_core": re.sub(r"(van|vn|v)$", "", core(re.sub(r"(?i)[- ]?(vana|ban)$", "", base))) or core(base), "settlement_point": ("osm_pbf:" + s["source_record_id"]) if s else "", "settlement_name": s["name_raw"] if s else "",
                         "lat": s["lat"] if s else "", "lon": s["lon"] if s else "", "resolution": how,
                         "precision": "settlement-level; the van/upvan extent is NOT established" if s else "not located"})
    out = B / "inventories"; out.mkdir(exist_ok=True)
    with open(out / "vans_upvans_lists.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    # cross-list agreement per normalised name
    agree = collections.defaultdict(set)
    for r in rows: agree[(r["kind"], r["name_core"])].add(r["list_id"])
    summ = {}
    for k in ("van", "upvan", "prativan", "adhivan", "van_of_vrindavan"):
        rs = [r for r in rows if r["kind"] == k]
        names = {r["name_core"] for r in rs}
        summ[k] = {"list_entries": len(rs), "distinct_names": len(names), "located_settlement_level": len({r["name_core"] for r in rs if r["lat"]}),
                   "named_in_2plus_lists": sum(1 for n in names if len(agree[(k, n)]) >= 2)}
    halts = [{"claim_id": k, "place": c["place_printed"], "loc": c["loc"], "src": c["src"], "text": c["text"]} for k, c in L.items()
             if any(w in c["text"].lower() for w in ("halt", "camps", "camped", "parao", "padav", "padao"))]
    with open(out / "traditional_halts.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(halts[0])); w.writeheader(); w.writerows(halts)
    summ["traditional_halts_mentions"] = len(halts)
    (out / "batch_c_summary.json").write_text(json.dumps(summ, indent=1), encoding="utf-8")
    return summ

if __name__ == "__main__":
    print(run())
