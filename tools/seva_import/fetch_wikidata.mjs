// Downloads Indian non-profit organisations from Wikidata (CC0) and writes data/seva-ngo/raw/wikidata.json (raw bindings) -
// build_dataset.mjs converts them with wikidata.mjs. Pages of 1000, one request at a time.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo/raw');
await mkdir(OUT, { recursive: true });
const q = (off) => `SELECT ?o ?oLabel ?web ?coord ?phone ?email ?inc ?hqLabel ?locLabel ?orgTypeLabel WHERE {
  VALUES ?cls { wd:Q163740 wd:Q79913 wd:Q708676 wd:Q157031 }
  ?o wdt:P31 ?cls ; wdt:P17 wd:Q668 .
  OPTIONAL { ?o wdt:P856 ?web } OPTIONAL { ?o wdt:P625 ?coord } OPTIONAL { ?o wdt:P1329 ?phone } OPTIONAL { ?o wdt:P968 ?email }
  OPTIONAL { ?o wdt:P571 ?inc } OPTIONAL { ?o wdt:P159 ?hq } OPTIONAL { ?o wdt:P131 ?loc } OPTIONAL { ?o wdt:P31 ?orgType }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,hi" . }
} ORDER BY ?o LIMIT 2000 OFFSET ${off}`;
const rows = [];
for (let off = 0; ; off += 2000) {
  let res;
  for (let a = 0; a < 4; a++) {
  res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q(off)), { headers: { accept: 'application/sparql-results+json', 'user-agent': 'seva-directory-importer/1.0' }, signal: AbortSignal.timeout(120000) });
    if (res.ok) break;
    console.log('retry', off, res.status);
    await new Promise((r) => setTimeout(r, 10000 * (a + 1)));
  }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  rows.push(...j.results.bindings);
  console.log('offset', off, j.results.bindings.length);
  if (j.results.bindings.length < 2000) break;
  await new Promise((r) => setTimeout(r, 3000));
}
await writeFile(path.join(OUT, 'wikidata.json'), JSON.stringify({ __fetched_at: new Date().toISOString(), bindings: rows }));
console.log('saved', rows.length, 'bindings');
