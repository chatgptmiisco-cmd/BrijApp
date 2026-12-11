"""Basic documented profiles for EVERY canonical place, generated from verified structured facts with fixed sentence templates
in English, Hindi and Gujarati (no free text is invented, so the Hindi/Gujarati need only a terminology review).

Facts used: name(s), category, settlement/district/state, sources, verified heritage designation (ASI/state list check), Wikidata
description (labelled unverified), number of source claims gathered by the batch extraction. Gujarati names are produced only by
mechanical Devanagari->Gujarati script conversion of an existing Hindi name and are marked for review; Latin-only names are not
transliterated."""
import csv, json, collections
from .common import OUT, ROOT

DEST = ROOT / "data/braj-atlas/research/profiles"
CAT = {  # en, hi, gu, gu_gender (n/m/f for the Gujarati participle)
    "temple": ("temple", "मंदिर", "મંદિર", "n"), "kund": ("sacred kund (tank)", "कुंड", "કુંડ", "m"), "ghat": ("ghat", "घाट", "ઘાટ", "m"),
    "pond_lake": ("pond or lake", "तालाब/झील", "તળાવ", "n"), "well_baoli": ("well or step-well", "कुआँ/बावड़ी", "કૂવો/વાવ", "m"),
    "ashram_math": ("ashram or math", "आश्रम/मठ", "આશ્રમ/મઠ", "m"), "samadhi": ("samadhi", "समाधि", "સમાધિ", "f"), "baithak": ("baithak (seat of an acharya)", "बैठक", "બેઠક", "f"),
    "forest_grove": ("grove", "वन/उपवन", "વન/ઉપવન", "n"), "traditional_forest": ("traditional forest (van) - representative point", "पारंपरिक वन (प्रतिनिधि बिंदु)", "પરંપરાગત વન (પ્રતિનિધિ બિંદુ)", "n"),
    "heritage_structure": ("heritage structure", "धरोहर संरचना", "વારસાગત માળખું", "n"), "other_heritage": ("heritage site", "धरोहर स्थल", "વારસાગત સ્થળ", "n"),
    "other_place_of_worship": ("place of worship", "पूजा स्थल", "પૂજા સ્થળ", "n"), "shrine": ("shrine", "देवस्थान", "દેવસ્થાન", "n"),
    "garden_park": ("garden", "उद्यान", "ઉદ્યાન", "n"), "gaushala": ("gaushala", "गौशाला", "ગૌશાળા", "f"), "river_canal": ("river or canal", "नदी/नहर", "નદી/નહેર", "f"),
}
SPIRITUAL = set(CAT)
GU_PART = {"n": "આવેલું", "m": "આવેલો", "f": "આવેલી"}
SRC = {"osm": ("OpenStreetMap", "ओपनस्ट्रीटमैप", "ઓપનસ્ટ્રીટમેપ"), "osm_pbf": ("OpenStreetMap", "ओपनस्ट्रीटमैप", "ઓપનસ્ટ્રીટમેપ"),
       "wikidata": ("Wikidata", "विकिडेटा", "વિકિડેટા"), "upbtvp_bdp": ("the UP Braj Teerth Vikas Parishad development plan", "उ.प्र. ब्रज तीर्थ विकास परिषद की विकास योजना", "ઉ.પ્ર. બ્રજ તીર્થ વિકાસ પરિષદની વિકાસ યોજના")}

PLACE = {"Mathura": ("मथुरा", "મથુરા"), "Deeg": ("डीग", "ડીગ"), "Aligarh": ("अलीगढ़", "અલીગઢ"), "Palwal": ("पलवल", "પલવલ"), "Nuh": ("नूंह", "નૂંહ"),
         "Agra": ("आगरा", "આગ્રા"), "Hathras": ("हाथरस", "હાથરસ"), "Alwar": ("अलवर", "અલવર"), "Bharatpur": ("भरतपुर", "ભરતપુર"),
         "Govardhan": ("गोवर्धन", "ગોવર્ધન"), "Vrindavan": ("वृंदावन", "વૃંદાવન"), "Barsana": ("बरसाना", "બરસાના"), "Gokul": ("गोकुल", "ગોકુળ"),
         "Nandgaon": ("नंदगाँव", "નંદગામ"), "Baldeo": ("बलदेव", "બળદેવ"), "Mahavan": ("महावन", "મહાવન"), "Chhata": ("छाता", "છાતા"), "Dautana": ("दौताना", "દૌતાના"),
         "Kosi Kalan": ("कोसी कलां", "કોસી કલાં"), "Adeeng": ("अडींग", "અડીંગ"), "Chaumuha": ("चौमुहां", "ચૌમુહાં"), "Sonkh": ("सोंख", "સોંખ"), "Mant": ("मांट", "માંટ"),
         "Uttar Pradesh": ("उत्तर प्रदेश", "ઉત્તર પ્રદેશ"), "Rajasthan": ("राजस्थान", "રાજસ્થાન"), "Haryana": ("हरियाणा", "હરિયાણા")}

def deva_to_gu(s):
    out = []
    for ch in s or "":
        o = ord(ch)
        out.append(chr(o + 0x180) if 0x0900 <= o <= 0x097F and o not in (0x0904, 0x0929, 0x0931, 0x0934, 0x0958, 0x0959, 0x095A, 0x095B, 0x095C, 0x095D, 0x095E, 0x095F) else ch)
    return "".join(out)

