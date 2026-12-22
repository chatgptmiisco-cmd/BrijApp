"""Documented traditional-Braj inventories WITHOUT coordinates -> staging 'traditional_docs', plus source_claims.json.
Each record keeps its source, retrieval date and WHICH tradition/document lists it. Lists are NOT merged into one 'definitive' list:
different documents list different stops. Names are transcribed as published; nothing is added from memory except where the
secondary source itself is cited (ISKCON Desire Tree attributing the 12 vans to the Padma Purana - unverified by us)."""
import json, re
from bs4 import BeautifulSoup
from .common import ROOT, MANIFEST, OUT, load_text, log
from .schema import record, write_staging

def mrow(suffix):
    rows = [json.loads(l) for l in open(MANIFEST, encoding="utf-8")]
    return [r for r in rows if r["path"].endswith(suffix)][-1]

DAI_P13_LABELS = ["SHESHAYI", "KOTWAN", "PAIGAON", "SHERGARH", "KOSI KALAN", "BATHAIN KALAN", "KOKILAVAN", "NANDGAON", "BARSANA", "BAKSHVAN", "BHADRAVAN",
    "BHANDIRVAN", "MANTVAN", "BELVAN", "CHEER GHAT", "VRINDAVAN", "RAYA", "LOHABAN", "MATHURA", "SHANTANU KUND", "BAHULAVAN", "RADHA KUND", "MUKHARAI",
    "JATIPURA", "CHANDRA SAROVAR", "MADHUVAN", "KUMUDVAN", "TALAVAN", "GOKUL", "MAHAABAN", "BALDEO"]   # read from the rendered slide (data/braj-atlas/render/dai_p13.png); UP-only vehicular route map
TWELVE_VANS = ["Mahavana", "Kamyavana", "Madhuvana", "Talavana", "Kumudavana", "Bhandirvana", "Vrindavana", "Khadiravana", "Lohavana", "Bhadravana", "Bahulavana", "Baelvana"]

def cat(name):
    n = name.lower()
    if re.search(r"\bvan\b|vana$|van$|vaan|ban$|vat$", n) and "bansivat" not in n: return "forest_grove"
    if "kund" in n or "sarovar" in n or "taal" in n or "talai" in n: return "kund"
    if "ghat" in n: return "ghat"
    if "baithak" in n: return "baithak"
    if "mandir" in n or "temple" in n or "mahadev" in n or "dham" in n or "dau ji" in n: return "temple"
    return "unclassified_documented_place"

