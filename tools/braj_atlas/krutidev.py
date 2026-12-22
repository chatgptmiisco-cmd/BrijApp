"""Kruti Dev 010 (legacy 8-bit Hindi font encoding) -> Unicode Devanagari.

No maintained converter was available on PyPI (krutidev, krutidev-to-unicode,
hindi-font-converter all 404), so this implements the standard algorithm:

1. Longest-match tokenisation of Kruti Dev glyph codes into Unicode (full and
   half consonant forms, vowels, matras, nukta forms, conjunct glyphs).
2. 'f' (i-matra) reordering: Kruti Dev types the short-i glyph BEFORE the
   consonant cluster; Unicode puts it AFTER the whole cluster (incl. half forms).
3. 'Z' (reph) reordering: Kruti Dev types the reph glyph AFTER the cluster and
   its matras; Unicode puts RA+virama BEFORE the cluster.

Only glyph codes verified against rendered pages / the standard layout are mapped.
Unmapped non-ASCII glyphs are left untouched and reported by `unmapped()` so that
callers can refuse to import them.

Latin text embedded in a legacy-font run must be protected by the caller by
shifting it into the private-use block (see `protect_latin`/PUA_BASE); those
code points pass through unchanged (decoded back to ASCII).
"""
import re

PUA_BASE = 0xE000  # protect_latin: chr(PUA_BASE + ord(ch)) for ch in ASCII

H = '्'  # halant
# internal markers (private-use, never present in PDF text)
REPH = ''        # Kruti Dev 'Z': reph glyph, typed after the cluster
PREFIX_RI = ''   # 'Æ': prefix glyph = reph + i-matra on the following cluster
PREFIX_IM = ''   # 'Ç': prefix glyph = i-matra + anusvara on the following cluster
PREFIX_RIM = ''  # 'É': prefix glyph = reph + i-matra + anusvara
# --- consonants: (full, half) keyed by Kruti Dev code -----------------------
_FULL = {
    'd': 'क', '[k': 'ख', 'x': 'ग', '?k': 'घ', '³': 'ङ',
    'p': 'च', 'N': 'छ', 't': 'ज', '>': 'झ', '¥': 'ञ',
    'V': 'ट', 'B': 'ठ', 'M': 'ड', '<': 'ढ', '.k': 'ण',
    'r': 'त', 'Fk': 'थ', 'n': 'द', '/k': 'ध', 'u': 'न',
    'i': 'प', 'Q': 'फ', 'c': 'ब', 'Hk': 'भ', 'e': 'म',
    ';': 'य', 'j': 'र', 'y': 'ल', 'G': 'ळ', 'o': 'व',
    "'k": 'श', '"k': 'ष', 'l': 'स', 'g': 'ह',
}
_HALF = {
    'D': 'क', '[': 'ख', 'X': 'ग', '?': 'घ',
    'P': 'च', 'T': 'ज', '.': 'ण',
    'R': 'त', 'F': 'थ', '/': 'ध', 'U': 'न',
    'I': 'प', '¶': 'फ', 'C': 'ब', 'H': 'भ', 'E': 'म',
    '¸': 'य', 'Y': 'ल', 'O': 'व', "'": 'श', '"': 'ष', 'L': 'स',
}
# full forms that are typed as half+'k' (Dk, Pk, ...): same letter as the half form
_FULL_VIA_HALF = {k + 'k': v for k, v in _HALF.items() if (k + 'k') not in _FULL}

MAP = {}
for _k, _v in _FULL.items():
    MAP[_k] = _v
for _k, _v in _FULL_VIA_HALF.items():
    MAP[_k] = _v
for _k, _v in _HALF.items():
    MAP[_k] = _v + H

MAP.update({
    # nukta consonants (consonant code + '+')
    'd+': 'क़', '[+k': 'ख़', '[+': 'ख़' + H, 'x+': 'ग़', 't+': 'ज़', 'T+': 'ज़' + H,
    'M+': 'ड़', '<+': 'ढ़', 'Q+': 'फ़', ';+': 'य़', 'j+': 'ऱ', 'u+': 'ऩ',
    # conjunct / ligature glyphs
    '{k': 'क्ष', '{': 'क्ष' + H, '=': 'त्र', 'K': 'ज्ञ', 'J': 'श्र',
    'ç': 'प्र', 'Ø': 'क्र', 'ª': '्र',
    '–': 'दृ', '—': 'कृ', 'ä': 'क्त', 'Ù': 'त्त', 'Ùk': 'त्त',
    'z': '्र', 'æ': 'द्र', 'í': 'द्द', 'ó': 'स्र', 'à': 'ह्न', 'ô': 'क्क', 'Ü': 'श्व',
    'ã': 'ह्म', 'ê': 'ट्ट', 'ë': 'ट्ठ', 'î': '्य', 'ï': 'ड्ढ', 'Ý': 'फ्र', 'â': 'हृ',
    'è': 'ध्', 'èk': 'ध', 'Ã': 'ई', 'È': 'ीं', '‚': 'ॉ', 'v‚': 'ऑ', 'vkW': 'ऑ', 'kW': 'ॉ', 'W': 'ॉ', '': '•',
    'Ê': 'ी' + REPH, '±': REPH + 'ं', 'Æ': PREFIX_RI, 'Ç': PREFIX_IM, 'É': PREFIX_RIM,
    'Z': REPH, '}': 'द्व', '|': 'द्य',
    # vowels
    'v': 'अ', 'vk': 'आ', 'vks': 'ओ', 'vkS': 'औ', 'b': 'इ', 'bZ': 'ई',
    'm': 'उ', 'Å': 'ऊ', '_': 'ऋ', ',': 'ए', ',s': 'ऐ',
    # matras / signs
    'k': 'ा', 'f': 'ि', 'h': 'ी', 'q': 'ु', 'w': 'ू', '`': 'ृ',
    's': 'े', 'S': 'ै', 'ks': 'ो', 'kS': 'ौ', 'a': 'ं', '¡': 'ँ', '~': H,
    # punctuation
    'A': '।', 'AA': '॥', '&': '-', '%': ':', '-': '.', ']': ',', ')': 'द्ध', '@': '/', '¼': '(', '½': ')',
    'Þ': '"', 'ß': '"', '‘': "'", '’': "'", '“': '"', '”': '"',
    # visarga: Kruti Dev types it as ':' glyph; ambiguous with real colon -> keep ':'
})

