// Combines screenshots into contact sheets. Usage: node scripts/sheet.mjs <prefix> <perSheet> <cols> <thumbWidth>
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const [prefix, per = '6', cols = '2', tw = '720'] = process.argv.slice(2);
const files = readdirSync('shots').filter((f) => f.startsWith(prefix + '-') && f.endsWith('.png')).sort();
const W = Number(tw);
for (let s = 0; s * Number(per) < files.length; s++) {
  const group = files.slice(s * Number(per), (s + 1) * Number(per));
  const thumbs = await Promise.all(group.map(async (f) => sharp('shots/' + f).resize({ width: W }).toBuffer({ resolveWithObject: true })));
  const h = Math.max(...thumbs.map((t) => t.info.height));
  const rows = Math.ceil(thumbs.length / Number(cols));
  await sharp({ create: { width: W * Number(cols), height: h * rows, channels: 3, background: '#888' } })
    .composite(thumbs.map((t, i) => ({ input: t.data, left: (i % Number(cols)) * W, top: Math.floor(i / Number(cols)) * h })))
    .jpeg({ quality: 80 }).toFile(`shots/sheet-${prefix}-${s}.jpg`);
}
console.log('sheets', Math.ceil(files.length / Number(per)));
