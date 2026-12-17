// node thumbs.mjs group "file1" "file2" ...  -> cache/thumbs + cache/group-sheet.jpg
import fs from 'node:fs'; import sharp from 'sharp';
const [group, ...names] = process.argv.slice(2);
const UA = { 'User-Agent': 'BrijPortfolioAssetAudit/1.0 (asset sourcing)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync('scripts/sourcing/cache/thumbs', { recursive: true });
const tiles = [];
for (const [n, name] of names.entries()) {
  const out = `scripts/sourcing/cache/thumbs/${name.replace(/[^\w.-]/g, '_')}.jpg`;
  if (!fs.existsSync(out)) {
    for (let t = 0; t < 5; t++) {
      const r = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=640`, { headers: UA });
      if (r.ok) { fs.writeFileSync(out, Buffer.from(await r.arrayBuffer())); break; }
      await sleep(6000 * (t + 1));
    }
    await sleep(1500);
  }
  if (!fs.existsSync(out)) { console.log('FAILED', name); continue; }
  const img = await sharp(out).resize(480, 360, { fit: 'contain', background: '#222' }).jpeg().toBuffer();
  const label = Buffer.from(`<svg width="480" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="480" height="40" fill="#000"/><text x="6" y="26" font-size="17" fill="#fff" font-family="Arial">${n}: ${name.slice(0, 48).replace(/&/g, '&amp;')}</text></svg>`);
  tiles.push(await sharp({ create: { width: 480, height: 400, channels: 3, background: '#000' } }).composite([{ input: img, top: 0, left: 0 }, { input: label, top: 360, left: 0 }]).jpeg().toBuffer());
}
const cols = 4, rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: cols * 480, height: rows * 400, channels: 3, background: '#000' } })
  .composite(tiles.map((b, i) => ({ input: b, left: (i % cols) * 480, top: Math.floor(i / cols) * 400 }))).jpeg({ quality: 80 }).toFile(`scripts/sourcing/cache/${group}-sheet.jpg`);
console.log('sheet', group, tiles.length);
