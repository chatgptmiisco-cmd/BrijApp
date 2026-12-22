"""Application dataset generated DIRECTLY from the local database (schema 2). Replaces export_app_bundle.py as the source of the app bundle.
Writes the COMPLETE bundle to ../braj-atlas-restricted-archive/04_full_bundle/ (outside the repo), the PUBLIC-tier bundle (tier public_candidate only, claim texts of
non-redistributable sources withheld) to apps/mobile/src/features/atlas/atlas-public.generated.json, and out/internal/exports/app_bundle_manifest.json (counts, exclusions and reasons, checked by db_app_check.py).

Rules (docs/braj-atlas/DB_CONTRACTS.md): only canonical places (merged_into is null); duplicates become aliases of their canonical place; a point
is emitted only for located places with a centroid, settlements and forest representative points, and the single name-matched point; 'unresolved'
documented records and NOCOORD source leads are excluded; settlements are included only when something documented hangs on them; photographs are
included only when identity_check = visual_and_metadata; machine Hindi/Gujarati and unreviewed scripture keep their review flags."""
import os, re, json, math, collections
from .common import ROOT, OUT, now
from . import db_import as I

ARCHIVE = ROOT.parent / "braj-atlas-restricted-archive"          # C:\Users\HP\Downloads\BrijApp\braj-atlas-restricted-archive (outside the repository)
BUNDLE = ARCHIVE / "04_full_bundle/atlas-full.generated.json"    # COMPLETE schema-2 bundle incl. restricted tier: never in the repo, never uploaded
PUBLIC = ROOT / "apps/mobile/src/features/atlas/atlas-public.generated.json"   # public_candidate tier only: the only file that is uploaded to Supabase
MANIFEST = OUT / "internal/exports/app_bundle_manifest.json"

# display groups (user-facing destinations); `dest` False = not counted as a pilgrimage destination
GROUPS = [
 ("temple", "Temples", "मंदिर", "મંદિર", True, ["temple", "shrine", "other_place_of_worship"]),
 ("water", "Kunds & Sarovars", "कुंड और सरोवर", "કુંડ અને સરોવર", True, ["kund", "kund_sarovar", "pond_lake", "well_baoli", "river_canal"]),
 ("ghat", "Ghats", "घाट", "ઘાટ", True, ["ghat"]),
 ("forest", "Vans, upvans & groves", "वन, उपवन और कुंज", "વન, ઉપવન અને કુંજ", True, ["forest_grove", "traditional_forest", "garden_park"]),
 ("leela", "Leela sthals", "लीला स्थल", "લીલા સ્થળ", True, ["leela_sthal"]),
 ("ashram", "Ashrams & bhajan kutirs", "आश्रम और भजन कुटीर", "આશ્રમ અને ભજન કુટીર", True, ["ashram_math", "ashram_bhajan_kutir"]),
 ("baithak", "Baithaks", "बैठक", "બેઠક", True, ["baithak"]),
 ("samadhi", "Samadhis", "समाधि", "સમાધિ", True, ["samadhi"]),
 ("hill", "Sacred hills", "पावन पर्वत", "પાવન પર્વત", True, ["sacred_hill"]),
 ("monument", "Historical monuments", "ऐतिहासिक स्मारक", "ઐતિહાસિક સ્મારક", True, ["heritage_structure", "other_heritage", "heritage_site", "other_documented"]),
 ("stop", "Pilgrimage stops", "तीर्थ पड़ाव", "તીર્થ પડાવ", True, ["pilgrimage_stop", "padav_sthal"]),
 ("village", "Villages & towns", "गाँव और नगर", "ગામ અને નગર", True, ["settlement"]),
 ("seva", "Seva (gaushala)", "सेवा (गौशाला)", "સેવા (ગૌશાળા)", True, ["gaushala"]),
 ("facility", "Visitor facilities", "यात्री सुविधाएँ", "યાત્રી સુવિધાઓ", False, ["lodging", "health", "transport", "drinking_water", "parking", "toilet", "police"]),
 ("names", "Historical names", "ऐतिहासिक नाम", "ઐતિહાસિક નામ", False, ["historical_settlement_name"]),
]
CAT2G = {c: g[0] for g in GROUPS for c in g[5]}

