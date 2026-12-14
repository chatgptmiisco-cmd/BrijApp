// Fetches publicly mapped social-service organisations from OpenStreetMap (ODbL) via Overpass.
// India is cut into 2x2 degree tiles (nearest to Mathura first), one light bbox query per tile; every finished tile is saved, so reruns resume.
// State and district are assigned later, offline, by build_dataset.mjs (geoBoundaries). Nothing is invented; this only downloads.
// Etiquette: one request at a time, pauses between requests, and the instance that banned this client (overpass-api.de) is not used.
// Usage: node fetch_osm.mjs
import { writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo/raw');
const ENDPOINT = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter';
const MATHURA = [27.49, 77.67];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 2;
// Name-regex clauses (ashram / gaushala community centres and places of worship) are too heavy for the public server at tile scale; see README for the optional Brij-only pass.

const tiles = [];
for (let la = 6; la < 37; la += STEP) for (let lo = 68; lo < 98; lo += STEP) tiles.push([la, lo, la + STEP, lo + STEP]);
const dist = (t) => Math.hypot((t[0] + t[2]) / 2 - MATHURA[0], (t[1] + t[3]) / 2 - MATHURA[1]);
tiles.sort((a, b) => dist(a) - dist(b));

const query = ([s, w, n, e]) => {
  const bb = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:90];
(
  nwr["office"~"^(ngo|charity|foundation)$"]${bb};
  nwr["amenity"="animal_shelter"]${bb};
  nwr["amenity"="social_facility"]["name"]${bb};
  nwr["amenity"="food_bank"]["name"]${bb};
);
out center tags;`;
};

await mkdir(OUT, { recursive: true });
let failedTiles = 0;
for (let k = 0; k < tiles.length; k++) {
  const [s, w] = tiles[k];
  const file = path.join(OUT, `osm_${s}_${w}.json`);
  try { await access(file); continue; } catch { /* not fetched yet */ }
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', body: 'data=' + encodeURIComponent(query(tiles[k])), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'seva-directory-importer/1.0' }, signal: AbortSignal.timeout(150000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (json.remark && /runtime error|timed out/i.test(json.remark)) throw new Error('remark: ' + json.remark.slice(0, 60));
      json.__fetched_at = new Date().toISOString(); json.__endpoint = ENDPOINT; json.__tile = tiles[k];
      await writeFile(file, JSON.stringify(json));
      console.log('tile', k + 1 + '/' + tiles.length, tiles[k].join(','), json.elements.length);
      done = true;
    } catch (e) { console.log('tile', tiles[k].join(','), 'attempt', attempt + 1, 'failed:', String(e.message)); await sleep(10000 * (attempt + 1)); }
  }
  if (!done) failedTiles++;
  await sleep(2000);
}
console.log(`DONE. ${failedTiles} tile(s) failed; rerun the script to retry them.`);
