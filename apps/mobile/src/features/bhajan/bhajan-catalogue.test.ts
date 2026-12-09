import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultSettings, effectiveInstruments, INSTRUMENT_IDS, parseSettings, STYLES,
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