def lines_of(d):
    """Flatten the darshan jsonb into readable lines (keeps every season/label as recorded)."""
    out = []
    if isinstance(d, str): return [d]
    for k, v in (d or {}).items():
        if isinstance(v, dict): out.append(f"{k}: " + "; ".join(f"{a} {b}" for a, b in v.items()))
        else: out.append(f"{k}: {v}")
    return out

def hav(a, b, c, d):
    p = math.pi / 180; x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))

def run(db="braj_atlas_local"):
    cn = I.conn(db, os.environ["BRAJ_TEST_DB_PASSWORD"]); cur = cn.cursor()
    def q(sql, a=None): cur.execute(sql, a); return cur.fetchall()
    excl = collections.OrderedDict()
    # ---------------- places
    rows = q("""select p.id, p.canonical_code, p.place_kind, p.category_code, p.name_primary, p.state, p.district, p.settlement, p.geo_precision, p.geo_basis,
                st_y(p.centroid), st_x(p.centroid), s.canonical_code, s.name_primary, p.merged_into, p.data_origin, atlas.place_is_publicly_redistributable(p.id)
                from atlas.places p left join atlas.places s on s.id=p.settlement_place_id where p.canonical_code not like 'NOCOORD:%'""")
    byid = {r[0]: r for r in rows}
    dup_of = {r[0]: r[14] for r in rows if r[14]}
    canon = [r for r in rows if not r[14]]
    excl["duplicate_records_folded_into_canonical"] = len(rows) - len(canon)
    excl["source_leads_without_coordinates (NOCOORD, not destinations)"] = q("select count(*) from atlas.places where canonical_code like 'NOCOORD:%'")[0][0]
    # which settlements have something documented
    ref_sett = {r[0] for r in q("""select distinct s.id from atlas.places s where s.place_kind='settlement' and (
        exists(select 1 from atlas.profiles f where f.place_id=s.id and f.is_current) or exists(select 1 from atlas.places d where d.settlement_place_id=s.id and d.merged_into is null)
        or exists(select 1 from atlas.claims c where c.place_id=s.id) or exists(select 1 from atlas.scripture_place_links l where l.place_id=s.id))""")}
    keep = []
    for r in canon:
        pid, code, kind, cat = r[0], r[1], r[2], r[3]
        if cat == "unresolved": excl["unresolved_documented_records (kept in database only)"] = excl.get("unresolved_documented_records (kept in database only)", 0) + 1; continue
        if kind == "settlement" and pid not in ref_sett: excl["settlement_reference_records_with_nothing_documented"] = excl.get("settlement_reference_records_with_nothing_documented", 0) + 1; continue
        keep.append(r)
    ids = {r[0] for r in keep}
    # ---------------- names / aliases
    names = collections.defaultdict(list)
    for pid, lang, kind, nm, org in q("select place_id, language, kind, name, translation_origin from atlas.place_names"): names[pid].append((lang, kind, nm, org))
    # ---------------- profiles
    prof = {}
    for pid, fid, lvl, ls, narr in q("select place_id, id, level_written, location_status, narration_kind from atlas.profiles where is_current"): prof[pid] = [fid, lvl, ls]
    texts = collections.defaultdict(dict)
    for fid, sec, lang, body, org, rv in q("select profile_id, section, language, body, translation_origin, review_status from atlas.profile_texts where section in ('short','spiritual','historical')"):
        texts[fid].setdefault(sec, {})[lang] = body
    cites = collections.defaultdict(set)
    for fid, cid in q("select pc.profile_id, c.claim_id from atlas.profile_claims pc join atlas.claims c on c.id=pc.claim_id"): cites[fid].add(cid)
    claims = {}
    for cid, sc, pg, cl, tx, cf in q("select claim_id, source_code, page_ref, claim_class, text, conflict_note from atlas.claims"): claims[cid] = {"s": sc, "p": pg, "c": cl, "t": tx, **({"x": cf} if cf else {})}
    # ---------------- other facets
    scr = collections.defaultdict(list)
    for pid, rk, wk, dv, ch, lv, ln, kind, nm, rs in q("""select l.place_id, r.record_key, r.work, r.division, r.chapter, r.leela, l.name_as_printed, l.link_kind, l.name_as_printed, r.review_status
                                                   from atlas.scripture_place_links l join atlas.scripture_records r on r.id=l.record_id where l.place_id is not null"""):
        scr[pid].append({"w": wk, "d": dv, "ch": ch, "l": lv, "n": nm, "k": kind})
    photos = collections.defaultdict(list); ph_excl = collections.Counter()
    for pid, ac, ft, su, cr, lic, lu, at, sa, ic, ms, ie in q("select place_id, asset_code, file_title, source_url, creator, licence, licence_url, attribution_text, share_alike, identity_check, moderation_status, identity_evidence from atlas.place_media"):
        tgt = dup_of.get(pid, pid)
        if ic != "visual_and_metadata" or ms != "approved" or tgt not in ids: ph_excl[ic if ic != "visual_and_metadata" else "not_approved_or_place_excluded"] += 1; continue
        photos[tgt].append({"a": ac, "f": ft, "cr": cr, "li": lic, "lu": lu, "at": at, "sa": bool(sa), "u": su, "ic": ic})
    # notability signals (not claims about the place): number of independent sources and whether a Wikidata item exists
    notab = {r[0]: (r[1], r[2]) for r in q("""select l.place_id, count(distinct d.code), bool_or(d.code = 'wikidata') from atlas.place_source_records l
        join atlas.source_records sr on sr.id = l.source_record_id join atlas.data_sources d on d.id = sr.source_id group by 1""")}
    vis = {}
    for pid, rc, dj, su, ro, vs, ct, nt in q("select place_id, record_code, darshan, source_url, retrieved_on, verification_status, contact, notes from atlas.temple_timings"):
        tgt = dup_of.get(pid, pid)
        if isinstance(dj, str): continue                      # 'no timings published' records: unknown stays unknown
        vis[tgt] = {"site": su, "on": str(ro), "st": vs, "t": lines_of(dj), **({"ph": ct.get("phone")} if ct.get("phone") else {}), **({"em": ct.get("email")} if ct.get("email") else {}), **({"nt": nt} if nt else {})}
    ent = collections.defaultdict(lambda: collections.defaultdict(dict)); trad = collections.defaultdict(set)
    for pid, sc, e in q("select place_id, source_code, entities from atlas.claims where place_id is not null"):
        if sc.startswith("pushtimarg"): trad[pid].add("Pushtimarg")
        if sc.startswith("vmp"): trad[pid].add("Gaudiya")
        for k, key in (("deities", "deities"), ("saints", "saints"), ("leelas", "leelas"), ("festivals", "festivals")):
            for v in (e or {}).get(key, []) or []:
                if isinstance(v, str) and v.strip(): ent[pid][k].setdefault(v.strip().lower(), v.strip())
    routes = [{"code": c, "en": n, "km": float(km), "geometry": json.loads(g)} for c, n, km, g in q("select code, name_en, st_length(geom::geography)/1000, st_asgeojson(st_simplifypreservetopology(geom, 0.00003), 6) from atlas.parikrama_routes where geom is not null")]
    verif = dict(q("select place_id, status from atlas.verifications where field='location'"))
    corr = q("select targets, correction_type, action, status from atlas.correction_log where status='applied' and correction_type in ('suppress_coordinate','distinct_same_name','relation_proximity_only')")
    notes = {}
    for tg, ty, ac, stt in corr:
        for t in tg:
            if ty == "suppress_coordinate": notes[t] = "The only available coordinate is defective and is withheld; this place is not shown on the map."
            elif ty == "distinct_same_name": notes.setdefault(t, ac)
            elif ty == "relation_proximity_only" and t in tg: notes.setdefault(t, ac)
    aprx = {pid: (la, lo) for pid, la, lo in q("select distinct on (place_id) place_id, lat, lon from atlas.place_geo_assessments where precision='approximate_near_anchor' order by place_id, assessed_on desc")}
    # derived state/district for places without their own (nearest located place with a district, <= 10 km)
    ref = [(r[10], r[11], r[5], r[6]) for r in canon if r[10] is not None and r[5] and r[2] == "located"]
    cell = collections.defaultdict(list)
    for la, lo, st, di in ref: cell[(round(la, 1), round(lo, 1))].append((la, lo, st, di))
    def derive(la, lo):
        best = None
        for dx in (-0.1, 0, 0.1):
            for dy in (-0.1, 0, 0.1):
                for a, b, st, di in cell.get((round(la + dx, 1), round(lo + dy, 1)), []):
                    d = hav(la, lo, a, b)
                    if d <= 10 and (best is None or d < best[0]): best = (d, st, di)
        return (best[1], best[2]) if best else (None, None)
    sett_ll = {r[0]: (r[10], r[11]) for r in canon if r[2] == "settlement"}
    sett_by_code = {r[1]: r for r in canon}
    # ---------------- assemble
    out, aka_total = [], 0
    dups_by_canon = collections.defaultdict(list)
    for d, c in dup_of.items(): dups_by_canon[c].append(d)
    gcount = collections.Counter()
    for r in keep:
        pid, code, kind, cat, nm, st, di, sett, gp, gb, lat, lon, scode, sname, _, origin, redis = r
        g = CAT2G.get(cat, "monument")
        nl = names[pid]
        pick = lambda lang, kinds: next((x for x in nl if x[0] == lang and x[1] in kinds), None)
        en = pick("en", ("primary",)); hi = pick("hi", ("primary",)) or pick("hi", ("transliteration",)); gu = pick("gu", ("primary",)) or pick("gu", ("transliteration",))
        alt = sorted({x[2] for x in nl if x[2] not in (en[2] if en else None, hi[2] if hi else None, gu[2] if gu else None)})
        for d in dups_by_canon.get(pid, []):
            aka_total += 1
            alt += [x[2] for x in names[d] if x[2] not in alt]
        if not (st and di):
            ll = (lat, lon) if lat is not None else (sett_ll.get(next((k for k, v in byid.items() if v[1] == scode), None)) if scode else None)
            if ll and ll[0] is not None:
                ds, dd = derive(*ll); st, di = st or ds, di or dd
        suppressed = gp == "unknown" and kind == "located" and lat is None
        p = {"id": code, "n": {"en": en[2] if en else (nm if not HI(nm) else None), "hi": hi[2] if hi else None, "gu": gu[2] if gu else None, "raw": nm},
             "nm": {"hi": hi[3] if hi else None, "gu": gu[3] if gu else None},                 # translation_origin of the Hindi/Gujarati names
             "cat": cat, "g": g, "k": {"located": "L", "documented_unlocated": "D", "settlement": "S", "forest_point": "F"}[kind],
             "lat": lat, "lon": lon, "st": st, "di": di, "set": sname or sett, "sid": scode, "gp": gp, "gb": gb,
             "vl": ({"imported": "imported", "source_documented": "source_documented", "cross_source_corroborated": "cross_source_corroborated", "field_verified": "field_verified"}.get(verif.get(pid), "source_documented")),
             "tier": "public_candidate" if redis else "restricted", "unloc": lat is None}
        if alt: p["alt"] = alt[:12]
        if gp == "name_matched_unconfirmed":     # a same-name feature's point: never a marker, shown in the detail only as unconfirmed
            p["lat"] = p["lon"] = None; p["unloc"] = True; p["ga"] = {"lat": lat, "lon": lon, "unconfirmed": True}
            p["note"] = "Name-matched only: the same name occurs in a government record at this point, but the identity is not confirmed. Not shown on the map."
        elif kind == "forest_point" and gp in ("village_level", "regional", "unknown") and lat is not None:
            # a village-level point is a village centre, not the grove: never drawn as a marker
            p["lat"] = p["lon"] = None; p["unloc"] = True
            p["note"] = "Known only to lie near this village; the grove itself is not located, so it is not shown on the map."
        elif pid in aprx: p["ga"] = {"lat": aprx[pid][0], "lon": aprx[pid][1]}
        if code in notes: p["note"] = notes[code]
        if suppressed: p["note"] = notes.get(code) or "No reliable coordinate."
        if pid in prof:
            fid, lvl, ls = prof[pid]; t = texts.get(fid, {})
            if t: p["pf"] = {"lvl": lvl, "ls": ls, **{k: v for k, v in t.items()}, "c": sorted(cites.get(fid, []))}
        if pid in ent: p["en"] = {k: sorted(v.values())[:8] for k, v in ent[pid].items() if v}
        if pid in trad: p["tr"] = sorted(trad[pid])
        if pid in scr: p["sc"] = scr[pid][:10]
        if pid in photos: p["ph"] = photos[pid]
        if pid in vis: p["vis"] = vis[pid]
        if pid in notab: p["ns"] = notab[pid][0]; p["wd"] = bool(notab[pid][1])
        out.append(p); gcount[g] += 1
    used = {c for p in out for c in (p.get("pf") or {}).get("c", [])}
    srcs = {code: (nm, lic, red) for code, nm, lic, red in q("select code, name, licence, redistribution_allowed from atlas.data_sources")}
    bundle = {"schema": 2, "generated_at": now(), "source": "database braj_atlas_local (tools/braj_atlas/db_app_bundle.py)",
              "scope": "provisional_bbox_v0", "note": "INTERNAL. Source-documented records; nothing reviewed by a person or field-verified. Hindi/Gujarati are machine output awaiting review; scripture is AI interpretation awaiting Sanskrit expert review.",
              "groups": [{"id": g[0], "en": g[1], "hi": g[2], "gu": g[3], "dest": g[4]} for g in GROUPS],
              "attribution": {c: f"{v[0]} ({v[1]})" for c, v in srcs.items()},
              "routes": routes, "claims": {c: claims[c] for c in sorted(used) if c in claims},
              "places": out}
    BUNDLE.parent.mkdir(parents=True, exist_ok=True)
    BUNDLE.write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    write_public(bundle, srcs)
    nloc = sum(1 for p in out if p["lat"] is not None); nun = len(out) - nloc
    dest = [p for p in out if next(g[4] for g in GROUPS if g[0] == p["g"])]
    man = {"generated_at": bundle["generated_at"], "entries": len(out), "mapped": nloc, "searchable_without_coordinates": nun, "destinations": len(dest),
           "destinations_mapped": sum(1 for p in dest if p["lat"] is not None), "non_destination_reference_entries": len(out) - len(dest),
           "by_group": dict(gcount), "by_kind": dict(collections.Counter(p["k"] for p in out)), "with_profile": sum(1 for p in out if "pf" in p), "with_hindi_profile": sum(1 for p in out if (p.get("pf") or {}).get("short", {}).get("hi")),
           "with_gujarati_profile": sum(1 for p in out if (p.get("pf") or {}).get("short", {}).get("gu")), "with_spiritual": sum(1 for p in out if (p.get("pf") or {}).get("spiritual")), "with_historical": sum(1 for p in out if (p.get("pf") or {}).get("historical")),
           "with_scripture_links": sum(1 for p in out if "sc" in p), "scripture_links": sum(len(p["sc"]) for p in out if "sc" in p), "places_with_photos": sum(1 for p in out if "ph" in p), "photos_in_bundle": sum(len(p.get("ph", [])) for p in out),
           "photos_withheld": dict(ph_excl), "places_with_official_timings": sum(1 for p in out if "vis" in p), "claims_in_bundle": len(bundle["claims"]), "aliases_from_duplicates": aka_total,
           "exclusions": dict(excl), "bytes": os.path.getsize(BUNDLE)}
    MANIFEST.parent.mkdir(parents=True, exist_ok=True); MANIFEST.write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")
    cn.close(); return man

