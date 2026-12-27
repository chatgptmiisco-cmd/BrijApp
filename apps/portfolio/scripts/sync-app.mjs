// Builds the Mera Brij web app (apps/mobile, Expo) for the address /app and puts it in public/app,
// so `next dev` serves it at http://localhost:3000/app and `next build` ships it inside out/app.
//   node scripts/sync-app.mjs               always rebuild
//   node scripts/sync-app.mjs --if-missing  rebuild only when public/app has no build yet
// This is the PRODUCTION web build (EXPO_PUBLIC_APP_ENV=production): preview-only modules such as Mera Bhajan stay hidden.
// The app reads its public Supabase values from apps/mobile/.env (EXPO_PUBLIC_*), as for every other build.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '../../mobile');
const outDir = resolve(here, '../public/app');
if (process.argv.includes('--if-missing') && existsSync(join(outDir, 'index.html'))) {
  console.log('[app] public/app already built (run `npm run app` to rebuild)');
  process.exit(0);
}
if (!existsSync(appDir)) { console.warn('[app] apps/mobile not found: skipping'); process.exit(0); }
if (!existsSync(join(appDir, 'node_modules')) && !existsSync(resolve(appDir, '../../node_modules/expo'))) {
  console.warn('[app] expo is not installed (run npm install at the repo root): skipping the app build');
  process.exit(0);
}
const env = { ...process.env, EXPO_WEB_BASE_URL: '/app', EXPO_PUBLIC_APP_ENV: 'production', CI: '1' };
const run = (label, cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: appDir, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error(`[app] ${label} failed`); process.exit(r.status ?? 1); }
};
console.log('[app] building the Mera Brij web app for /app (production) ... this takes a minute or two');
run('prepare', 'node', ['scripts/prepare-web.mjs']);
rmSync(outDir, { recursive: true, force: true });
run('export', 'npx', ['expo', 'export', '--platform', 'web', '--output-dir', outDir]);
if (!existsSync(join(outDir, 'index.html'))) { console.error('[app] export produced no index.html'); process.exit(1); }

// Clean addresses on a plain static host: every fixed screen address (/app/yatra, /app/settings/theme ...) gets its own copy
// of index.html, so a refresh or a pasted link finds a real file. Addresses with an id in the path (/app/community/<id>) cannot
// be listed in advance: the host rule that sends unknown /app/... addresses to /app/index.html covers them (see README).
const routesRoot = join(appDir, 'src', 'app');
const routes = new Set();
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!/\.tsx$/.test(name) || /^(_|\+)/.test(name)) continue;
    const parts = relative(routesRoot, p).replace(/\\/g, '/').replace(/\.web\.tsx$|\.tsx$/, '').split('/');
    const segs = parts.filter((s) => !/^\(.*\)$/.test(s));
    if (segs.some((s) => s.startsWith('['))) continue;
    if (segs[segs.length - 1] === 'index') segs.pop();
    if (segs.length) routes.add(segs.join('/'));
  }
})(routesRoot);
for (const r of routes) { mkdirSync(join(outDir, r), { recursive: true }); if (!existsSync(join(outDir, r, 'index.html'))) copyFileSync(join(outDir, 'index.html'), join(outDir, r, 'index.html')); }
console.log(`[app] ready at /app (${routes.size} fixed page addresses; other /app/... addresses fall back to /app/index.html)`);
