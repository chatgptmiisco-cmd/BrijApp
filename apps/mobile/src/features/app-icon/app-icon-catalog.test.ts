import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  APP_ICONS,
  FESTIVAL_ICON_IDS,
  iconsInCategory,
  isAppIconId,
  normaliseActiveIcon,
  SIGNATURE_ICON_IDS,
} from './app-icon-catalog.ts';
import en from '../../i18n/resources/en.ts';
import hi from '../../i18n/resources/hi.ts';
import gu from '../../i18n/resources/gu.ts';
import hinglish from '../../i18n/resources/hinglish.ts';

const root = new URL('../../../', import.meta.url);
const plugin = new URL('plugins/app-icons/', root);
const native = JSON.parse(readFileSync(new URL('catalog.json', plugin), 'utf8')) as {
  icons: { id: string; category: string }[];
};

test('22 icons: 10 signature and 12 festival, unique ids', () => {
  assert.equal(SIGNATURE_ICON_IDS.length, 10);
  assert.equal(FESTIVAL_ICON_IDS.length, 12);
  assert.equal(APP_ICONS.length, 22);
  assert.equal(new Set(APP_ICONS.map((i) => i.id)).size, 22);
  assert.equal(iconsInCategory('signature').length, 10);
  assert.equal(iconsInCategory('festival').length, 12);
});

test('every id is a safe native name and never collides with the default alias', () => {
  for (const { id } of APP_ICONS) {
    assert.match(id, /^[a-z][a-z0-9_]*$/, id);
    assert.notEqual(id, 'default');
  }
});

test('the app catalog equals what the config plugin bundles (ids and categories)', () => {
  const app = APP_ICONS.map((i) => `${i.category}:${i.id}`).sort();
  const bundled = native.icons.map((i) => `${i.category}:${i.id}`).sort();
  assert.deepEqual(app, bundled);
});

test('every icon has its iOS master, Android resources and gallery thumbnail on disk', () => {
  for (const { id } of APP_ICONS) {
    const files = [
      `plugins/app-icons/source/${id}.png`,
      `plugins/app-icons/android-res/drawable-nodpi/ic_appicon_${id}_fg.webp`,
      `plugins/app-icons/android-res/mipmap-anydpi-v26/ic_appicon_${id}.xml`,
      ...['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].map(
        (d) => `plugins/app-icons/android-res/mipmap-${d}/ic_appicon_${id}.webp`,
      ),
      `assets/app-icons/thumbs/${id}.webp`,
    ];
    for (const f of files) assert.ok(existsSync(new URL(f, root)), `${f} is missing`);
  }
  assert.ok(existsSync(new URL('assets/app-icons/thumbs/default.webp', root)));
  const colors = readFileSync(new URL('android-res/values/ic_appicon_colors.xml', plugin), 'utf8');
  for (const { id } of APP_ICONS) assert.ok(colors.includes(`name="ic_appicon_${id}_bg"`), id);
});

test('iOS masters are 1024x1024 with no alpha channel (App Store rule)', () => {
  for (const { id } of APP_ICONS) {
    const png = readFileSync(new URL(`source/${id}.png`, plugin));
    assert.equal(png.readUInt32BE(16), 1024, `${id} width`);
    assert.equal(png.readUInt32BE(20), 1024, `${id} height`);
    assert.equal(png[24], 8, `${id} bit depth`);
    assert.equal(png[25], 2, `${id} colour type must be 2 (RGB, no alpha)`);
  }
});

test('the gallery thumbnails are all required in app-icon-thumbs.ts', () => {
  const src = readFileSync(new URL('src/features/app-icon/app-icon-thumbs.ts', root), 'utf8');
  for (const { id } of APP_ICONS) assert.ok(src.includes(`${id}: require(`), id);
});

test('normaliseActiveIcon: default stays null and unknown names fall back to default', () => {
  assert.equal(normaliseActiveIcon(null), null);
  assert.equal(normaliseActiveIcon(undefined), null);
  assert.equal(normaliseActiveIcon('holi'), 'holi');
  assert.equal(normaliseActiveIcon('removed_in_a_later_release'), null);
  assert.equal(isAppIconId('default'), false);
});

test('all four languages name every icon and carry the screen strings', () => {
  for (const [name, res] of [
    ['en', en],
    ['hi', hi],
    ['gu', gu],
    ['hinglish', hinglish],
  ] as const) {
    const names = (res as unknown as { appIcon: { names: Record<string, string> } }).appIcon.names;
    for (const { id } of APP_ICONS) assert.ok(names[id]?.trim(), `${name}: no name for ${id}`);
  }
});
