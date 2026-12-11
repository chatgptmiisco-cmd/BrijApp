"""Multilingual name normalisation: Devanagari/Latin -> a consonant skeleton that survives spelling variants
(Braj/Brij/Vraj, Barsana/Barsānā/बरसाना). Used ONLY as one piece of evidence; never merges on its own."""
from __future__ import annotations
import re, unicodedata, difflib
from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate

GENERIC = {"shri", "shree", "sri", "shriji", "ji", "ka", "ki", "ke", "the", "of", "old", "temple", "mandir", "mandira", "mandiram",
           "ancient", "prachin", "pracheen", "new", "sri", "shrii", "thakur", "thakurji", "devi", "dev", "bhagwan", "maharaj"}
BRAJ = re.compile(r"\b(braj|brij|vraj|vrij|brajbhoomi)\b")

def to_latin(s: str) -> str:
    if re.search(r"[ऀ-ॿ]", s):
        s = transliterate(s, sanscript.DEVANAGARI, sanscript.ITRANS)
    s = unicodedata.normalize("NFKD", s)
    return "".join(ch for ch in s if not unicodedata.combining(ch)).lower()

SYN = {"masjid": "mosque", "masjida": "mosque", "girja": "church", "girjaghar": "church", "sarover": "sarovar", "talab": "taal", "tal": "taal", "mahadeo": "mahadev",
       "shiva": "shiv", "kunda": "kund", "ghata": "ghat", "chattri": "chhatri", "chatri": "chhatri", "quila": "qila", "kila": "qila", "fort": "qila"}
STRUCTURE = {"chhatri", "haveli", "mahal", "baradari", "gate", "darwaza", "minar", "qila", "palace", "samadhi", "ghat", "kund", "sarovar", "taal", "station", "railway", "school", "college", "hospital", "ashram", "dharamshala", "garden", "bagichi", "kunj", "van"}

def tokens(name: str | None):
    if not name: return []
    s = BRAJ.sub("braj", to_latin(name))
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return [SYN.get(t, t) for t in s.split() if t not in GENERIC]

def skeleton_token(t: str) -> str:
    t = t.replace("w", "v").replace("ph", "f").replace("sh", "s").replace("chh", "c").replace("ch", "c").replace("kh", "k")
    t = t.replace("aa", "a").replace("ee", "i").replace("oo", "u").replace("ii", "i").replace("uu", "u").replace("ai", "e").replace("au", "o")
    t = t.replace("y", "i").replace("z", "j").replace("ksh", "ks").replace("x", "ks")
    t = re.sub(r"(.)\1+", r"\1", t)
    return t[:1] + re.sub(r"[aeiou]", "", t[1:]) if t else t

def skeleton(name: str | None) -> str:
    return "".join(skeleton_token(t) for t in tokens(name) if not t.isdigit())

def disc_marks(name: str | None) -> set[str]:
    """digits / single-letter suffixes that distinguish otherwise identical names (e.g. 'Kund 2', '001a')."""
    return {t for t in tokens(name) if re.fullmatch(r"\d+[a-z]?", t) or len(t) == 1}

def similarity(a: str | None, b: str | None) -> float | None:
    sa, sb = skeleton(a), skeleton(b)
    if not sa or not sb: return None
    return difflib.SequenceMatcher(None, sa, sb).ratio()


def token_compare(a: str | None, b: str | None, thr: float = 0.78):
    """Token-level comparison after generic-word removal. Returns (matched, only_a, only_b) token lists.
    Two names are only 'the same' if nothing distinctive is left over on either side."""
    ta, tb = [t for t in tokens(a)], [t for t in tokens(b)]
    rb, matched, only_a = list(tb), [], []
    for t in ta:
        best, bi = 0.0, None
        for i, u in enumerate(rb):
            r = difflib.SequenceMatcher(None, skeleton_token(t), skeleton_token(u)).ratio() if (t != u) else 1.0
            if r > best: best, bi = r, i
        if bi is not None and best >= thr: matched.append((t, rb.pop(bi)))
        else: only_a.append(t)
    return matched, only_a, rb
