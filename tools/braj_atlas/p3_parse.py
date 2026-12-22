"""Phase 3: parse the ordered inventories of Gupta, 'Braj 84 Kos Parikrama: History, Tradition and Archaeology' (in 'The Mahabharata:
Its Antiquity, Historicity and Impact on Society', pp. 284-300; PDF served by the author's site brajarchaeology.com).
Only FACTS (place names, order, attributions) are extracted; no prose is stored. Names are kept as printed (U+FFFD = glyph the PDF font
could not decode) plus an ASCII normalisation used only for matching."""
import re, json, unicodedata
from .common import DATA, ROOT

SRC_TXT = DATA / "text" / "paper_84kos.txt"
CITE = "Vinay Kumar Gupta, 'Braj 84 Kos Parikrama: History, Tradition and Archaeology', in The Mahabharata: Its Antiquity, Historicity and Impact on Society (ed.), pp. 284-300"
URL = "https://brajarchaeology.com/assets/docs/mathura/braj-84-kos-parikrama.pdf"

def clean_text():
    t = SRC_TXT.read_text(encoding="utf-8")
    out = []
    for ln in t.splitlines():
        if ln.startswith("====="): continue
        if re.match(r"^\d{3} THE MAH", ln) or re.match(r"^BRAJ 84 KOS PARIKRAM.*\d{3}$", ln) or re.match(r"^17$", ln): continue
        out.append(ln)
    return "\n".join(out)

def ascii_norm(s):
    s = re.sub("[\ufffd\ue000-\uf8ff]", "", s)
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"(Kund|Krsn|Dharmakund|Vams) (a|i)", lambda m: m.group(1) + m.group(2), s)
    return re.sub(r"\s+", " ", s).strip()

def split_top(s):
    """split on commas that are not inside parentheses"""
    parts, depth, cur = [], 0, ""
    for ch in s:
        if ch == "(": depth += 1
        if ch == ")": depth -= 1
        if ch == "," and depth == 0: parts.append(cur); cur = ""
        else: cur += ch
    if cur.strip(): parts.append(cur)
    return [re.sub(r"\s+", " ", p).strip(" .\n") for p in parts if p.strip(" .\n")]

def between(t, a, b):
    """regex bounds (use '.' for any diacritic); text between end of a and start of b"""
    ma = re.search(a, t); mb = re.search(b, t[ma.end():])
    return re.sub(r"\s*\n\s*", " ", t[ma.end():ma.end() + mb.start()]).strip()

def stop(raw):
    """-> dict(name_printed, qualifier_printed, name_ascii). 'X (Y)' keeps Y as qualifier (modern village/alt name or direction)."""
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", raw)
    name, q = (m.group(1), m.group(2)) if m else (raw, None)
    return {"name_printed": name.strip(), "qualifier_printed": q, "name_ascii": ascii_norm(name), "qualifier_ascii": ascii_norm(q) if q else None}

def sequences():
    t = clean_text(); seqs = []
    # 1 Vallabhacarya VS 1550
    s = between(t, r"visited the following places in order:", r"The places visited by Vallabh")
    s = re.sub(r"\s+and completed his y.tr. reaching at\s+Mathur.\.?$", "", s)
    s = s.replace("Gokula and completed", "Gokula, completed")
    items = split_top(re.sub(r"\s+completed.*$", "", s))
    items = [re.sub(r"^and\s+", "", i) for i in items]
    items.append("Mathura (final stop: 'completed his yatra reaching at Mathura')")
    seqs.append({"seq_id": "S01_vallabhacarya_vs1550", "tradition": "Vallabha (Pushtimarg)", "kind": "ordered_pilgrimage_stops", "title": "Vallabhacarya's Braj yatra, V.S. 1550 (as inferred from Vaishnava sources by Gupta)", "order_basis": "order stated by source", "stops": [stop(i) for i in items], "page": "p.293"})
    # 3 Vitthalanatha day-wise
    days = re.findall(r"(Bh.don (?:\(Bh.drapada\) )?(?:Krsna|Sudi \(Sukla\)|Sudi) \d+):\s*(.*?)(?=\nBh.don|\nN.r.yana Bhatta)", t, re.S)
    stops = []
    for d, body in days:
        body = re.sub(r"\s*\n\s*", " ", body)
        for p in split_top(body):
            p = re.sub(r"^(?:Took orders at|After taking bath at|had dar.ana at|then, visited|visited|after bathing at|had dar.ana of|After bathing in various Kundas reached|Bath at|after crossing Yamun. ?|circumambulation of)\s*", "", p, flags=re.I)
            p = re.sub(r"^(?:and|then)\s+", "", p)
            if p.lower() == "then": continue
            p = re.sub(r"^After bathing in various Kundas reached\s*", "", p)
            if p.startswith("Dehakunda had"): stops.append({**stop("Dehakunda"), "day": d}); p = "Baladeva-Revati"
            if p.startswith("R") and re.match(r"R.dh. and Kr", p): stops.append({**stop("Radha Kunda"), "day": d}); p = "Krsna Kunda"
            if p.startswith("temples of"): stops.append({**stop(p), "day": d}); continue
            if p.startswith("Ramaghata") or p.startswith("Rāmaghata") or re.match(r"R.maghata", p):
                stops.append({**stop("Ramaghata (via Khidaravana; spot of Pralambasura vadha and Yamuna extraction)"), "day": d}); continue
            if p.startswith("Yamun") and "extraction" in p: continue
            p = re.sub(r"\s+and (?:came to|back to) Mathur.$", "", p) if p.startswith("Gokula") or p.startswith("Govindadeva") else p
            for q in ([p] if p.startswith("Baladeva-Revati") else re.split(r"\s+and\s+", p)):
                if q.strip(): stops.append({**stop(q.strip()), "day": d})
    seqs.append({"seq_id": "S03_vitthalanatha_yatra2", "tradition": "Vallabha (Pushtimarg)", "kind": "ordered_pilgrimage_stops", "title": "Gusain Vitthalanatha's second Brajyatra (V.S. 1624), 11 days, per Jagatananda's account as summarised by Gupta", "order_basis": "day-wise order stated by source; order within a day as printed", "stops": stops, "page": "pp.293-294", "days": [d for d, _ in days]})
    # 4 outer parikrama
    o = between(t, r"The important sites on the outer Parikram", r"During archaeological investigations")
    o = re.sub(r"^.*?are:\s*", "", o)
    seqs.append({"seq_id": "S04_outer_parikrama_sites", "tradition": "modern 84 kos outer circuit (as described by Gupta)", "kind": "route_site_list", "title": "Important sites on the outer 84 Kos Parikrama", "order_basis": "printed order; direction markers (north-west etc.) are the author's", "stops": [stop(i) for i in split_top(o)], "page": "p.295"})
    # 5 inner parikrama
    n = between(t, r"passes through the following places:", r"Besides, the above mentioned sites")
    n = re.sub(r"\.\s*$", "", n)
    items = split_top(n)
    items = [re.sub(r"^and\s+", "", i) for i in items]
    seqs.append({"seq_id": "S05_inner_parikrama_gaudiya_vallabha", "tradition": "Gaudiya and Vallabha (with slight variations), present day", "kind": "ordered_pilgrimage_stops", "title": "Inner 84 Kos Parikrama of Gaudiya and Vallabha paramparas, as listed by Gupta", "order_basis": "printed order; PDF marks PGW-period sites in bold (not preserved by text extraction)", "stops": [stop(i) for i in items], "page": "p.296"})
    return seqs

