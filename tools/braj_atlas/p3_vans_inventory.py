"""Complete inventories of the 24 upvans (Mathura pilgrim manual, as printed by Growse 1883 p. 81) and the 12 vans (three lists).
For each name: historical spelling and page, Hindi (transliteration, review), alternative spellings found in any list or claim, the
attributed claims that give its significance (with page refs), modern associated settlement and its point (settlement precision -
never a forest boundary), and verification status. Different lists are kept side by side, not merged."""
import csv, json, collections
from .common import ROOT
from .p3_review import core
from . import p3_batch_match as M

B = ROOT / "data/braj-atlas/research/batch"
HI = {  # editorial Hindi transliteration - REVIEW (not from a source)
    "Gokul": "गोकुल", "Gobardhan": "गोवर्धन", "Barsana": "बरसाना", "Nand-ganw": "नंदगाँव", "Sanket": "संकेत", "Paramadra": "परमदरा", "Aring": "अड़ींग",
    "Sessai": "सेसई (शेषशायी)", "Mat": "माँट", "Uncha-ganw": "ऊँचागाँव", "Khel-ban": "खेलनवन", "Sri-kund": "श्रीकुंड (राधाकुंड)", "Gandharv-ban": "गंधर्ववन",
    "Parsoli": "परसौली", "Bilchhu": "बिलछू", "Bachh-ban": "बच्छवन", "Adi-badri": "आदि बद्री", "Karahla": "करहला", "Ajnokh": "अंजनौख", "Pisaya": "पिसाया",
    "Kokila-ban": "कोकिलावन", "Dadhi-ganw": "दधिगाँव", "Kot-ban": "कोटवन", "Raval": "रावल",
    "Madhu-ban": "मधुवन", "Tal-ban": "तालवन", "Kumud-ban": "कुमुदवन", "Bahula-ban": "बहुलावन", "Kam-ban": "कामवन (काम्यवन)", "Khadira-ban": "खदिरवन",
    "Brinda-ban": "वृंदावन", "Bhadra-ban": "भद्रवन", "Bhandir-ban": "भांडीरवन", "Bel-ban": "बेलवन", "Loha-ban": "लोहवन", "Maha-ban": "महावन",
    "Chhatra-ban": "छत्रवन", "Kamya-ban": "काम्यवन", "Vilva-ban (Bel-ban)": "बिल्ववन (बेलवन)"}
EXTRA_ALIAS = {"Sessai": ["Sesasai", "Sheshayi", "Sesa-sayi"], "Sri-kund": ["Radha-kund", "Radha-kunda", "Radhakund"], "Paramadra": ["Parmandra"], "Khel-ban": ["Khelanvana", "Khelan-ban"],
               "Dadhi-ganw": ["Dahgaon", "Dadhivana", "Dadhi-gaon"], "Kot-ban": ["Kotwan", "Kotvana"], "Bachh-ban": ["Vatsavana", "Bachhban", "Sehi"], "Ajnokh": ["Anjanauka", "Anjanaukha"],
               "Gandharv-ban": ["Gandharvavana"], "Bilchhu": ["Bilchu"], "Adi-badri": ["Adi-badari", "Adibadri"], "Kokila-ban": ["Kokilavana", "Kokilavan"],
               "Karahla": ["Karehla", "Karhela"], "Uncha-ganw": ["Uncagaon", "Unchagaon"], "Mat": ["Mant", "Matavana", "Mata-gaon"], "Kam-ban": ["Kamyavana", "Kaman"],
               "Bel-ban": ["Belvan", "Baelvana", "Bilvavana"], "Loha-ban": ["Lohavana", "Lohaban"], "Tal-ban": ["Talavana", "Tarsi"], "Madhu-ban": ["Madhuvana", "Maholi"],
               "Kumud-ban": ["Kumudavana"], "Bahula-ban": ["Bahulavana", "Bati"], "Khadira-ban": ["Khadiravana", "Khaira"], "Bhandir-ban": ["Bhandiravana", "Bhandirvan"],
               "Bhadra-ban": ["Bhadravana", "Bhadravan"], "Maha-ban": ["Mahavana", "Mahaban"], "Brinda-ban": ["Vrindavana", "Vrindavan"]}
