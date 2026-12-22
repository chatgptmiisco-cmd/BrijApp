"""Phase 3: ordered Gaudiya itinerary (contents) and 'Index over Places' of Sri Vraja-mandala Parikrama (Narayana Gosvami Maharaja;
2nd ed. 2007; copyright Gaudiya Vedanta Publications; PDF served by bvmlu.org). INTERNAL ONLY: only names, alt names, printed page numbers and
the chapter that page falls in are kept (facts about the book's structure); no prose. Diacritics use the book's Latin-1 font mapping."""
import re, json, pdfplumber
from .common import DATA, RAW, OUT

PDF = RAW / "phase3" / "bvmlu.pdf"
URL = "https://www.bvmlu.org/SBNM/books/srivrajmandalparikrama2ndedition.pdf"
CITE = "Narayana Gosvami Maharaja, Sri Vraja-mandala Parikrama, 2nd ed., Gaudiya Vedanta Publications 2007"
# Balaram-font Latin-1 -> IAST; ascii after
MAP = str.maketrans({"ä": "ā", "é": "ī", "ü": "ū", "å": "ṛ", "ï": "ñ", "ñ": "ṣ", "ë": "ṇ", "ì": "ṅ", "ö": "ṭ", "ò": "ḍ", "ç": "ś", "à": "ṁ",
                     "Ä": "Ā", "É": "Ī", "Ü": "Ū", "Å": "Ṛ", "Ï": "Ñ", "Ñ": "Ṣ", "Ë": "Ṇ", "Ì": "Ṅ", "Ö": "Ṭ", "Ò": "Ḍ", "Ç": "Ś", "À": "Ṁ"})
ASCII = str.maketrans({"ā": "a", "ī": "i", "ū": "u", "ṛ": "ri", "ñ": "n", "ṣ": "s", "ṇ": "n", "ṅ": "n", "ṭ": "t", "ḍ": "d", "ś": "s", "ṁ": "m", "ḥ": "h", "ḷ": "l",
                       "Ā": "A", "Ī": "I", "Ū": "U", "Ṛ": "Ri", "Ñ": "N", "Ṣ": "S", "Ṇ": "N", "Ṅ": "N", "Ṭ": "T", "Ḍ": "D", "Ś": "S", "Ṁ": "M", "’": "'"})
# printed page ranges of chapters (from the book's contents pages)
CHAPTERS = [(28, "Mathura"), (94, "Madhuvana"), (104, "Talavana"), (112, "Kumudavana"), (122, "Bahulavana"), (134, "Radha-kunda & Shyama-kunda"), (182, "Govardhana"),
            (260, "Kamyavana (Kamavana)"), (308, "Varsana (Vrishabhanupura)"), (352, "Nandagaon"), (400, "Javat (Yava Grama)"), (416, "Kokilavana and other pastime places"),
            (474, "Bhadravana & Bhandiravana"), (486, "Matavana"), (496, "Baelvana & Lohavana"), (510, "Mahavana-Gokula & Raval"), (540, "Akrura-ghata"),
            (547, "Yajna-sthala / Bhojana-sthala"), (552, "Vrindavana")]

def decode(s): return s.translate(MAP)
def asc(s): return decode(s).translate(ASCII)
def chapter_of(page):
    ch = None
    for p0, nm in CHAPTERS:
        if page >= p0: ch = nm
    return ch if page <= 668 else None

def itinerary():
    return [{"ordinal": i, "chapter_ascii": nm, "first_printed_page": p0} for i, (p0, nm) in enumerate(CHAPTERS, 1)]

def index_entries():
    out = []
    with pdfplumber.open(PDF) as pdf:
        for n in range(703, 714):
            pg = pdf.pages[n]; w = pg.width
            for side, box in (("L", (0, 0, 186, pg.height)), ("R", (186, 0, w - 22, pg.height))):
                lines = [l.strip() for l in (pg.crop(box).extract_text() or "").split("\n")]
                buf = ""
                for l in lines:
                    if not l or re.fullmatch(r"Index\s*ov\s*er\s*Places", l) or re.fullmatch(r"Çré\s*V?\s*raja-maëòala parikramä", l) or re.fullmatch(r"[A-ZÒ]", l) or re.fullmatch(r"–\s*\S+\s*–", l) or re.fullmatch(r"\d{3}", l): continue
                    buf = (buf + " " + l).strip() if buf else l
                    m = re.search(r"\s/\s*([\d,–\s-]+)$", buf)
                    if m:
                        out.append((buf[:m.start()].strip(), m.group(1))); buf = ""
    ents = []
    for name, pgs in out:
        name = re.sub(r"-\s+", "-", name)
        pages = []
        for part in re.split(r",\s*", pgs.strip()):
            mm = re.match(r"(\d+)(?:[–-](\d+))?", part.strip())
            if mm: pages.append(int(mm.group(1)))
        if not pages: continue
        main = re.split(r",\s*or\s+|\s+or\s+", name)
        ents.append({"printed": decode(name), "ascii": asc(name), "names_ascii": [asc(x).strip(" ,") for x in main], "pages": pages, "chapter": chapter_of(pages[0])})
    return ents

if __name__ == "__main__":
    e = index_entries(); print(len(e)); [print(x["ascii"], x["pages"], x["chapter"]) for x in e[:25]]
