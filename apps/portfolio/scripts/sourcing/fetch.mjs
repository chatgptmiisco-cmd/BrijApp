// Downloads ORIGINAL files + writes metadata (license, author, url) to cache/meta.json
import fs from 'node:fs'; import { api } from './search.mjs';
const UA = { 'User-Agent': 'BrijPortfolioAssetAudit/1.0 (asset sourcing)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const names = JSON.parse(fs.readFileSync('scripts/sourcing/chosen.json', 'utf8')).map((c) => c.file);
fs.mkdirSync('scripts/sourcing/cache/orig', { recursive: true });
const metaPath = 'scripts/sourcing/cache/meta.json';
const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
const strip = (s) => (s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
for (const name of names) {
  if (meta[name] && fs.existsSync(meta[name].local)) continue;
  const j = await api({ action: 'query', titles: `File:${name}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime|sha1' });
  const p = Object.values(j.query.pages)[0]; const i = p.imageinfo?.[0];
  if (!i) { console.log('NOT FOUND', name); continue; }
  const m = i.extmetadata ?? {};
  const local = `scripts/sourcing/cache/orig/${name.replace(/[^\w.-]/g, '_')}`;
  // Wikimedia asks bulk clients to use thumbnails: request the largest useful size (never above the original).
  const w = Math.min(i.width, 3840);
  const url = w >= i.width ? i.url : `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${w}`;
  let ok = false;
  for (let t = 0; t < 8 && !ok; t++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) { fs.writeFileSync(local, Buffer.from(await r.arrayBuffer())); ok = true; break; }
    const ra = +(r.headers.get('retry-after') ?? 0); console.log('  retry', r.status, ra);
    await sleep(Math.max(ra * 1000, 20000 * (t + 1)));
  }
  if (!ok) { console.log('FAILED', name); continue; }
  meta[name] = { local, width: i.width, height: i.height, fetchedWidth: w, mime: i.mime, url: i.descriptionurl, fileUrl: i.url, license: strip(m.LicenseShortName?.value), licenseUrl: strip(m.LicenseUrl?.value), author: strip(m.Artist?.value), credit: strip(m.Credit?.value), description: strip(m.ImageDescription?.value).slice(0, 220) };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 1));
  console.log('ok', name, i.width + 'x' + i.height, meta[name].license);
  await sleep(7000);
}