def run():
    out, claims = [], []
    def add(src, rid, name, docs, url, m, extra=None, category=None):
        out.append(record("traditional_docs", f"{src}:{rid}", name_raw=name, name_en=name, category_raw=category or cat(name), source_url=url,
            retrieved_at=m["retrieved_at"], sha256=m["sha256"], license="mixed: UPBTVP/Mathura NIC = government publication (reuse unconfirmed); ISKCON page = copyright reserved (cited, not copied)",
            tags={"documented_in": docs, **(extra or {})}, evidence={"document": src}))
    # (a) UPBTVP 84 Kos page stops (ordered as listed in the page's photo-gallery folders, 2022 yatra)
    m = mrow("84kosparikrama.html"); k = load_text(m)
    seq, seen = 0, set()
    for mm in re.finditer(r"images/84KOS2022/Day (\d+)/([^/]+)/", k):
        if mm[2] in seen: continue
        seen.add(mm[2]); seq += 1
        add("upbtvp_84kos_2022", f"{seq:02d}", mm[2].title(), ["UPBTVP 84 Kos Parikrama 2022/2023 gallery"], "https://www.upbtvp.in/84kosparikrama.php", m,
            {"sequence_in_source": seq, "source_day_label": int(mm[1]), "note": "folder label of a photo gallery; the page's PDF link (pdf/Braj84KosParikramapdf.pdf) is dead (HTTP 404)"})
    # (b) DAI master-plan deck p13 route map labels
    m = mrow("20211117 DAI BRAJ MASTER PLAN CONCLUSION ENGLISH PPT.pdf")
    for i, nme in enumerate(DAI_P13_LABELS, 1):
        add("dai_deck_p13_map", f"{i:02d}", nme.title(), ["DAI Braj Master Plan deck (17-Nov-2021), slide 13: vehicular parikrama route map, UP portion"],
            "https://www.upbtvp.in/pdf/20211117%20DAI%20BRAJ%20MASTER%20PLAN%20CONCLUSION%20ENGLISH%20PPT.pdf", m, {"transcribed_from": "rendered slide image (map label)"})
    for nme in ("Bhandirvan", "Belvan"):
        add("dai_deck_p15_padav", nme.lower(), nme, ["DAI deck slide 15 'Braj Padav Sthal Status Overview' (photo captions)"], "https://www.upbtvp.in/pdf/20211117%20DAI%20BRAJ%20MASTER%20PLAN%20CONCLUSION%20ENGLISH%20PPT.pdf", m,
            {"padav_sthal": True}, category="padav_sthal")
    # (c) Mathura district administration parikrama table
    m = mrow("mathura_brij_parikrama.html"); b = BeautifulSoup(load_text(m), "lxml")
    tab = b.find("table")
    for tr in tab.find_all("tr")[1:]:
        c = [re.sub(r"\s+", " ", td.get_text(" ", strip=True)) for td in tr.find_all(["td", "th"])]
        if len(c) < 5: continue
        add("mathura_nic_parikrama", c[0], c[1], ["Mathura district administration - Brij Parikrama table"], "https://mathura.nic.in/brij-parikrama/", m,
            {"stated_length": c[3], "stated_timing": c[5] if len(c) > 5 else None, "major_places_text": c[4]}, category="parikrama_route")
        parts = []
        for x in re.split(r",|;| and |\. |(?<=\))\s+", c[4]):
            x = re.sub(r"\s+etc\.?$", "", x.strip(" .")).strip(" .")
            x = re.sub(r"^Many temples like\s*", "", x)
            if x and x.lower() not in ("kund", "sarovar", "etc"): parts.append(x)
        for j, pl in enumerate(parts, 1):
            add("mathura_nic_major_place", f"{c[0]}.{j}", pl, [f"Mathura NIC: major place on {c[1]}"], "https://mathura.nic.in/brij-parikrama/", m, {"on_parikrama": c[1]})
    # (d) 12 vans, secondary traditional source
    m = mrow("iskcondesiretree_forests.html")
    for i, v in enumerate(TWELVE_VANS, 1):
        add("twelve_vans_iskcondesiretree", f"{i:02d}", v, ["ISKCON Desire Tree 'About Forests of Vraja' (cites Padma Purana; secondary, scriptural attribution not verified by us)"],
            "https://iskcondesiretree.com/page/about-forests-of-vraja", m, {"claim_kind": "religious_tradition", "side_of_yamuna": "west" if v in ("Madhuvana", "Talavana", "Kumudavana", "Bahulavana", "Kamyavana", "Khadiravana", "Vrindavana") else "east"}, category="forest_grove")
    write_staging("traditional_docs", out)
    # aggregate claims (kept verbatim, with URLs and dates) - never merged or reconciled by us
    def cl(src, url, path, claim, quote): 
        mm = mrow(path); claims.append({"source": src, "url": url, "retrieved_at": mm["retrieved_at"], "claim": claim, "verbatim": quote})
    H = "https://brajfoundation.org/"; W = "https://brajfoundation.org/what-we-do/"
    cl("Braj Foundation homepage", H, "bf_home.html", "surveyed 2000 acres / 750 water bodies / 137 groves", "Conducted exhaustive Scientific Survey of 2000 acres of heritage sites, 750 water bodies and 137 groves of Braj region.")
    cl("Braj Foundation homepage", H, "bf_home.html", "137 groves existed; 3 survive", "There were 137 transcendental groves in Braj. Out of which only 3 have survived rest have been reduced to dust.")
    cl("Braj Foundation homepage", H, "bf_home.html", ">1000 ancient water bodies; >800 dilapidated", "Braj has over 1000 ancient water bodies... Out of these over 800 kunds are in dilapidated condition")
    cl("Braj Foundation what-we-do", W, "bf_what.html", ">650 water bodies surveyed (with GPS)", "For the first time in the history of Braj, The Braj Foundation has scientifically surveyed over 650 ancient water bodies.")
    cl("Braj Foundation 'Braj'", "https://brajfoundation.org/braj/", "bf_braj.html", "84 Kos area ~5,000 km2 across Mathura (UP), Bharatpur (Rajasthan), Hodal subdivision of Palwal (Haryana); 137 sacred forests", "spread over a area of around 5,000 square kilometers bound by a periphery known traditionally and historically as 84 Kos spanning Mathura district of Uttar Pradesh, Bharatpur district in Rajasthan and Hodal Subdivision of Palwal Dist. of Haryana")
    D = "https://www.upbtvp.in/pdf/20211117%20DAI%20BRAJ%20MASTER%20PLAN%20CONCLUSION%20ENGLISH%20PPT.pdf"; DP = "20211117 DAI BRAJ MASTER PLAN CONCLUSION ENGLISH PPT.pdf"
    cl("DAI Master Plan deck slide 11", D, DP, "region 3340 sq km; 25 towns & 874 villages; 12 van & 24 up-van", "3340 SQ.KM. TOWNS (25) & VILLAGES (874). ... 12 VAN & 24 UP-VAN.")
    cl("DAI Master Plan deck slide 11", D, DP, "36 Padav Sthal on the route, 28 in UP, avg ~20 km apart", "THERE ARE TOTAL 36 PADAV STHAL IN THE PARIKRAMA ROUTE - 28 COME UNDER UTTAR PRADESH.")
    cl("DAI Master Plan deck slides 12-13", D, DP, "UP portion of Braj parikrama = 361.5 km (vehicular route map, 7 days)", "UP BRAJ PARIKRMA DISTANCE = 361.5KM")
    cl("Mathura NIC Brij Parikrama table", "https://mathura.nic.in/brij-parikrama/", "mathura_brij_parikrama.html", "84 Kos yatra = 252 km, '12 Forests, 24 Gardens, 20 Kunds', 7-day journey", "includes 12 Forests (Van), 24 Gardens, 20 Kunds(Ponds) ... It is a Seven Day journey")
    cl("Braj Rasik (devotional site, secondary)", "https://www.brajrasik.org/dham", "brajrasik_dham.html", "12 Vans, 24 Upvan, 20 Kund; 84 Kos = 252 km", "In this area, there are 12 Vans (Forest), 24 Upvan (Gardens), 20 Kund (Tanks)")
    cl("ISKCON Desire Tree (secondary)", "https://iskcondesiretree.com/page/about-forests-of-vraja", "iskcondesiretree_forests.html", "48 forests incl. upavanas; 12 principal per Padma Purana", "forty-eight different forests (vanas), which includes upavanas (sub-forests), prativanas and adhivanas")
    (OUT / "source_claims.json").write_text(json.dumps(claims, indent=1, ensure_ascii=False), encoding="utf-8")
    log("traditions_staged", records=len(out), claims=len(claims)); return out

if __name__ == "__main__":
    run()
