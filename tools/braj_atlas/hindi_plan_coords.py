"""Extract (record id, raw DMS lat/lon) rows from the English inventory appendix
(pp. 226-265) of the Hindi plan PDF, by row position. Report only - applies no fixes."""
import re, json, csv, sys
import pdfplumber

LAT = re.compile(r"""^\d{1,3}°\d{1,3}'[\d.]*"?[NS]$""")
LON = re.compile(r"""^\d{1,3}°\d{1,3}'[\d.]*"?[EW]$""")
ID = re.compile(r'^BDP_[A-Za-z]+_\d+[a-z]?$')


def extract(pdf_path, first=226, last=265):
    res = {}
    with pdfplumber.open(pdf_path) as p:
        for n in range(first, last + 1):
            ws = p.pages[n - 1].extract_words(use_text_flow=False, keep_blank_chars=False)
            ids = [w for w in ws if ID.match(w['text'])]
            # coordinates may be split into tokens; rebuild per word text
            lats = [w for w in ws if LAT.match(w['text'])]
            lons = [w for w in ws if LAT.match(w['text']) is None and LON.match(w['text'])]
            # garbled ones (e.g. 'k'): cannot be recognised -> flagged by absence
            ids.sort(key=lambda w: (w['top'], w['x0']))
            lats.sort(key=lambda w: (w['top'], w['x0']))
            lons.sort(key=lambda w: (w['top'], w['x0']))
            ok = len(ids) == len(lats) == len(lons)
            if ok:
                la = {w['text'] if False else i: lats[i]['text'] for i in range(len(ids))}
                lo = {i: lons[i]['text'] for i in range(len(ids))}
            else:
                # fallback: each coordinate token goes to the nearest id (by row centre y);
                # an id that loses to a closer id gets None (never borrow a neighbour's value)
                def assign(toks):
                    best = {}
                    for t in toks:
                        cy = (t['top'] + t['bottom']) / 2
                        j = min(range(len(ids)), key=lambda k: abs((ids[k]['top'] + ids[k]['bottom']) / 2 - cy))
                        d = abs((ids[j]['top'] + ids[j]['bottom']) / 2 - cy)
                        if j not in best or d < best[j][0]:
                            best[j] = (d, t['text'])
                    return {j: v[1] for j, v in best.items()}
                la, lo = assign(lats), assign(lons)
            for i, w in enumerate(ids):
                res[w['text']] = dict(page=n, lat=la.get(i), lon=lo.get(i), page_aligned=ok,
                                      n_ids=len(ids), n_lat=len(lats), n_lon=len(lons))
    return res


if __name__ == '__main__':
    r = extract(sys.argv[1])
    json.dump(r, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(len(r), sum(1 for v in r.values() if v['page_aligned']))
