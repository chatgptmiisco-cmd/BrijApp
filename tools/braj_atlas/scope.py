"""Provisional collection scope. NOT an authoritative Braj boundary.

The traditional 84 Kos Braj boundary is defined differently by different sources and has not yet been
obtained as a dataset. Until it is, collection uses this PROVISIONAL bounding box, deliberately wider than
the settlements named in the brief (Mathura, Deeg/Kaman in Rajasthan, Hodal in Haryana, Kosi, Chhata,
Baldeo, Raya...). Every record collected inside it is tagged scope='provisional_bbox_v0'. A place outside
the box is never excluded by that fact: records from named sources are kept wherever they are.
"""
SCOPE_VERSION = "provisional_bbox_v0"
BBOX = {"south": 27.25, "west": 77.05, "north": 28.05, "east": 78.00}   # lat/lon, WGS84

def tiles(rows=2, cols=3):
    b = BBOX
    dy, dx = (b["north"] - b["south"]) / rows, (b["east"] - b["west"]) / cols
    for r in range(rows):
        for c in range(cols):
            yield (round(b["south"] + r * dy, 4), round(b["west"] + c * dx, 4),
                   round(b["south"] + (r + 1) * dy, 4), round(b["west"] + (c + 1) * dx, 4))

def in_bbox(lat, lon):
    return lat is not None and lon is not None and BBOX["south"] <= lat <= BBOX["north"] and BBOX["west"] <= lon <= BBOX["east"]
