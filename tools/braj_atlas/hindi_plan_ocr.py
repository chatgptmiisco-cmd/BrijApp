"""Targeted Hindi OCR (easyocr, hi+en) of selected pages of the Hindi plan PDF.
Output: JSON {page: [{text, conf, bbox}]} -- OCR is NOT trusted without visual check."""
import sys, json
import pdfplumber, easyocr, numpy as np

def main(pdf, pages, out, dpi=150):
    r = easyocr.Reader(['hi', 'en'], gpu=False, verbose=False)
    res = {}
    with pdfplumber.open(pdf) as p:
        for n in pages:
            im = p.pages[n - 1].to_image(resolution=dpi).original.convert('RGB')
            items = r.readtext(np.array(im))
            res[n] = [dict(text=t, conf=round(float(c), 3), bbox=[[int(x), int(y)] for x, y in b]) for b, t, c in items]
            json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
            print('done', n, len(items), flush=True)

if __name__ == '__main__':
    main(sys.argv[1], [int(x) for x in sys.argv[3].split(',')], sys.argv[2])