_KEYS = sorted(MAP, key=len, reverse=True)
_MAXLEN = max(len(k) for k in _KEYS)

_CONS = 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलळवशषसहक्षज्ञ'
_C = '[' + 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलळवशषसह' + 'ऩऱ' + ']'
_NUK = '़?'
_SYL = _C + _NUK
_CLUSTER = '(?:' + _SYL + H + ')*' + _SYL
_MATRA = '[ािीुूृेैोौंँ]'


def protect_latin(s):
    """Shift ASCII text into the private-use block so convert() leaves it alone."""
    return ''.join(chr(PUA_BASE + ord(c)) if ord(c) < 128 else c for c in s)


def _tokenise(s):
    out = []
    i, n = 0, len(s)
    while i < n:
        ch = s[i]
        o = ord(ch)
        if PUA_BASE <= o < PUA_BASE + 128:
            out.append(chr(o - PUA_BASE)); i += 1; continue
        if ch == ':':
            # Kruti Dev ':' glyph is the U-matra 'रू' (verified on rendered pages: ':i;k' prints रूपया) when glued to a following
            # letter glyph (':i;k' = रूपया); a plain colon if followed by space/end/
            # digit or preceded by protected Latin text or a digit.
            prev = s[i - 1] if i else ' '
            nxt = s[i + 1] if i + 1 < n else ' '
            plain = (nxt.isspace() or nxt.isdigit() or ord(nxt) >= PUA_BASE and ord(nxt) < PUA_BASE + 128
                     or ord(prev) >= PUA_BASE and ord(prev) < PUA_BASE + 128 or prev.isdigit())
            out.append(':' if plain else 'रू'); i += 1; continue
        for L in range(min(_MAXLEN, n - i), 0, -1):
            piece = s[i:i + L]
            v = MAP.get(piece)
            if v is not None:
                out.append(v); i += L; break
        else:
            out.append(ch); i += 1
    return ''.join(out)


def convert(s):
    """Convert a Kruti Dev 010 string to Unicode Devanagari."""
    u = _tokenise(s)
    # ensure the conjunct 'त्र' etc. glyph strings count as clusters; reorder i-matra
    u = re.sub('ि(' + _CLUSTER + ')', r'\1ि', u)
    # prefix composite glyphs (reph/i-matra/anusvara belong to the NEXT cluster)
    u = re.sub(PREFIX_RI + '(' + _CLUSTER + ')', 'र्' + r'\g<1>ि', u)
    u = re.sub(PREFIX_IM + '(' + _CLUSTER + ')', r'\g<1>िं', u)
    u = re.sub(PREFIX_RIM + '(' + _CLUSTER + ')', 'र्' + r'\g<1>िं', u)
    # reph: RA+virama goes before the cluster that precedes the reph glyph
    u = re.sub('(' + _CLUSTER + ')(' + _MATRA + '*)' + REPH, 'र्' + r'\g<1>\g<2>', u)
    u = u.replace(REPH, 'र्')  # stray reph (no cluster found): keep as visible reph
    u = u.replace('़+', '़')  # nukta glyph typed twice ('M++') renders as a single nukta
    # nukta typed after the matra ('<k+' = ढ़ा): move it onto the consonant
    u = re.sub('(' + _C + ')(' + _MATRA + '+)' + re.escape('+'), r'\g<1>़\g<2>', u)
    # glyph-order fixes: anusvara before e/ai matra; rakar subscript before matra
    u = re.sub('([ंँ])([ेै])', r'\g<2>\g<1>', u)
    u = re.sub('([ािीुूेैोौ])्र', r'्र\g<1>', u)
    # stray spaces that the PDF's glyph advances introduce inside words
    u = re.sub(' +(?=[ािीुूृेैोौंँ़्ॉ])', '', u)
    u = re.sub(' +(?=र्)', '', u)
    u = u.replace('ोें', 'ों')  # 'ks'+'sa' glyph pile-up; page 58 prints क्षेत्रों
    u = re.sub('ं{2,}', 'ं', u)  # doubled anusvara glyph ('ksaa') renders once
    # tidy: 'ि' + anusvara handled by order above; collapse doubled halant
    u = u.replace(H + H, H)
    return u


_UNMAPPED_RE = re.compile('[^\x00-\x7f\u0900-\u097f\u2000-\u206f\u00a0\u2022\u00d7\u00b0]')


def unmapped(converted):
    """Return list of residual glyphs that are neither ASCII nor Devanagari."""
    return _UNMAPPED_RE.findall(converted)


def convert_chars(chars, legacy_fonts=('CIDFont+F1', 'KrutiDev010', 'Kruti Dev 010')):
    """Helper for pdfplumber char dicts: returns chars with text protected /
    left raw depending on whether the font is a Kruti Dev font."""
    for c in chars:
        fn = re.sub(r'^[A-Z]{6}\+', '', c['fontname'])
        if not any(fn == f or fn.endswith(f) for f in legacy_fonts):
            c = dict(c)
            c['text'] = protect_latin(c['text'])
        yield c
