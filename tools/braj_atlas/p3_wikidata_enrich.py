"""Phase 3 enrichment from Wikidata (CC0) for candidates that already carry a Wikidata id (as a source record or an OSM wikidata=*
tag). Adds only what Wikidata states: labels (en/hi/gu/sa), descriptions, deity (P825 dedicated to), religion (P140), heritage
designation (P1435), inception (P571), named after (P138), part of (P361), described by source (P1343), Commons image (P18) and
Wikipedia sitelinks (titles only; article text is CC BY-SA and is NOT copied). For each P18 image, the Commons licence and author
are read from the Commons API so a photo is counted as licensed only when its file page states a licence.
All statements are unverified community data and are labelled as such."""
import csv, json, re
from .common import OUT, RAW, ROOT, fetch, load_text, now

STAGING = ROOT / "data/braj-atlas/staging"
DEST = OUT / "phase3"
LANGS = "en|hi|gu|sa"
PROPS = {"P825": "dedicated_to", "P140": "religion", "P1435": "heritage_designation", "P571": "inception", "P138": "named_after",
         "P361": "part_of", "P1343": "described_by_source", "P18": "image", "P373": "commons_category", "P31": "instance_of"}

def _members():
    st = {}
    for f in ("osm", "osm_pbf", "wikidata"):
        for l in open(STAGING / f"{f}.jsonl", encoding="utf-8"):
            r = json.loads(l); st[f"{r['source']}:{r['source_record_id']}"] = r
    m = list(csv.DictReader(open(OUT / "internal/braj_master_locations_internal.csv", encoding="utf-8-sig")))
    links = {}
    for c in m:
        for mid in c["member_ids"].split("|"):
            mid = mid.strip(); s = st.get(mid)
            if mid.startswith("wikidata:Q"): links.setdefault(c["candidate_id"], {})[mid.split(":")[1]] = "wikidata source record"
            elif s and (s.get("tags") or {}).get("wikidata"):
                q = s["tags"]["wikidata"].strip()
                if re.fullmatch(r"Q\d+", q): links.setdefault(c["candidate_id"], {})[q] = f"OSM wikidata tag on {mid}"
    return m, links

def _get_entities(qids, tag):
    out = {}
    qids = sorted(set(qids))
    for i in range(0, len(qids), 50):
        chunk = qids[i:i + 50]
        rec = fetch("https://www.wikidata.org/w/api.php", "wikidata", f"p3_{tag}_{i // 50:03d}.json",
                    params={"action": "wbgetentities", "ids": "|".join(chunk), "props": "labels|descriptions|aliases|claims|sitelinks",
                            "languages": LANGS, "format": "json"})
        out.update(json.loads(load_text(rec)).get("entities", {}))
    return out

def _claim_vals(ent, pid):
    vals = []
    for c in ent.get("claims", {}).get(pid, []):
        dv = c.get("mainsnak", {}).get("datavalue", {}).get("value")
        if isinstance(dv, dict) and "id" in dv: vals.append(dv["id"])
        elif isinstance(dv, dict) and "time" in dv: vals.append(dv["time"])
        elif isinstance(dv, str): vals.append(dv)
    return vals

def _lab(ent, lang):
    return (ent.get("labels", {}).get(lang) or {}).get("value", "")

def _commons(files):
    info = {}
    files = sorted(set(files))
    for i in range(0, len(files), 40):
        chunk = files[i:i + 40]
        rec = fetch("https://commons.wikimedia.org/w/api.php", "wikidata", f"p3_commons_{i // 40:03d}.json",
                    params={"action": "query", "titles": "|".join("File:" + f for f in chunk), "prop": "imageinfo",
                            "iiprop": "extmetadata|url", "format": "json"})
        for p in json.loads(load_text(rec)).get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [{}])[0]; em = ii.get("extmetadata", {})
            g = lambda k: re.sub(r"<[^>]+>", "", (em.get(k) or {}).get("value", "")).strip()
            info[p.get("title", "").removeprefix("File:")] = {"licence": g("LicenseShortName"), "licence_url": g("LicenseUrl"), "author": g("Artist")[:120],
                                                            "attribution_required": g("AttributionRequired"), "file_page": ii.get("descriptionurl", "")}
    return info

