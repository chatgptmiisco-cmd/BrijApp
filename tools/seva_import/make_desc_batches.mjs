// Builds enrich/desc_input/batch_NN.json for description writers: per organisation, a trimmed excerpt of its own pages.
// Order: Brij region, Uttar Pradesh, then the rest. Only organisations that are in out/seva_orgs.jsonl and have usable page text.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo');
const rows = (await readFile(path.join(ROOT, 'out/seva_orgs.jsonl'), 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
const have = new Map(rows.map((r) => [r.source_key, r]));
const BRIJ = /mathura|vrindavan|govardhan|goverdhan|barsana|nandgaon|gokul|mahavan|baldeo|radha ?kund|chhata|kosi|farah|bharatpur|deeg|kaman|agra|palwal|hodal/i;
const done = new Set();
try { for (const f of await readdir(path.join(ROOT, 'enrich/descriptions'))) for (const l of (await readFile(path.join(ROOT, 'enrich/descriptions', f), 'utf8')).split('\n').filter(Boolean)) done.add(JSON.parse(l).source_key); } catch {}
const items = [];
for (const f of await readdir(path.join(ROOT, 'enrich/web'))) {
  const j = JSON.parse(await readFile(path.join(ROOT, 'enrich/web', f), 'utf8'));
  const r = have.get(j.source_key);
  const inputs = j.findings?.description_inputs ?? [];
  if (!r || r.description || done.has(j.source_key) || !inputs.length) continue;
  const text = inputs.map((p) => `[${p.kind}] ${p.title ?? ''} | ${p.meta ?? ''} | ${(p.text ?? '').slice(0, 900)}`).join('\n').slice(0, 2400);
  if (text.length < 250) continue;
  const rank = BRIJ.test([r.city, r.district, r.address, r.name].join(' ')) ? 0 : r.state === 'Uttar Pradesh' ? 1 : 2;
  items.push({ rank, source_key: j.source_key, name: r.name, city: r.city, district: r.district, state: r.state, text });
}
items.sort((a, b) => a.rank - b.rank);
await mkdir(path.join(ROOT, 'enrich/desc_input'), { recursive: true });
const SIZE = 40;
for (let i = 0; i * SIZE < items.length; i++) {
  await writeFile(path.join(ROOT, 'enrich/desc_input', `batch_${String(i).padStart(2, '0')}.json`), JSON.stringify(items.slice(i * SIZE, (i + 1) * SIZE).map(({ rank, ...x }) => x), null, 1));
}
console.log('orgs with usable text:', items.length, 'batches:', Math.ceil(items.length / SIZE), 'brij/up/other:', [0, 1, 2].map((k) => items.filter((x) => x.rank === k).length).join('/'));