def run():
    m = list(csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")))
    wd = {r["candidate_id"]: r for r in csv.DictReader(open(OUT / "phase3/wikidata_enrichment.csv", encoding="utf-8"))}
    her = {r["candidate_id"]: r for r in csv.DictReader(open(OUT / "phase3/review/heritage_designation_verification.csv", encoding="utf-8-sig"))}
    nclaims = collections.Counter()
    cm = ROOT / "data/braj-atlas/research/batch/claims_matched.jsonl"
    if cm.exists():
        for l in open(cm, encoding="utf-8"):
            c = json.loads(l); t = c["match"]["target"]
            if t: nclaims[t] += 1
    DEST.mkdir(parents=True, exist_ok=True)
    TL = {}
    tp = DEST / "translit_output.jsonl"
    if tp.exists():
        for l in open(tp, encoding="utf-8"):
            x = json.loads(l); TL[x["id"]] = x
    grp = collections.defaultdict(list)
    for r in m: grp[r["canonical_group"]].append(r)
    out = []
    for r in m:
        if r["dup_of"] or r["category"] not in SPIRITUAL: continue
        cid = r["candidate_id"]; w = wd.get(cid, {}); h = her.get(cid)
        en_name = r["name_en"] or (r["name"] if not any("ऀ" <= ch <= "ॿ" for ch in r["name"]) else "") or ""
        isdev = lambda t: any("ऀ" <= ch <= "ॿ" for ch in t or "")
        members = grp[r["canonical_group"]]
        hi_name = next((x for mm in members for x in (mm["name_hi"], mm["name"] if isdev(mm["name"]) else "", wd.get(mm["candidate_id"], {}).get("label_hi", "")) if x), "")
        if not en_name: en_name = next((mm["name_en"] or mm["name"] for mm in members if (mm["name_en"] or mm["name"]) and not isdev(mm["name_en"] or mm["name"])), "")
        hi_basis = "source/Wikidata" if hi_name else ""
        if not hi_name and cid in TL:
            hi_name = TL[cid]["hi"]; hi_basis = "machine transliteration - review" + ("; uncertain" if TL[cid].get("uncertain") else "")
        gu_name = w.get("label_gu") or (TL[cid]["gu"] if cid in TL and hi_basis.startswith("machine") else (deva_to_gu(hi_name) if hi_name else ""))
        named = r["named"] == "True"
        c_en, c_hi, c_gu, g = CAT[r["category"]]
        area_en = ", ".join(x for x in (r["settlement_stated_by_source"], r["district_derived"], r["state_derived"]) if x)
        loc = lambda i: ", ".join(x for x in (*(PLACE.get(v, (v, v))[i] for v in (r["settlement_stated_by_source"], r["district_derived"], r["state_derived"]) if v),) if x)
        area_hi, area_gu = loc(0), loc(1)
        srcs = [s for s in r["sources"].split("+") if s]
        dn = en_name or hi_name or r["name"]
        en = [f"{dn} is a {c_en} in {area_en}." if named else f"An unnamed {c_en} in {area_en}."]
        hi = [f"{hi_name or dn} {area_hi} में स्थित एक {c_hi} है।" if named else f"{area_hi} में स्थित एक {c_hi} (नाम दर्ज नहीं)।"]
        gu = [f"{gu_name or dn} {area_gu}માં {GU_PART[g]} {c_gu} છે." if named else f"{area_gu}માં {GU_PART[g]} એક {c_gu} (નામ નોંધાયેલું નથી)."]
        en.append("Recorded by " + " and ".join(SRC[s][0] for s in srcs) + ".")
        hi.append("स्रोत: " + ", ".join(SRC[s][1] for s in srcs) + "।")
        gu.append("સ્રોત: " + ", ".join(SRC[s][2] for s in srcs) + ".")
        if h and h["verified_status"] == "confirmed_by_authoritative_list":
            nat = h["wikidata_designation"].startswith("Monument of National")
            en.append(("Protected monument of national importance" if nat else "State-protected monument") + f" ({h['authoritative_list']}, {h['list_serial_or_id']}).")
            hi.append(("राष्ट्रीय महत्व का संरक्षित स्मारक" if nat else "राज्य संरक्षित स्मारक") + f" ({h['list_serial_or_id']})।")
            gu.append(("રાષ્ટ્રીય મહત્વનું સંરક્ષિત સ્મારક" if nat else "રાજ્ય સંરક્ષિત સ્મારક") + f" ({h['list_serial_or_id']}).")
        desc = w.get("description_en", "")
        if desc and desc not in ("building in India", "history") and not desc.lower().startswith(("hotel", "railway")):
            en.append(f"Wikidata describes it as: \"{desc}\" (community data, unverified).")
        level = "basic"
        out.append({"target_id": cid, "level": level, "names": {"en": en_name, "hi": hi_name, "gu": gu_name, "hi_basis": hi_basis, "gu_basis": "Wikidata label" if w.get("label_gu") else (("machine transliteration - review" if hi_basis.startswith("machine") else "script conversion of Hindi name - review") if gu_name else "")},
                    "category": r["category"], "basic": {"en": " ".join(en), "hi": " ".join(hi), "gu": " ".join(gu)},
                    "source_claims_gathered": nicl if (nicl := nclaims.get(cid, 0)) else 0,
                    "review": {"language": "template text; terminology review pending", "expert": "not required for basic facts"}})
    with open(DEST / "basic_profiles.jsonl", "w", encoding="utf-8") as f:
        for o in out: f.write(json.dumps(o, ensure_ascii=False) + "\n")
    return {"basic_profiles": len(out), "with_hindi_name": sum(1 for o in out if o["names"]["hi"]), "with_gujarati_name": sum(1 for o in out if o["names"]["gu"]),
            "with_verified_heritage": sum(1 for o in out if "protected" in o["basic"]["en"].lower())}

if __name__ == "__main__":
    print(run())
