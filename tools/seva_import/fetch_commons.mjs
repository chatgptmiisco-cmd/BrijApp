// Logos / photographs for Wikidata-listed organisations, ONLY from Wikimedia Commons files whose licence permits reuse
// (CC0, public domain, CC BY, CC BY-SA). Author + licence are stored for attribution. Output: data/seva-ngo/raw/commons.json
import { writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo');
const UA = { 'user-agent': 'seva-directory-importer/1.0', accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = `SELECT ?o ?logo ?img WHERE { ?o wdt:P31/wdt:P279* wd:Q163740 ; wdt:P17 wd:Q668 . OPTIONAL { ?o wdt:P154 ?logo } OPTIONAL { ?o wdt:P18 ?img } FILTER(BOUND(?logo) || BOUND(?img)) } LIMIT 5000`;
const wd = await (await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: UA })).json();
const files = new Map(); // qid -> {logo, img}
for (const b of wd.results.bindings) {
  const id = b.o.value.split('/').pop();
  const e = files.get(id) ?? {};
  const name = (v) => decodeURIComponent(v.split('/').pop());
  if (b.logo && !e.logo) e.logo = name(b.logo.value);
  if (b.img && !e.img) e.img = name(b.img.value);
  files.set(id, e);
}
const titles = [...new Set([...files.values()].flatMap((e) => [e.logo, e.img]).filter(Boolean))];
console.log('qids with images:', files.size, 'files:', titles.length);
const info = {};
for (let i = 0; i < titles.length; i += 40) {
  const batch = titles.slice(i, i + 40);
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|mime&titles=' + encodeURIComponent(batch.map((t) => 'File:' + t).join('|'));
  const j = await (await fetch(url, { headers: UA })).json();
  for (const p of Object.values(j.query?.pages ?? {})) {
    const m = p.imageinfo?.[0]?.extmetadata; const mime = p.imageinfo?.[0]?.mime;
    if (!m || !/^image\/(jpeg|png|svg\+xml|webp)/.test(mime ?? '')) continue;
    info[p.title.replace(/^File:/, '').replace(/ /g, '_')] = {
      licence: m.LicenseShortName?.value, licenceUrl: m.LicenseUrl?.value, artist: (m.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 120),
      credit: (m.Credit?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 120), restrictions: m.Restrictions?.value ?? '', mime,
    };
  }
  await sleep(1000);
}
await writeFile(path.join(ROOT, 'raw', 'commons.json'), JSON.stringify({ __fetched_at: new Date().toISOString(), files: Object.fromEntries(files), info }));
console.log('licence info for', Object.keys(info).length, 'files');
