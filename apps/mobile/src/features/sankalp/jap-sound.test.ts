import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JAP_NAMES } from './jap-names.ts';
import { DEFAULT_JAP_SOUND, readJapSound, resolveSource, speechFor, writeJapSoundEnabled, writeJapSoundSource } from './jap-sound.ts';

/** A tiny in-memory stand-in for the local_preferences table. */
function fakeDb() {
  const rows = new Map<string, { key: string; value: string }>();
  return {
    async execAsync() {},
    async runAsync(_sql: string, ...p: (string | number | null)[]) {
      rows.set(`${p[0]}|${p[1]}`, { key: String(p[1]), value: String(p[2]) });
    },
    async getAllAsync<T>(_sql: string, ...p: (string | number | null)[]) {
      return [...rows.entries()].filter(([k]) => k.startsWith(`${p[0]}|jap.sound.`)).map(([, v]) => v) as T[];
    },
  };
}

test('sound is on by default and no name has a chosen source', async () => {
  assert.deepEqual(await readJapSound(fakeDb(), 'o1'), DEFAULT_JAP_SOUND);
});

test('own recording is used only when asked for and present', () => {
  assert.equal(resolveSource('voice', true), 'voice');
  assert.equal(resolveSource('voice', false), 'phone');
  assert.equal(resolveSource('phone', true), 'phone');
  assert.equal(resolveSource(undefined, true), 'phone');
});

test('every name has something to say, in Devanagari with a Hindi voice', () => {
  for (const n of JAP_NAMES) {
    const s = speechFor(n.key);
    assert.equal(s.text, n.dev);
    assert.equal(s.language, 'hi-IN');
  }
  assert.equal(speechFor('ram').text, 'राम');
});

test('settings round-trip per account and ignore junk', async () => {
  const db = fakeDb();
  await writeJapSoundEnabled(db, 'o1', false, 'now');
  await writeJapSoundSource(db, 'o1', 'ram', 'voice', 'now');
  await writeJapSoundSource(db, 'o1', 'shiv', 'phone', 'now');
  await db.runAsync('', 'o1', 'jap.sound.source.nobody', 'voice');
  await db.runAsync('', 'o1', 'jap.sound.source.radha', 'loud');
  const got = await readJapSound(db, 'o1');
  assert.equal(got.enabled, false);
  assert.deepEqual(got.source, { ram: 'voice', shiv: 'phone' });
  assert.deepEqual(await readJapSound(db, 'o2'), DEFAULT_JAP_SOUND);
});