def write_public(bundle, srcs):
    """Public tier only. Claim text of sources that do not allow redistribution (e.g. copyright-reserved, facts-only sources) is withheld:
    the id, source and class stay so the evidence list can say where a statement comes from."""
    pub = [p for p in bundle["places"] if p["tier"] == "public_candidate"]
    used = {c for p in pub for c in (p.get("pf") or {}).get("c", [])}
    claims = {}
    for c in sorted(used):
        cl = bundle["claims"].get(c)
        if not cl: continue
        red = srcs.get(re.sub(r"_p\d+$", "", cl["s"]), (None, None, None))[2]
        claims[c] = cl if red == "yes" else {**{k: v for k, v in cl.items() if k not in ("t", "n")}, "t": "", "w": True}
    used_src = {cl["s"] for cl in claims.values()}
    pb = {**{k: v for k, v in bundle.items() if k not in ("places", "claims", "attribution")},
          "note": "Source-documented records; nothing here is reviewed by a person or field-verified. Hindi/Gujarati are machine output awaiting review; scripture is AI interpretation awaiting Sanskrit expert review.",
          "tier": "public_candidate", "attribution": {c: v for c, v in bundle["attribution"].items() if c in used_src or c in ("osm", "commons", "wikidata")},
          "claims": claims, "places": pub}
    PUBLIC.write_text(json.dumps(pb, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

def HI(s): return bool(s and re.search(r"[ऀ-ॿ઀-૿]", s))

if __name__ == "__main__": print(json.dumps(run(), indent=1, ensure_ascii=False))
