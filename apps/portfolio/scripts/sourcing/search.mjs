// Usage: node search.mjs "query" [minWidth] ; polite: retries on rate limit
const UA = { 'User-Agent': 'BrijPortfolioAssetAudit/1.0 (asset sourcing)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function api(params) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ format: 'json', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  for (let t = 0; t < 6; t++) {
    const r = await fetch(u, { headers: UA }); const s = await r.text();
    try { return JSON.parse(s); } catch { await sleep(8000 * (t + 1)); }
  }
  throw new Error('rate limited');
}
const line = (p, minW) => {
  const i = p.imageinfo?.[0]; if (!i || i.width < minW) return null; const m = i.extmetadata ?? {};
  return `${p.title.replace('File:', '')} | ${i.width}x${i.height} | ${m.LicenseShortName?.value} | ${(m.ImageDescription?.value ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, 100)}`;
};
if (process.argv[1].endsWith('search.mjs')) {
  const [q, mw = '1900', mode = 'search'] = process.argv.slice(2);
  const base = { action: 'query', prop: 'imageinfo', iiprop: 'url|size|extmetadata', };
  const j = mode === 'cat'
    ? await api({ ...base, generator: 'categorymembers', gcmtitle: `Category:${q}`, gcmtype: 'file', gcmlimit: 60 })
    : await api({ ...base, generator: 'search', gsrsearch: q, gsrnamespace: 6, gsrlimit: 40 });
  const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const p of pages) { const l = line(p, +mw); if (l) console.log(l); }
}
