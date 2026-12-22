import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARTWORK_KEYS, regionArtworkKey, stampArtworkKey, storyArtworkKey, tileArtworkKey } from './artwork-keys.ts';

const manifest = JSON.parse(readFileSync(new URL('../../../../docs/design/asset-manifest.json', import.meta.url), 'utf8')) as {
  slots: { slot: string; path: string; width: number; height: number; aspectRatio: string; usage: string[]; textSafeArea: string; focalPoint: string }[];
};

test('region, story and tile names map to their artwork slot', () => {
  assert.equal(regionArtworkKey('Vrindavan'), 'region.vrindavan');
  assert.equal(regionArtworkKey(' govardhan '), 'region.govardhan');
  assert.equal(regionArtworkKey('Atlantis'), null);
  assert.equal(storyArtworkKey('sample-giriraj'), 'story.giriraj');
  assert.equal(storyArtworkKey('story-123'), null);
  assert.equal(tileArtworkKey('seva'), 'tile.seva');
  assert.equal(tileArtworkKey('nothing'), null);
  assert.equal(stampArtworkKey('sample-place-banke-bihari'), 'stamp.banke-bihari');
  assert.equal(stampArtworkKey('sample-place-dan-ghati'), 'stamp.daan-ghati');
  assert.equal(stampArtworkKey('sample-place-nidhivan'), null);
});

test('the manifest and the slot list are identical and every slot is fully specified', () => {
  assert.equal(new Set(ARTWORK_KEYS).size, ARTWORK_KEYS.length);
  assert.deepEqual(manifest.slots.map((s) => s.slot).sort(), [...ARTWORK_KEYS].sort());
  for (const s of manifest.slots) {
    assert.ok(s.path.startsWith('apps/mobile/assets/'), s.slot);
    assert.ok(s.width > 0 && s.height > 0 && s.usage.length > 0 && s.focalPoint !== '' && s.textSafeArea !== '', s.slot);
    assert.equal(s.aspectRatio, `${s.width}:${s.height}`);
  }
});
