"""Normalise + classify staging records into a common category taxonomy.

Rules are explicit and recorded per record (category_method) so a reviewer can audit them. Nothing is
dropped silently: records judged out of scope get `excluded_reason` and are counted in the report.
"""
from __future__ import annotations
import re

GROUP = {
 "temple": "sacred_built", "shrine": "sacred_built", "samadhi": "sacred_built", "baithak": "sacred_built",
 "ashram_math": "sacred_built", "heritage_structure": "sacred_built", "other_place_of_worship": "sacred_built",
 "kund": "water", "pond_lake": "water", "ghat": "water", "well_baoli": "water", "river_canal": "water",
 "settlement": "settlement", "lodging": "lodging", "health": "health", "police": "amenity", "transport": "amenity",
 "toilet": "amenity", "drinking_water": "amenity", "parking": "amenity", "gaushala": "seva",
 "forest_grove": "ecology", "garden_park": "ecology", "parikrama_route": "route", "other_heritage": "sacred_built",
 "civic_other": "civic", "padav_sthal": "route_infrastructure", "unclassified_documented_place": "other_documented", "unnamed_water_body": "unnamed_feature", "unnamed_green_area": "unnamed_feature", "unclassified": "other",
}

NAME_RULES = [  # (regex on lower-cased latin+devanagari name, category)
 (r"chhatri|chattri|छतरी|haveli|हवेली|baradari|mahal|महल", "heritage_structure"),   # structure words win over a water/temple word in the same name (e.g. "Chhatri Kusum Sarovar")
 (r"police|thana|थाना", "police"),
 (r"hospital|dispensary|health cent|chikitsa|अस्पताल", "health"),
 (r"(school|college|tehsil|post office|bank|stadium|ground|office|bus stand|bus stop|railway|station|market|chauraha|crossing|park$)", "civic_other"),
 (r"baithak|बैठक|baithaka", "baithak"),
 (r"samadhi|samadh|समाधि", "samadhi"),
 (r"\bkund\b|kund$|कुंड|कुण्ड|\bkunda\b", "kund"),
 (r"sarovar|सरोवर|talab|तालाब|pokhar|पोखर|johad", "pond_lake"),
 (r"ghat|घाट", "ghat"),
 (r"baoli|bawdi|बावड़ी|\bwell\b|\bkua\b|कुआं|कूप", "well_baoli"),
 (r"mandir|temple|मंदिर|devalaya|dham\b|धाम|thakurdwara|ठाकुरद्वारा|math\b|मठ|\bdwara\b", "temple"),
 (r"ashram|आश्रम|kutir|कुटी", "ashram_math"),
 (r"gaushala|goshala|gau ?shala|गौशाला|गोशाला", "gaushala"),
 (r"\bvan\b|\bvana\b|upvan|वन\b|उपवन|grove", "forest_grove"),
 (r"chhatri|chattri|छतरी|haveli|हवेली|mahal|महल|fort|qila|किला|baradari|gate|darwaza|minar|palace|kos minar|bagichi|बगीची|bagh\b|kunj|कुंज", "heritage_structure"),
]

def by_name(name: str | None):
    n = (name or "").lower()
    for rx, cat in NAME_RULES:
        if re.search(rx, n):
            return cat
    return None

WD_EXCLUDE = {"gas station", "canal", "distributary", "levee", "stream", "human-geographic territorial entity",
              "constituency of the rajasthan legislative assembly", "constituency of the haryana legislative assembly",
              "constituency of the uttar pradesh legislative assembly", "district of india", "battle", "nagar panchayat government",
              "state private university", "state public university", "tower"}
WD_EXCLUDE_RX = re.compile(r"bank( of [\w ]+)? branch|bank branch|branch of|constituency|^station located on surface$")
WD_MAP = [
 (r"hindu temple|^temple$|temple complex|shrine|math", "temple"), (r"samadhi|tomb|mausoleum|cenotaph", "samadhi"),
 (r"village|human settlement|town|city|municipal|census town|locality|nagar", "settlement"),
 (r"hotel", "lodging"), (r"hospital|clinic", "health"), (r"railway station|bus station", "transport"),
 (r"temple tank|kund", "kund"), (r"lake|pond|lagoon|reservoir|marsh|step ?well|baoli", "pond_lake"), (r"^river$|^stream$", "river_canal"),
 (r"kos minar|palace|fort|archaeological|monument|haveli|gate|mosque|church|chhatri|cenotaph|mound|religious building|pilgrimage site|inscription|statue|milestone|building complex|museum|relief sculpture|cave|hill", "heritage_structure"),
 (r"forest|garden|park|sanctuary|bird|wildlife|grove", "forest_grove"),
]

