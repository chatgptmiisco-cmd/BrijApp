import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

/**
 * Route compatibility guard for the one-codebase web build. Expo Router bundles `*.web.tsx` route files into native bundles too, unless
 * Metro replaces them with empty modules; and the workspace packages must resolve through `extraNodeModules` (intermittent NTFS junction
 * failures). These checks fail if either protection is removed, or if a web route loses its native counterpart (which would leave native
 * without that route).
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const appDir = join(root, 'src', 'app');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test('every .web.tsx route has a native counterpart with the same name', () => {
  const files = walk(appDir).filter((f) => f.endsWith('.web.tsx'));
  assert.ok(files.length > 40, 'web route files were found');
  const missing = files.filter((f) => {
    const native = f.replace(/\.web\.tsx$/, '.tsx');
    try { statSync(native); return false; } catch { return true; }
  });
  assert.deepEqual(missing, []);
});

test('metro keeps web route files out of native bundles', () => {
  const cfg = readFileSync(join(root, 'metro.config.js'), 'utf8');
  assert.match(cfg, /platform !== 'web'/);
  assert.match(cfg, /type: 'empty'/);
  assert.match(cfg, /\\\.web/);
});

test('metro maps the workspace packages explicitly', () => {
  const cfg = readFileSync(join(root, 'metro.config.js'), 'utf8');
  assert.match(cfg, /extraNodeModules/);
  for (const p of ['api-client', 'design-tokens', 'domain', 'i18n', 'tracking-core', 'validation']) assert.ok(cfg.includes(p), p);
});

test('Mera Bhajan stays hidden on production web', () => {
  const layout = readFileSync(join(appDir, 'bhajan', '_layout.web.tsx'), 'utf8');
  assert.match(layout, /previewFeaturesEnabled/);
  assert.match(layout, /Redirect/);
});
