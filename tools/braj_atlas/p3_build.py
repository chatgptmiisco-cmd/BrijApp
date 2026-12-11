"""Phase 3 builder: spiritual-heritage inventories, sequences, relationships and enrichment (all provenance-tagged, internal tier unless noted)."""
import csv, json, re, collections, math
from .common import OUT, DATA, now
from .names import skeleton, token_compare, STRUCTURE, to_latin
from .p3_parse import sequences as gupta_sequences, van_lists, CITE as GUPTA, URL as GUPTA_URL, ascii_norm
from .p3_match import run as match_sequences, load_pool, hav, kind_of, _ratio, skv
from .p3_gaudiya_index import index_entries, itinerary, CITE as GAUD, URL as GAUD_URL, CHAPTERS

P3 = OUT / "phase3"; P3.mkdir(exist_ok=True, parents=True)
def W(name, rows, fields=None):
    rows = list(rows); fields = fields or (list(rows[0]) if rows else [])
    with open(P3 / name, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore"); w.writeheader(); w.writerows(rows)
    return len(rows)

# ---- canonical 12 vans (reference list = Braja Vastu Varnana as printed by Gupta p.290) with editorial Devanagari (NOT from a source) ----
VANS = [  # key, en, hi(editorial), gaudiya index alt names, aliases used in other lists
 ("madhuvana", "Madhuvana", "मधुवन", ["Maholi-grama"], ["madhu", "madhuvan"]),
 ("talavana", "Talavana", "तालवन", ["Tarsi (per Gupta/Vitthalanatha itinerary)"], ["tala", "talavan"]),
 ("kumudavana", "Kumudavana", "कुमुदवन", ["Kudaravana"], ["kumuda", "kumudvan"]),
 ("bahulavana", "Bahulavana", "बहुलावन", ["Bati"], ["bahula", "bahulavan"]),
 ("kamyavana", "Kamyavana (Kamavana)", "काम्यवन", ["Kamavana", "Kaman"], ["kamavana", "kamika", "kamyavan"]),
 ("khadiravana", "Khadiravana", "खदिरवन", ["Khayaro"], ["khadira", "khadiravan", "khidaravana"]),
 ("vrindavana", "Vrindavana", "वृन्दावन", ["Vrindavana"], ["vrnda", "vrndavana", "vrindavan"]),
 ("bhadravana", "Bhadravana", "भद्रवन", [], ["bhadravan"]),
 ("bhandiravana", "Bhandiravana", "भाण्डीरवन", [], ["bhandira", "bhandirvan"]),
 ("belavana", "Belavana (Bilvavana)", "बेलवन (बिल्ववन)", ["Bilvavana"], ["bilva", "belavan", "belvan", "baelvana"]),
 ("lohavana", "Lohavana", "लोहवन", [], ["lohajagha", "lohajaghavana", "lohavan"]),
 ("mahavana", "Mahavana", "महावन", ["Mahavana-Gokula"], ["mahavan"]),
]
# modern association stated by the SOURCE (not by us): van -> [(settlement name as printed, source key)]
MODERN = {
 "madhuvana": [("Maholi", "gupta_vitthalanatha"), ("Maholi", "gaudiya_index"), ("Maholi", "trust_site")],
 "talavana": [("Tarsi", "gupta_vitthalanatha"), ("Tarauli", "trust_site")],
 "kumudavana": [("Mukundpur", "gupta_vitthalanatha"), ("Kudaravana (alt name)", "gaudiya_index")],
 "bahulavana": [("Bati", "gupta_vitthalanatha"), ("Bati", "gaudiya_index"), ("Bati", "trust_site")],
 "kamyavana": [("Kaman", "gupta_inner_parikrama"), ("Kaman", "trust_site")],
 "khadiravana": [("Khayaro (Khaira)", "gaudiya_index"), ("Khaira", "trust_site")],
 "vrindavana": [("Vrindavan", "gupta"), ("Vrindavan", "trust_site")],
 "bhadravana": [("(none stated in the sources read)", "")],
 "bhandiravana": [("Bhandirvan (Mat/Vrindavan side of the Yamuna per Trust site; chapter 'Bhadravana & Bhandiravana' in Gaudiya book)", "")],
 "belavana": [("(Belavana = Srivana per Gupta/Caitanya itinerary; no village stated)", "gupta_caitanya")],
 "lohavana": [("(none stated in the sources read)", "")],
 "mahavana": [("Mahavan (Raval / Gokul area)", "gaudiya_index"), ("Mahavan", "trust_site")],
}
TRUST = {  # trust-site van page -> van key (claim, unverified)
 "madhuvan-maholi": "madhuvana", "talavan-tarauli": "talavana", "kumudvan": "kumudavana", "bahulavan-bati": "bahulavana", "kamyavan-kama": "kamyavana",
 "khadiravan-khaira": "khadiravana", "vrindavan-forest": "vrindavana", "bhadravan": "bhadravana", "bhandirvan": "bhandiravana", "belvan": "belavana", "lohavan": "lohavana", "mahavan-forest": "mahavana"}
TRUST_CLAIM = {  # short paraphrases of the trust site's one-line descriptions (not verbatim; unverified claims)
 "madhuvana": "Dhruva's penance (claimed)", "talavana": "Balarama and the Dhenuka demon (claimed)", "kumudavana": "water sports of Krishna with friends (claimed)",
 "bahulavana": "cow Bahula and King Shantanu (claimed)", "kamyavana": "84 kunds, Charan Pahadi, Vrinda Devi temple (claimed)", "khadiravana": "Krishna and the crane demon Baka (claimed)",
 "vrindavana": "Maha-Rasa pastimes (claimed)", "bhadravana": "cow-grazing meadows, kadamba groves (claimed)", "bhandiravana": "Brahma officiating the Gandharva marriage of Radha and Krishna at the Bhandira banyan (claimed)",
 "belavana": "Mahalakshmi's austerities to witness the Rasa (claimed)", "lohavana": "Krishna and Balarama with the demon Lohasura (claimed)", "mahavana": "infant Krishna, Yamalarjuna, Putana (claimed)"}
GAUD_VAN_CHAP = {"madhuvana": "Madhuvana", "talavana": "Talavana", "kumudavana": "Kumudavana", "bahulavana": "Bahulavana", "kamyavana": "Kamyavana (Kamavana)", "vrindavana": "Vrindavana", "mahavana": "Mahavana-Gokula & Raval",
                 "bhadravana": "Bhadravana & Bhandiravana", "bhandiravana": "Bhadravana & Bhandiravana", "belavana": "Baelvana & Lohavana", "lohavana": "Baelvana & Lohavana", "khadiravana": "Kokilavana and other pastime places"}

def _plain_(s):
    return re.sub(r"[^a-z]", "", to_latin(s))

def norm_in(lst, aliases):
    s = {skeleton(a) for a in aliases}
    return [x for x in lst if skeleton(x) in s]

def run():
    rows_match, cands, sett = match_sequences()
    cand_by_id = {c["candidate_id"]: c for c in cands}
    sett_by_name = collections.defaultdict(list)
    for r in sett: sett_by_name[skv(r["name_raw"])].append(r)
    VL = van_lists()
    # ---------- sources register
    src = [
     ("academia.edu 39698492 (Gupta, Braj 84 Kos Parikrama)", "https://www.academia.edu/39698492/Braj_84_Kos_Parikrama_History_Tradition_and_Archaeology", "HTTP 403 (login/bot wall); NOT bypassed", "not acquired from Academia", "-", "same paper obtained from the author's own site (next row)"),
     ("brajarchaeology.com document library (V. K. Gupta, 76 documents)", "https://brajarchaeology.com/documents.html", "HTTP 200", "listing read; 3 PDFs downloaded", "No licence statement; author's personal site 'open to read or download'. Facts only; permission requested", "internal; factual extraction (names/order/attribution) only"),
     ("Gupta, Braj 84 Kos Parikrama: History, Tradition and Archaeology (18 pp.)", GUPTA_URL, "HTTP 200 PDF, sha256 in manifest", "extracted: 12 vans x3 traditions, 24 upavans, 4 ordered itineraries (Vallabha, Vitthalanatha day-wise, outer circuit, inner circuit)", "Copyrighted chapter; facts only", "internal"),
     ("Gupta, Identification of Ancient Places and Towns in and around Mathura", "https://brajarchaeology.com/assets/docs/mathura/identification-ancient-places-braj.pdf", "HTTP 200 PDF", "downloaded; archaeological identification paper - not yet mined", "Copyrighted; facts only", "internal; backlog"),
     ("Gupta, Vraja/Braj (Oxford Bibliographies)", "https://brajarchaeology.com/assets/docs/mathura/vraja-braj-entry.pdf", "HTTP 200 PDF", "downloaded; bibliography - not yet mined", "Copyrighted", "internal; backlog (pointers to further primary studies)"),
     ("thebraj.org /84-kos, /public/84-kos, /about (The Braj Dham Seva Trust)", "https://thebraj.org/84-kos", "HTTP 200; robots.txt allows /explore; 35 pages fetched", "14 van pages + 6 kunds/ghats with JSON-LD coordinates; see trust_registry_assessment.md", "Site content copyright reserved; coordinates unverified", "internal; claims only; data-sharing request drafted"),
     ("BVMLU copy of Narayana Maharaja, Sri Vraja-mandala Parikrama, 2nd ed.", GAUD_URL, "HTTP 200 PDF (26 MB, 715 pp.)", "contents + 'Index over Places' (497 entries) parsed with the book's font mapping; page numbers and chapters kept", "(c) Gaudiya Vedanta Publications 2007; not an open licence", "internal; names/page numbers only"),
     ("Entwistle, Braj, Centre of Krishna Pilgrimage (Brill 2025) - Google Books", "https://books.google.com/books/about/Braj_Centre_of_Krishna_Pilgrimage.html?id=HDZEEQAAQBAJ", "HTTP 200 (catalogue page only)", "bibliographic metadata only: 575 pp., pilgrimage circuit 'over 300 km, up to eight weeks'", "Copyrighted; full text not available to us", "cite only; acquisition/permission needed for the ordered stop lists"),
     ("upbtvp.in/braj-online", "https://www.upbtvp.in/braj-online/", "HTTP 200", "homepage/navigation only (no place data)", "-", "no data"),
    ]
    W("spiritual_sources_register.csv", [dict(zip(["source", "url", "access_result", "what_was_extracted", "licence_status", "use"], s)) for s in src])

    # ---------- Gaudiya index: match
    ents = index_entries()
    anchors = {}
    def anchor(nm, st=None):
        c = [r for r in sett if r["name_raw"].lower() == nm.lower()]
        return (c[0]["lat"], c[0]["lon"]) if len(c) == 1 else None
    for ch, nm in {"Mathura": "Mathura", "Madhuvana": "Maholi", "Talavana": "Tarsi", "Bahulavana": "Bati", "Govardhana": "Govardhan", "Radha-kunda & Shyama-kunda": "Radha Kund", "Kamyavana (Kamavana)": "Kaman",
                   "Varsana (Vrishabhanupura)": "Barsana", "Nandagaon": "Nandgaon", "Javat (Yava Grama)": "Jab", "Mahavana-Gokula & Raval": "Mahaban", "Vrindavana": "Vrindavan"}.items():
        a = anchor(nm)
        if a: anchors[ch] = a
    GRP = {"kund": {"kund", "pond_lake", "well_baoli"}, "ghat": {"ghat"}, "temple": {"temple", "shrine", "other_place_of_worship", "ashram_math", "samadhi", "baithak", "heritage_structure", "other_heritage"}}
    gi_rows = []
    for e in ents:
        if e["ascii"].startswith("Index ov") or not e["pages"]: continue
        nm = re.sub(r"^(Index ov e\s*|\d+\s+|ama |Sri vraja-mandala parikra\s*)", "", e["names_ascii"][0]).strip()
        nm = re.sub(r"\s*\(.*?\)\s*$", "", nm).strip()
        k = "kund" if re.search(r"kunda|sarovara|tala\b|taiya|kupa", nm, re.I) else "ghat" if re.search(r"ghata", nm, re.I) else "temple" if re.search(r"temple|mahadeva|deva\b|ji\b|gosvami", nm, re.I) else "van" if re.search(r"vana$", nm, re.I) else "place"
        row = {"printed_ascii": e["ascii"], "name_main": nm, "alt_names": " | ".join(e["names_ascii"][1:]), "kind_guess": k, "printed_pages": ",".join(map(str, e["pages"])), "chapter": e["chapter"] or "",
               "event_named_in_entry": "", "status": "listed_no_match", "matched_id": "", "matched_name": "", "lat": "", "lon": "", "method": ""}
        if re.search(r"^Place where|wedding|damana|pathway|Cowshed|Path to", e["ascii"]): row["event_named_in_entry"] = e["ascii"]
        anc = anchors.get(e["chapter"])
        pick = []
        if k in GRP:
            for c in cands:
                if c["category"] not in GRP[k] or not c["name"]: continue
                if anc and hav(anc, (c["lat"], c["lon"])) > 15: continue
                m, oa, ob = token_compare(nm, c["name"])
                if m and not oa and (not ob or all(t in STRUCTURE for t in ob)) and skeleton(nm) == skeleton(c["name"]):
                    pick.append(("candidate", c["candidate_id"], c["name"], c["lat"], c["lon"]))
        elif k == "place" and e["chapter"] and not row["event_named_in_entry"]:
            for nmx in [nm] + e["names_ascii"][1:]:
                for r in sett_by_name.get(skv(nmx), []):
                    if _ratio(nmx, r["name_raw"]) >= 0.85 and (not anc or hav(anc, (r["lat"], r["lon"])) <= 25): pick.append(("settlement", "osm_pbf:" + r["source_record_id"], r["name_raw"], r["lat"], r["lon"]))
        elif k == "van":
            for nmx in e["names_ascii"][1:]:
                for r in sett_by_name.get(skv(nmx), []):
                    if _ratio(nmx, r["name_raw"]) >= 0.85: pick.append(("settlement", "osm_pbf:" + r["source_record_id"], r["name_raw"], r["lat"], r["lon"]))
        ids = {p[1] for p in pick}
        if len(ids) == 1:
            p = pick[0]; row.update(status="matched_existing_candidate" if p[0] == "candidate" else "matched_osm_settlement", matched_id=p[1], matched_name=p[2], lat=p[3], lon=p[4], method="name_equal+category+chapter_anchor_radius" if anc else "name_equal")
        elif len(ids) > 1: row.update(status="ambiguous", method=f"{len(ids)} same-name matches")
        row["name_match_quality"] = ("exact" if _plain_(row["matched_name"]) in {_plain_(x) for x in e["names_ascii"]} else "variant") if row["matched_name"] else ""
        gi_rows.append(row)
    W("gaudiya_index_places.csv", gi_rows)

    # ---------- sequences csv (Gupta) + Gaudiya chapter itinerary
    seq_rows = [r for r in rows_match]
    for r in seq_rows: r["source"] = {"S01": "Gupta 2018 p.293", "S03": "Gupta 2018 pp.293-294 (after Jagatananda)", "S04": "Gupta 2018 p.295", "S05": "Gupta 2018 p.296"}[r["seq_id"][:3]]
    W("pilgrimage_sequences.csv", seq_rows)
    itin = [{"seq_id": "S06_gaudiya_book_itinerary", "tradition": "Gaudiya (Narayana Maharaja's book)", "ordinal": x["ordinal"], "chapter": x["chapter_ascii"], "first_printed_page": x["first_printed_page"],
             "kind": "ordered_chapter_itinerary", "note": "order of chapters in the book's contents = the book's parikrama order; no route geometry"} for x in itinerary()]
    W("gaudiya_itinerary.csv", itin)

    # ---------- van lists table
    vl_rows = []
    for name, lst in VL.items():
        for i, x in enumerate(lst, 1): vl_rows.append({"list_id": name, "ordinal": i, "name_ascii": x, "source": GUPTA, "note": ("printed numbering skips 11 in the source" if name == "braja_vastu_varnana_24_upavans" else "")})
    from .ingest_traditions import TWELVE_VANS
    for i, x in enumerate(TWELVE_VANS, 1): vl_rows.append({"list_id": "iskcon_desire_tree_12_vans_padma", "ordinal": i, "name_ascii": x, "source": "ISKCON Desire Tree 'About Forests of Vraja' (secondary)", "note": ""})
    tp = json.load(open(DATA / "staging/_thebraj_pages.json", encoding="utf-8"))
    tv = [p for p in tp if "/vans/" in p["url"]]
    for i, p in enumerate(tv, 1): vl_rows.append({"list_id": "thebraj_site_14_vans", "ordinal": i, "name_ascii": p["url"].rsplit("/", 1)[1], "source": "thebraj.org (Braj Dham Seva Trust) page list; labelled '12 Dvadasa Vans' but 14 listed", "note": ""})
    W("traditional_van_lists.csv", vl_rows)

    # ---------- forests inventory (12)
    gi_by_ch = collections.defaultdict(list)
    for r in gi_rows: gi_by_ch[r["chapter"]].append(r)
    geos = {p["url"].rsplit("/", 1)[1]: p["geo"][0] for p in tp if p["geo"]}
    forest_rows, leela = [], []
    gupta_in = {"vitthalanatha": [s for s in gupta_sequences() if s["seq_id"].startswith("S03")][0]}
    for key, en, hi, galt, al in VANS:
        lists = {"braja_vastu_varnana_12": bool(norm_in(VL["braja_vastu_varnana_12_vans"], [key] + al)), "vbv_padma_12": bool(norm_in(VL["vraja_bhakti_vilasa_12_vanas_padma"], [key] + al)),
                 "jaina_14c_12": bool(norm_in(VL["jaina_vividhatirthakalpa_12_vanas_14c"], [key] + al)), "iskcon_12": bool(norm_in(TWELVE_VANS, [key] + al)), "thebraj_site": any(v == key for v in TRUST.values())}
        # representative point = modern settlement named by Gupta/Gaudiya (first that resolves uniquely in OSM)
        rep, repsrc, repname = ("", ""), "", ""
        confl = []
        for nmx, sk in MODERN[key]:
            base = re.split(r"\s*[\(/]", nmx)[0].strip()
            c = [r for r in sett_by_name.get(skv(base), []) if _ratio(base, r["name_raw"]) >= 0.85 and r["lat"]]
            if len(c) == 1:
                if not rep[0]: rep, repsrc, repname = (c[0]["lat"], c[0]["lon"]), sk, f'{c[0]["name_raw"]} (OSM place node {c[0]["source_record_id"]}; {c[0].get("district_d")}, {c[0].get("state_d")})'
                else: confl.append((base, sk, hav(rep, (c[0]["lat"], c[0]["lon"]))))
            elif len(c) > 1 and not rep[0]: confl.append((base, sk, "ambiguous:%d same-name settlements" % len(c)))
        slug = [k for k, v in TRUST.items() if v == key][0]; tg = geos.get(slug)
        tr_dist = round(hav(rep, (tg["lat"] if "lat" in tg else tg[1], tg["lon"] if "lon" in tg else tg[2])) , 2) if (tg and rep[0]) else ""
        tgp = (tg[1], tg[2]) if tg else ("", "")
        chap = GAUD_VAN_CHAP.get(key); related = gi_by_ch.get(chap, []) if key not in ("belavana", "lohavana", "bhadravana", "bhandiravana", "khadiravana") else []
        kunds = [r["name_main"] for r in gi_by_ch.get(chap, []) if r["kind_guess"] == "kund"][:30] if chap else []
        temples = [r["name_main"] for r in gi_by_ch.get(chap, []) if r["kind_guess"] == "temple"][:30] if chap else []
        mentions = collections.Counter()
        for sq in gupta_sequences():
            for st in sq["stops"]:
                if skeleton(st["name_ascii"].split("/")[-1]) in {skeleton(a) for a in [key] + al}: mentions[sq["seq_id"][:3]] += 1
        forest_rows.append({
            "van_key": key, "name_en": en, "name_hi_editorial": hi, "name_hi_basis": "editorial standard spelling; NOT taken from a source (Hindi plan extraction pending validation)",
            "variant_spellings_in_sources": " | ".join(sorted({x for lst in VL.values() for x in lst if skeleton(x) in {skeleton(a) for a in [key] + al}} | set(galt))),
            "listed_in": "; ".join(k for k, v in lists.items() if v), "n_traditions_listing": sum(lists.values()),
            "side_of_yamuna_claim": "west (ISKCON Desire Tree citing Padma Purana)" if key in ("madhuvana", "talavana", "kumudavana", "bahulavana", "kamyavana", "khadiravana", "vrindavana") else "east (ISKCON Desire Tree citing Padma Purana)",
            "traditional_extent": "NOT ESTABLISHED - no polygon exists in any acquired source; none invented",
            "modern_association_per_source": " ; ".join(f"{a} [{b}]" for a, b in MODERN[key]),
            "representative_point_lat": rep[0], "representative_point_lon": rep[1], "representative_point_basis": (f"modern settlement named by source '{repsrc}': {repname}" if rep[0] else "no unique OSM settlement for a source-stated modern association"),
            "representative_point_precision": "settlement-level (OSM place node); NOT the forest, NOT a temple" if rep[0] else "",
            "association_conflicts": "; ".join(f"{a}[{b}]: {c if isinstance(c,str) else str(round(c,1))+' km from first'}" for a, b, c in confl),
            "trust_site_claimed_lat": tgp[0], "trust_site_claimed_lon": tgp[1], "trust_claim_distance_from_representative_km": tr_dist, "trust_claim_status": "unverified third-party claim; shown for comparison only",
            "gaudiya_book_chapter": chap or "(no dedicated chapter; see index entry)", "gaudiya_index_entries_in_chapter": len(gi_by_ch.get(chap, [])) if chap else 0,
            "associated_kunds_per_gaudiya_index": " | ".join(kunds), "associated_temples_per_gaudiya_index": " | ".join(temples),
            "significance_claims": TRUST_CLAIM[key], "significance_source": "thebraj.org van page (unverified; no scriptural check performed)",
            "scripture_attribution_in_gupta": "Padma Purana (12 vanas per Vraja Bhakti Vilasa); Varaha Purana (Mathura Mahatmya); lists attributed by Gupta, not verified by us",
            "historical_references": "Jaina Vividhatirthakalpa (14th c.) lists 12 vanas" + ("; named" if lists["jaina_14c_12"] else "; not named in that list") + f"; mentions in Gupta itineraries: {dict(mentions)}",
            "gps_evidence": "OSM place node (settlement-level)" if rep[0] else "none usable", "geolocation_status": "representative_point_settlement_level" if rep[0] else "not_geolocated"})
    W("traditional_forests_inventory.csv", forest_rows)

    # ---------- upvans
    up_rows = []
    for lid, lab in (("braja_vastu_varnana_24_upavans", "Braja Vastu Varnana (Jagatananda) - '24 upavanas' (23 printed)"), ("vraja_bhakti_vilasa_12_upavanas_varaha", "Vraja Bhakti Vilasa citing Varaha Purana (12)")):
        for i, nmx in enumerate(VL[lid], 1):
            base = re.sub(r"\s*\(.*\)$", "", nmx); q = re.search(r"\((.*)\)", nmx)
            c = [r for r in sett_by_name.get(skv(base), []) if _ratio(base, r["name_raw"]) >= 0.9]
            if not c and q: c = [r for r in sett_by_name.get(skv(q.group(1)), []) if _ratio(q.group(1), r["name_raw"]) >= 0.9]
            row = {"list": lab, "ordinal": i, "name_ascii": nmx, "status": "documented_no_coordinates", "matched_id": "", "matched_name": "", "lat": "", "lon": "", "state_derived": "", "district_derived": "", "note": ""}
            if len(c) == 1: row.update(status="representative_point_settlement_level", matched_id="osm_pbf:" + c[0]["source_record_id"], matched_name=c[0]["name_raw"], lat=c[0]["lat"], lon=c[0]["lon"], state_derived=c[0].get("state_d") or "", district_derived=c[0].get("district_d") or "")
            elif len(c) > 1: row.update(status="ambiguous_same_name_settlements", note=f"{len(c)} candidates")
            up_rows.append(row)
    W("upvans_inventory.csv", up_rows)
    return dict(forest_rows=forest_rows, up_rows=up_rows, gi_rows=gi_rows, seq_rows=seq_rows, cands=cands, sett=sett)

if __name__ == "__main__":
    R = run()
    print(collections.Counter(r["status"] for r in R["gi_rows"])); print(collections.Counter(r["status"] for r in R["up_rows"]))
    for r in R["forest_rows"]: print(r["van_key"], r["n_traditions_listing"], r["representative_point_lat"], r["representative_point_lon"], "|", r["association_conflicts"], "| trust dist", r["trust_claim_distance_from_representative_km"])