def van_lists():
    t = clean_text()
    def lst(a, b):
        s = between(t, a, b); return [ascii_norm(x) for x in split_top(re.sub(r"^\d+\.\s*", "", re.sub(r"\s+\d+\.\s+", ", ", s)))]
    bvv12 = lst(r"12 major vanas as mentioned in Braja Vastu Varnana", r"Vraja Bhakti Vil.sa mentions")
    bvv24 = lst(r"24 upavanas of Braj mentioned in Braja Vastu Varn ?ana", r"Vanas of Braj as mentioned")
    vbv_v = [ascii_norm(x) for x in split_top(between(t, r"12 Vanas \(according to Padma Pur.na\)", r"12 Upavanas \(according"))]
    vbv_u = [ascii_norm(x) for x in split_top(between(t, r"12 Upavanas \(according to Var.ha Pur.na\)", r"12 Prativanas"))]
    vbv_p = [ascii_norm(x) for x in split_top(between(t, r"12 Prativanas \(according to Bhavi.ya Pur.na\)", r"12 Adhivanas"))]
    vbv_a = [ascii_norm(x) for x in split_top(between(t, r"12 Adhivanas \(according to Vi.nu Pur.na\)", r"Braj 84 kos Parikram"))]
    jain = [ascii_norm(x) for x in split_top(between(t, r"and 12 vanas:", r"He also mentioned five laukika"))]
    return {"braja_vastu_varnana_12_vans": bvv12, "braja_vastu_varnana_24_upavans": bvv24, "vraja_bhakti_vilasa_12_vanas_padma": vbv_v, "vraja_bhakti_vilasa_12_upavanas_varaha": vbv_u,
            "vraja_bhakti_vilasa_12_prativanas_bhavisya": vbv_p, "vraja_bhakti_vilasa_12_adhivanas_vishnu": vbv_a, "jaina_vividhatirthakalpa_12_vanas_14c": jain}

def _split_and(lst):
    out = []
    for x in lst:
        out += [y.strip() for y in re.split(r"\s+and\s+", x) if y.strip()]
    return out

_VAN = van_lists
def van_lists():  # noqa: F811 - final-"and" items split into two names
    return {k: _split_and(v) for k, v in _VAN().items()}

def _vitthal_cleanup(stops):
    out = []
    for s in stops:
        n = s["name_ascii"]
        if n.startswith("After bathing in various Kundas reached"):
            s = {**stop(s["name_printed"].split("reached", 1)[1].strip() + (" (" + s["qualifier_printed"] + ")" if s["qualifier_printed"] else "")), "day": s["day"]}
        if n.startswith("Ramaghata"):
            s = {**stop("Ramaghata (via Khidaravana; spot of Pralambasura vadha and Yamuna extraction)"), "day": s["day"]}
        elif n == "Yamuna extraction": continue
        out.append(s)
    return out

_SEQ = sequences
def sequences():  # noqa: F811
    S = _SEQ()
    for s in S:
        if s["seq_id"] == "S03_vitthalanatha_yatra2": s["stops"] = _vitthal_cleanup(s["stops"])
    return S

if __name__ == "__main__":
    for s in sequences(): print(s["seq_id"], len(s["stops"]), [x["name_ascii"] for x in s["stops"][:6]])
    for k, v in van_lists().items(): print(k, len(v), v)
