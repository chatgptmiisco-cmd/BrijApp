import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  defaultSettings, effectiveInstruments, INSTRUMENT_IDS, parseSettings, RENDERED_INSTRUMENTS, STYLES,
} from './bhajan-catalogue.ts';

test('there are 16 styles with unique ids and valid instruments', () => {
  assert.equal(STYLES.length, 16);
  assert.equal(new Set(STYLES.map((x) => x.id)).size, 16);
  for (const st of STYLES) {
    assert.ok(st.tempo[0] < st.tempo[1]);
    for (const i of st.instruments) assert.ok(INSTRUMENT_IDS.includes(i));
  }
});

test('automatic instruments follow the style; manual ones win', () => {
  const a = { ...defaultSettings('meditative') };
  assert.deepEqual(effectiveInstruments(a), ['tanpura', 'bells', 'bansuri']);
  assert.deepEqual(effectiveInstruments({ ...a, autoInstruments: false, instruments: ['tabla'] }), ['tabla']);
});

test('saved settings are read defensively', () => {
  assert.deepEqual(parseSettings(null), defaultSettings());
  assert.deepEqual(parseSettings('{bad'), defaultSettings());
  const p = parseSettings(JSON.stringify({ styleId: 'nope', enhancement: 'x', modes: ['ai', 'zzz'], instruments: ['tabla', 'kazoo'] }));
  assert.equal(p.styleId, 'braj');
  assert.equal(p.enhancement, 'balanced');
  assert.deepEqual(p.modes, ['ai']);
  assert.deepEqual(p.instruments, ['tabla']);
});

test('the app offers exactly the instruments the native engine renders (no drift between app and engine)', () => {
  const root = new URL('../../../modules/expo-bhajan-engine/', import.meta.url);
  const kotlin = readFileSync(new URL('android/src/main/java/expo/modules/bhajanengine/ExpoBhajanEngineModule.kt', root), 'utf8');
  const listed = /val RENDERED = listOf\(([^)]*)\)/.exec(kotlin)?.[1]?.match(/"([a-z]+)"/g)?.map((x) => x.replaceAll('"', '')) ?? [];
  assert.deepEqual([...listed].sort(), [...RENDERED_INSTRUMENTS].sort());
  const cpp = readFileSync(new URL('cpp/engine.cpp', root), 'utf8');
  const rendered = /const std::set<std::string> rendered = \{([^}]*)\}/.exec(cpp)?.[1]?.match(/"([a-z]+)"/g)?.map((x) => x.replaceAll('"', '')) ?? [];
  // the C++ list also names 'pakhawaj' as a percussion voice and 'bells'; every app instrument must be in it
  for (const i of RENDERED_INSTRUMENTS) assert.ok(rendered.includes(i), `${i} is offered by the app but not rendered by the engine`);
  for (const i of RENDERED_INSTRUMENTS) assert.ok(INSTRUMENT_IDS.includes(i));
});

test('every style keeps at least one rendered instrument, so a style always changes the sound', () => {
  for (const st of STYLES) assert.ok(st.instruments.some((i) => RENDERED_INSTRUMENTS.includes(i)), st.id);
});
