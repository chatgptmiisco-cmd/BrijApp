"""Census of India 2011 Primary Census Abstract (town/village/ward level) -> staging 'census2011'.
Reference year 2011 ONLY. These are NOT current LGD records: 2011 district names/boundaries differ from today
(Mewat->Nuh, Mahamaya Nagar->Hathras, Deeg district (2023) was inside Bharatpur). Census carries no coordinates."""
import json, re, glob
import openpyxl
from .common import ROOT, MANIFEST, log
from .schema import record, write_staging

STATE = {"08": "Rajasthan", "09": "Uttar Pradesh", "06": "Haryana"}
D2011_NOTE = {"Mewat": "now Nuh district (renamed 2016)", "Mahamaya Nagar": "now Hathras district", "Bharatpur": "2011 Bharatpur includes the area of Deeg district (created 2023)"}

def run():
    man = {}
    for l in open(MANIFEST, encoding="utf-8"):
        r = json.loads(l)
        if r["source"] == "census" and r["path"].endswith(".xlsx"): man[r["path"]] = r
    out = {}
    for path, m in sorted(man.items()):
        wb = openpyxl.load_workbook(ROOT / path, read_only=True)
        ws = wb.worksheets[0]
        it = ws.iter_rows(values_only=True); hdr = next(it)
        ix = {h: i for i, h in enumerate(hdr)}
        sub, dist_name = {}, None
        rows = [r for r in it if r and r[ix["Level"]]]
        for r in rows:
            if r[ix["Level"]] == "DISTRICT": dist_name = r[ix["Name"]]
            if r[ix["Level"]] in ("SUB-DISTRICT", "SUBDISTRICT"): sub[(r[ix["State"]], r[ix["District"]], r[ix["Subdistt"]])] = r[ix["Name"]]
        for r in rows:
            lvl = r[ix["Level"]]
            if lvl not in ("VILLAGE", "TOWN") or r[ix["TRU"]] not in ("Rural", "Urban"): continue
            sc, dc, sd, vc = r[ix["State"]], r[ix["District"]], r[ix["Subdistt"]], r[ix["Town/Village"]]
            rid = f"{sc}-{dc}-{sd}-{vc}"
            out[rid] = (record("census2011", rid, name_raw=str(r[ix["Name"]]).strip(), name_en=str(r[ix["Name"]]).strip(), category_raw=lvl.lower(),
                state=STATE.get(sc), district=dist_name, tehsil=sub.get((sc, dc, sd)), settlement=str(r[ix["Name"]]).strip(),
                source_url="https://censusindia.gov.in/nada/index.php/catalog/" + re.sub(r"\D", "", m["url"].split("/catalog/")[1].split("/")[0]) if "/catalog/" in m["url"] else m["url"],
                retrieved_at=m["retrieved_at"], sha256=m["sha256"], license="Government of India (Census) - terms to confirm; reference year 2011",
                tags={"census_state_code": sc, "census_district_code": dc, "census_subdistrict_code": sd, "census_village_town_code": vc, "level": lvl,
                      "population_2011": r[ix["TOT_P"]], "households_2011": r[ix["No_HH"]], "reference_year": 2011,
                      "district_2011_note": D2011_NOTE.get(dist_name)}))
    out = list(out.values())
    write_staging("census2011", out)
    log("census_staged", records=len(out)); return out

if __name__ == "__main__":
    run()
