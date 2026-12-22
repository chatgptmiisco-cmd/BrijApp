// Builds the admin console (apps/admin) for the address /admin and puts it in public/admin,
// so `next dev` serves it at http://localhost:3000/admin and `next build` ships it inside out/admin.
//   node scripts/sync-admin.mjs               always rebuild
//   node scripts/sync-admin.mjs --if-missing  rebuild only when public/admin has no build yet
// The admin reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (public values) from apps/admin/.env.local.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const adminDir = resolve(here, '../../admin');
const outDir = resolve(here, '../public/admin');
if (process.argv.includes('--if-missing') && existsSync(join(outDir, 'index.html'))) {
  console.log('[admin] public/admin already built (run `npm run admin` to rebuild)');
  process.exit(0);
}
if (!existsSync(adminDir)) { console.warn('[admin] apps/admin not found: skipping'); process.exit(0); }
let vite;
try { vite = join(dirname(createRequire(join(adminDir, 'package.json')).resolve('vite/package.json')), 'bin', 'vite.js'); if (!existsSync(vite)) throw new Error('no bin'); }
catch { console.warn('[admin] vite is not installed (run npm install at the repo root): skipping the admin build'); process.exit(0); }
console.log('[admin] building the admin console for /admin ...');
const r = spawnSync(process.execPath, [vite, 'build', '--base', '/admin/', '--outDir', outDir, '--emptyOutDir'], { cwd: adminDir, stdio: 'inherit' });
if (r.status !== 0) { console.error('[admin] build failed'); process.exit(r.status ?? 1); }
// Clean addresses (/admin/users, not /admin/#/users) on a plain static host: every route gets its own copy of index.html,
// so a refresh or a pasted link finds a real file and the admin then shows that page.
const routes = [...readFileSync(join(adminDir, 'src/App.tsx'), 'utf8').matchAll(/<Route path="([a-z0-9/-]+)"/g)].map((m) => m[1]);
for (const r of routes) { mkdirSync(join(outDir, r), { recursive: true }); copyFileSync(join(outDir, 'index.html'), join(outDir, r, 'index.html')); }
console.log(`[admin] ready at /admin (${routes.length} page addresses)`);