# sourced settlement associations (Gupta itinerary via Phase 3; Growse; Gaudiya guide) applied to every spelling of the same van
_SRC = {"kam": ["Kaman", "Kamyavana", "Kam-ban"], "tal": ["Tarsi", "Tal-ban", "Talavana"], "kumud": ["Mukundpur", "Kumudavana"], "bhandir": ["Chhahiri", "Chaheri-gaon", "Bhandiravana"],
        "khadir": ["Khaira", "Khadiravana"], "bel": ["Belvan", "Baelvana", "Bilvavana"], "bhadra": ["Bhadravan", "Bhadravana"], "madhu": ["Maholi", "Madhuvana"],
        "bahul": ["Bati", "Bahulavana"], "loha": ["Lohaban", "Lohavana"], "maha": ["Mahaban", "Mahavana"], "vrind": ["Vrindavan", "Vrindavana", "Brinda-ban"]}
for _n in ["Kamya-ban", "Kamyavana", "Kam-ban", "Tal-ban", "Talavana", "Kumud-ban", "Kumudavana", "Bhandir-ban", "Bhandiravana", "Khadira-ban", "Khadiravana",
           "Bel-ban", "Baelvana", "Vilva-ban (Bel-ban)", "Bhadra-ban", "Bhadravana", "Madhu-ban", "Madhuvana", "Bahula-ban", "Bahulavana", "Loha-ban", "Lohavana",
           "Maha-ban", "Mahavana", "Brinda-ban", "Vrindavana"]:
    _k = next((k for k in _SRC if _n.lower().replace("vilva", "bel").startswith(k)), None)
    if _k: EXTRA_ALIAS[_n] = list(dict.fromkeys(EXTRA_ALIAS.get(_n, []) + _SRC[_k]))

def run():
    L = {}
    for l in open(B / "claims_matched.jsonl", encoding="utf-8"):
        c = json.loads(l); L[c["claim_id"]] = c
    by_core = collections.defaultdict(list)
    for k, c in L.items():
        if c["claim_class"] == "sequence": continue
        for n in [c["place_printed"], *c.get("alt_names", [])]:
            by_core[core(n)].append(k)
    _, _, sett = M.load_targets()
    lists = {"upvan": [("growse_manual_24_upabans", "growse_2:66", "Mathura pilgrim manual, Growse 1883 p. 81")],
             "van": [("growse_manual_12_bans", "growse_2:64", "Mathura pilgrim manual, Growse 1883 p. 80"),
                     ("growse_vbv_12_bans", "growse_2:180", "Vraja-bhakti-vilasa as given by Growse 1883 p. 90"),
                     ("vmp_padma_12_vanas", "vmp_1:15", "Gaudiya guide p. 16 (Padma Purana as cited)")]}
    out = {}
    for kind, ls in lists.items():
        rows = []
        for lid, cid, label in ls:
            for i, name in enumerate(L[cid]["entities"]["related_places"], 1):
                alts = EXTRA_ALIAS.get(name, []) + EXTRA_ALIAS.get(name.split(" (")[0], [])
                keys = {core(name), *(core(a) for a in alts)}
                cl = sorted({k for kk in keys for k in by_core.get(kk, [])}, key=lambda x: (L[x]["src"], x))
                sig = [k for k in cl if L[k]["claim_class"] in ("tradition", "scripture_as_cited", "local_practice", "etymology")][:6]
                s, how = (None, "none")
                for q in [name, *alts]:
                    s, how = M.resolve_settlement(q.split(" (")[0], sett)
                    if s: break
                rows.append({"list": lid, "list_source": label, "ordinal": i, "historical_name": name, "hindi_name": HI.get(name, HI.get(name.split(" (")[0], "")),
                             "hindi_status": "editorial transliteration - review", "alternative_spellings": "; ".join(alts),
                             "significance_claims": " || ".join(f"{k} ({L[k]['src']} {L[k]['loc']}): {L[k]['text'][:200]}" for k in sig),
                             "all_claim_ids": ";".join(cl[:20]), "n_claims": len(cl),
                             "modern_associated_settlement": s["name_raw"] if s else "", "settlement_point": ("osm_pbf:" + s["source_record_id"]) if s else "",
                             "lat": s["lat"] if s else "", "lon": s["lon"] if s else "", "resolution": how,
                             "precision": "settlement point; the van/upvan's traditional extent is NOT established" if s else "not located",
                             "verification": ("source-documented; association with the modern settlement by name/alias only" if s else "source-documented; not located")})
        p = B / f"inventories/{kind}s_complete.csv"
        with open(p, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
        out[kind] = {"entries": len(rows), "located": sum(1 for r in rows if r["lat"]), "with_significance_claims": sum(1 for r in rows if r["significance_claims"]),
                     "with_any_claims": sum(1 for r in rows if r["n_claims"])}
    return out

if __name__ == "__main__":
    print(run())