def classify(r: dict) -> dict:
    """Returns {'category','method','excluded_reason'}."""
    src, raw, name = r["source"], (r.get("category_raw") or ""), r.get("name_raw")
    tags = r.get("tags") or {}
    if src == "upbtvp_bdp":
        c = {"temple": "temple", "kund": "kund", "ghat": "ghat", "ghats": "ghat"}.get(raw)
        if c: return {"category": c, "method": "source_typology", "excluded_reason": None}
        c = by_name(name)
        return {"category": c or "other_heritage", "method": "name_keyword" if c else "source_typology_other", "excluded_reason": None}
    if src == "wikidata":
        labels = [x.strip().lower() for x in raw.split("|") if x.strip()]
        if not labels:
            return {"category": "unclassified", "method": "none", "excluded_reason": "wikidata item without instance-of"}
        for l in labels:
            if l in WD_EXCLUDE or WD_EXCLUDE_RX.search(l):
                return {"category": "unclassified", "method": "wikidata_p31", "excluded_reason": f"out of scope type: {l}"}
        for l in labels:
            for rx, c in WD_MAP:
                if re.search(rx, l):
                    return {"category": c, "method": "wikidata_p31", "excluded_reason": None}
        return {"category": "unclassified", "method": "wikidata_p31", "excluded_reason": f"unmapped type: {labels[0]}"}
    if src == "traditional_docs":
        return {"category": raw if raw in GROUP else "unclassified_documented_place", "method": "document_label", "excluded_reason": None}
    if src == "braj_foundation_public":
        c = by_name(name)
        return {"category": c or "unclassified_documented_place", "method": "name_keyword", "excluded_reason": None}
    if src in ("osm", "osm_pbf"):
        t = tags; a = t.get("amenity"); h = t.get("historic"); rel = (t.get("religion") or "").lower()
        if t.get("place"):
            return {"category": "settlement", "method": "osm_tag", "excluded_reason": None}
        if a == "place_of_worship" or t.get("building") in ("temple", "shrine") or h in ("temple", "shrine", "wayside_shrine"):
            if rel in ("", "hindu", "jain") or t.get("building") in ("temple", "shrine") or h in ("temple", "shrine", "wayside_shrine"):
                n = by_name(name)
                if n in ("samadhi", "baithak", "ashram_math"): return {"category": n, "method": "osm_tag+name", "excluded_reason": None}
                return {"category": "shrine" if (h == "wayside_shrine" or t.get("building") == "shrine") else "temple", "method": "osm_tag", "excluded_reason": None}
            return {"category": "other_place_of_worship", "method": "osm_tag(religion=%s)" % rel, "excluded_reason": None}
        if t.get("route") or (t.get("highway") and re.search("arikrama|परिक्रमा", name or "", re.I)):
            return {"category": "parikrama_route", "method": "osm_tag+name", "excluded_reason": None}
        n = by_name(name)
        if t.get("natural") == "water" or t.get("water") or t.get("ghat") or t.get("man_made") in ("pier", "water_well"):
            if n in ("kund", "ghat", "well_baoli", "pond_lake"): return {"category": n, "method": "osm_tag+name", "excluded_reason": None}
            if t.get("man_made") == "water_well": return {"category": "well_baoli", "method": "osm_tag", "excluded_reason": None}
            if not name: return {"category": "unnamed_water_body", "method": "osm_tag(no name)", "excluded_reason": None}
            return {"category": "pond_lake", "method": "osm_tag", "excluded_reason": None}
        if (t.get("natural") == "wood" or t.get("landuse") == "forest") and not name:
            return {"category": "unnamed_green_area", "method": "osm_tag(no name)", "excluded_reason": None}
        if t.get("natural") == "wood" or t.get("landuse") == "forest" or t.get("boundary") == "protected_area":
            return {"category": "forest_grove", "method": "osm_tag", "excluded_reason": None}
        if t.get("leisure") in ("garden", "park", "nature_reserve"):
            return {"category": "forest_grove" if n == "forest_grove" else "garden_park", "method": "osm_tag", "excluded_reason": None}
        if t.get("tourism") in ("hotel", "guest_house", "hostel", "motel") or t.get("building") == "dormitory":
            return {"category": "lodging", "method": "osm_tag", "excluded_reason": None}
        if a in ("hospital", "clinic", "doctors", "pharmacy") or t.get("healthcare"):
            return {"category": "health", "method": "osm_tag", "excluded_reason": None}
        if a == "police": return {"category": "police", "method": "osm_tag", "excluded_reason": None}
        if a == "bus_station" or t.get("railway") or t.get("public_transport"): return {"category": "transport", "method": "osm_tag", "excluded_reason": None}
        if a == "toilets": return {"category": "toilet", "method": "osm_tag", "excluded_reason": None}
        if a == "drinking_water": return {"category": "drinking_water", "method": "osm_tag", "excluded_reason": None}
        if a == "parking": return {"category": "parking", "method": "osm_tag", "excluded_reason": None}
        if n: return {"category": n, "method": "name_keyword", "excluded_reason": None}
        if h: return {"category": "heritage_structure", "method": "osm_tag(historic=%s)" % h, "excluded_reason": None}
        return {"category": "unclassified", "method": "none", "excluded_reason": "no classifiable tag"}
    return {"category": "unclassified", "method": "none", "excluded_reason": "unknown source"}
