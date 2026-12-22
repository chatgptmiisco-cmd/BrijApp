// OPTIONAL local reference server (the app itself reads Supabase RPCs; this is only used to compare/debug). Development / staging atlas server. Serves the database-generated atlas bundle one page, one detail record or one map tile at a time,
// so the app never loads the whole dataset. NOT part of any app build. Run: node scripts/atlas-api.mjs   (PORT via ATLAS_API_PORT, default 8787)
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createAtlasService } from '../src/features/atlas/atlas-service.ts';

const file = process.env.ATLAS_BUNDLE ?? fileURLToPath(new URL('../src/features/atlas/atlas-public.generated.json', import.meta.url));
const bundle = JSON.parse(readFileSync(file, 'utf8'));
if (bundle.schema !== 2) throw new Error(`atlas bundle schema ${bundle.schema} is not 2`);
const svc = createAtlasService(bundle);
const port = Number(process.env.ATLAS_API_PORT ?? 8787);

const num = (v) => (v === null || v === '' ? undefined : Number(v));
function send(req, res, status, body) {
  const raw = Buffer.from(JSON.stringify(body));
  const gz = raw.length > 1024 && /gzip/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(gz ? { 'content-encoding': 'gzip' } : {}) });
  res.end(gz ? gzipSync(raw) : raw);
}

createServer((req, res) => {
  try {
    const u = new URL(req.url ?? '/', 'http://x');
    const g = (k) => u.searchParams.get(k) || null;
    if (u.pathname === '/v1/health') return send(req, res, 200, { ok: true, places: bundle.places.length });
    if (u.pathname === '/v1/meta') return send(req, res, 200, svc.meta());
    if (u.pathname === '/v1/routes') return send(req, res, 200, svc.routes());
    if (u.pathname === '/v1/places') {
      const near = g('lat') && g('lon') ? { lat: num(g('lat')), lon: num(g('lon')), radiusM: num(g('radius')) ?? 5000 } : null;
      return send(req, res, 200, svc.list({ q: g('q') ?? '', group: g('group'), state: g('state'), district: g('district'), near, cursor: g('cursor'), limit: num(g('limit')) }));
    }
    const m = /^\/v1\/places\/([^/]+)$/.exec(u.pathname);
    if (m) {
      const d = svc.detail(decodeURIComponent(m[1]));
      return d ? send(req, res, 200, d) : send(req, res, 404, { error: 'not_found' });
    }
    if (u.pathname === '/v1/map') {
      const bbox = (g('bbox') ?? '').split(',').map(Number);
      if (bbox.length !== 4 || bbox.some((x) => !Number.isFinite(x))) return send(req, res, 400, { error: 'bbox=w,s,e,n required' });
      return send(req, res, 200, svc.map({ bbox, zoom: num(g('zoom')) ?? 10, q: g('q') ?? '', group: g('group'), state: g('state'), district: g('district') }));
    }
    return send(req, res, 404, { error: 'not_found' });
  } catch (e) {
    return send(req, res, 500, { error: String(e?.message ?? e) });
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Braj Atlas dev API on port ${port}: ${bundle.places.length} places (schema ${bundle.schema}, generated ${bundle.generated_at})`);
  for (const [name, addrs] of Object.entries(networkInterfaces())) for (const a of addrs ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  phone URL: http://${a.address}:${port}   (${name})`);
});
