// Website enrichment crawler. For every organisation with an official website it reads the home page plus a few relevant pages
// (about / contact / volunteer / programmes / registration) and extracts only what the pages state. It writes one raw-extraction
// JSON per organisation to data/seva-ngo/enrich/web/ ; apply_enrichment.mjs turns those into profile fields.
//
// Compliance: obeys robots.txt (User-agent * and our own token), >= 1.5 s between requests to one host, one organisation per host at a time,
// 15 s timeout, max ~400 KB per page, same-host links only, and STOPS for a host on 401/403/429 (no CAPTCHA / ban bypass, no retries).
// Resumable: finished organisations are skipped. Usage: node enrich_sites.mjs [--limit N] [--brij] [--concurrency 8]
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { extractPage, discoverLinks, mergeFindings } from './extract.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/seva-ngo');
const OUT = path.join(ROOT, 'enrich', 'web');
const UA = 'BrijSevaDirectoryBot/1.0 (+charity directory enrichment; obeys robots.txt)';
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const LIMIT = Number(argv('--limit', 1e9));
const CONC = Number(argv('--concurrency', 8));
const BRIJ_ONLY = args.includes('--brij');
const MAX_PAGES = 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hostNext = new Map(); // host -> earliest next request time
const blocked = new Set();
const robotsCache = new Map();

async function politeFetch(url, host) {
  const wait = Math.max(0, (hostNext.get(host) ?? 0) - Date.now());
  hostNext.set(host, Math.max(Date.now(), hostNext.get(host) ?? 0) + 1500);
  if (wait) await sleep(wait);
  return fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,text/plain' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
}

async function robots(origin) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  let rules = [];
  try {
    const res = await politeFetch(origin + '/robots.txt', new URL(origin).host);
    if (res.ok && /text|plain/.test(res.headers.get('content-type') ?? 'text/plain')) {
      const lines = (await res.text()).split(/\r?\n/);
      let applies = false, any = false;
      for (const raw of lines) {
        const l = raw.replace(/#.*/, '').trim();
        const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l);
        if (!m) { if (l === '') any = false; continue; }
        const k = m[1].toLowerCase(), v = m[2].trim();
        if (k === 'user-agent') { if (!any) applies = false; any = true; if (v === '*' || /brijseva/i.test(v)) applies = true; }
        else { any = false; if (applies && k === 'disallow' && v) rules.push(v); if (applies && k === 'allow' && v) rules.push('!' + v); }
      }
    }
  } catch { /* no robots.txt reachable: treated as no restrictions */ }
  const f = (p) => {
    let allowed = true, best = -1;
    for (const r of rules) {
      const allow = r.startsWith('!'); const rule = allow ? r.slice(1) : r;
      const rx = new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
      if (rx.test(p) && rule.length > best) { best = rule.length; allowed = allow; }
    }
    return allowed;
  };
  robotsCache.set(origin, f);
  return f;
}

async function getPage(url, host, allowed) {
  const u = new URL(url);
  if (!allowed(u.pathname + u.search)) return { skipped: 'robots' };
  const res = await politeFetch(url, host);
  if ([401, 403, 429].includes(res.status)) { blocked.add(host); return { skipped: 'blocked-' + res.status }; }
  if (!res.ok) return { skipped: 'http-' + res.status };
  if (!/html|xml/.test(res.headers.get('content-type') ?? 'text/html')) return { skipped: 'not-html' };
  const text = (await res.text()).slice(0, 400000);
  return { html: text, finalUrl: res.url };
}

async function crawl(org) {
  const home = new URL(org.website);
  const host = home.host;
  const out = { source_key: org.source_key, name: org.name, website: org.website, retrieved: new Date().toISOString().slice(0, 10), pages: [], skipped: [] };
  const allowed = await robots(home.origin);
  const queue = [org.website];
  const seen = new Set();
  while (queue.length && out.pages.length < MAX_PAGES) {
    const url = queue.shift();
    const key = url.replace(/#.*/, '').replace(/\/$/, '');
    if (seen.has(key) || blocked.has(host)) continue;
    seen.add(key);
    try {
      const r = await getPage(url, host, allowed);
      if (r.skipped) { out.skipped.push({ url, why: r.skipped }); if (out.pages.length === 0 && r.skipped.startsWith('blocked')) break; continue; }
      const finalHost = new URL(r.finalUrl).host.replace(/^www\./, '');
      if (finalHost !== host.replace(/^www\./, '')) { out.skipped.push({ url, why: 'redirected-offsite' }); continue; }
      const page = extractPage(r.html, r.finalUrl);
      out.pages.push(page);
      if (out.pages.length === 1) for (const l of discoverLinks(r.html, r.finalUrl)) queue.push(l);
    } catch (e) { out.skipped.push({ url, why: 'error:' + String(e.name || e.message).slice(0, 40) }); if (out.pages.length === 0) break; }
  }
  out.findings = mergeFindings(out.pages);
  return out;
}

await mkdir(OUT, { recursive: true });
const base = (await readFile(path.join(ROOT, 'out', 'seva_orgs.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
const brijish = (r) => r.lat != null && Math.hypot((r.lat - 27.4924) * 111, (r.lng - 77.6737) * 98) <= 90 || /mathura|vrindavan|vrndavan|braj|brij|barsana|govardhan|gokul/i.test(r.name + ' ' + (r.city ?? '') + ' ' + (r.district ?? ''));
let todo = base.filter((r) => r.website && /^https?:/i.test(r.website));
if (BRIJ_ONLY) todo = todo.filter(brijish);
todo.sort((a, b) => Number(brijish(b)) - Number(brijish(a)));
const fileFor = (k) => path.join(OUT, createHash('sha1').update(k).digest('hex').slice(0, 16) + '.json');
const pending = [];
for (const r of todo) { try { await access(fileFor(r.source_key)); } catch { pending.push(r); } }
console.log('organisations with website:', todo.length, ' to crawl:', Math.min(pending.length, LIMIT));
let done = 0, idx = 0;
const hostBusy = new Set();
async function worker() {
  while (idx < Math.min(pending.length, LIMIT)) {
    const org = pending[idx++];
    let host; try { host = new URL(org.website).host; } catch { continue; }
    while (hostBusy.has(host)) await sleep(500);
    hostBusy.add(host);
    try {
      const res = await crawl(org);
      await writeFile(fileFor(org.source_key), JSON.stringify(res));
      done++;
      if (done % 25 === 0) console.log('crawled', done, '/', Math.min(pending.length, LIMIT), 'blocked hosts:', blocked.size);
    } catch (e) { console.log('failed', org.name, String(e.message).slice(0, 60)); }
    finally { hostBusy.delete(host); }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log('DONE. crawled', done, 'blocked hosts', blocked.size);
