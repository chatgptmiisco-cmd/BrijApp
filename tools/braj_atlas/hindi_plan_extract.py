"""Convert a Kruti Dev legacy-font PDF to page-delimited Unicode text.
Only characters in Kruti Dev fonts are converted; Latin/Unicode fonts pass through.
Usage (from tools/): python -P braj_atlas/hindi_plan_extract.py in.pdf out.txt
"""
import re, sys, collections
import pdfplumber
from braj_atlas.krutidev import convert, protect_latin, unmapped, PUA_BASE

LEGACY = ('CIDFont+F1', 'KrutiDev010', 'Kruti Dev 010')


def pagetext(pg, legacy=LEGACY):
    for c in pg.chars:
        fn = re.sub(r'^[A-Z]{6}\+', '', c['fontname'])
        if fn not in legacy and not (PUA_BASE <= ord(c['text'][:1] or ' ') < PUA_BASE + 128):
            c['text'] = protect_latin(c['text'])
    return pg.extract_text(use_text_flow=True) or ''


def main(pdf, outp):
    left = collections.Counter()
    with pdfplumber.open(pdf) as p, open(outp, 'w', encoding='utf-8') as o:
        for i, pg in enumerate(p.pages, 1):
            t = convert(pagetext(pg))
            left.update(unmapped(t))
            o.write(f'=====PAGE {i}\n{t}\n')
    print(left.most_common(40))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