def run():
    m, links = _members()
    ents = _get_entities([q for d in links.values() for q in d], "entities")
    refs = {v for e in ents.values() for pid in ("P825", "P140", "P1435", "P138", "P361", "P1343", "P31") for v in _claim_vals(e, pid) if re.fullmatch(r"Q\d+", v)}
    refl = _get_entities(list(refs), "refs")
    name = lambda q: (_lab(refl.get(q, {}), "en") or q) + (f" / {_lab(refl.get(q, {}), 'hi')}" if _lab(refl.get(q, {}), "hi") else "")
    imgs = {q: _claim_vals(e, "P18") for q, e in ents.items()}
    com = _commons([f for v in imgs.values() for f in v])
    by = {c["candidate_id"]: c for c in m}
    rows, img_rows = [], []
    for cid, qs in sorted(links.items()):
        for q, how in qs.items():
            e = ents.get(q, {})
            if not e or "missing" in e: continue
            row = {"candidate_id": cid, "candidate_name": by[cid]["name"], "category": by[cid]["category"], "qid": q, "link_basis": how,
                   "label_en": _lab(e, "en"), "label_hi": _lab(e, "hi"), "label_gu": _lab(e, "gu"), "label_sa": _lab(e, "sa"),
                   "description_en": (e.get("descriptions", {}).get("en") or {}).get("value", ""), "description_hi": (e.get("descriptions", {}).get("hi") or {}).get("value", ""),
                   "aliases_hi": " | ".join(a["value"] for a in e.get("aliases", {}).get("hi", [])), "aliases_en": " | ".join(a["value"] for a in e.get("aliases", {}).get("en", []))[:200]}
            for pid, col in PROPS.items():
                v = _claim_vals(e, pid)
                row[col] = " | ".join(name(x) if re.fullmatch(r"Q\d+", x) else x for x in v)
            row["enwiki"] = (e.get("sitelinks", {}).get("enwiki") or {}).get("title", ""); row["hiwiki"] = (e.get("sitelinks", {}).get("hiwiki") or {}).get("title", "")
            row["licence"] = "Wikidata CC0 1.0 (statements unverified community data)"; row["retrieved_at"] = now()
            rows.append(row)
            for f in imgs.get(q, []):
                c = com.get(f.replace("_", " "), com.get(f, {}))
                img_rows.append({"candidate_id": cid, "qid": q, "file": f, **c,
                                 "usable": "yes (subject to the stated licence and attribution)" if c.get("licence") else "no - licence not stated on file page"})
    def W(fn, rr):
        if not rr: return
        with open(DEST / fn, "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rr[0].keys())); w.writeheader(); w.writerows(rr)
    W("wikidata_enrichment.csv", rows); W("wikidata_commons_images.csv", img_rows)
    return {"candidates_with_qid": len(links), "entities": len(rows), "with_label_hi": sum(1 for r in rows if r["label_hi"]),
            "with_label_gu": sum(1 for r in rows if r["label_gu"]), "with_description_en": sum(1 for r in rows if r["description_en"]),
            "with_description_hi": sum(1 for r in rows if r["description_hi"]), "with_deity_P825": sum(1 for r in rows if r["dedicated_to"]),
            "with_heritage_designation": sum(1 for r in rows if r["heritage_designation"]), "with_inception": sum(1 for r in rows if r["inception"]),
            "with_image": len({r["candidate_id"] for r in img_rows}), "images_with_licence": sum(1 for r in img_rows if r.get("licence")),
            "with_enwiki": sum(1 for r in rows if r["enwiki"]), "with_hiwiki": sum(1 for r in rows if r["hiwiki"])}

if __name__ == "__main__":
    print(run())
