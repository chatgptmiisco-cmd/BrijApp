import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultJapName, JAP_NAMES, japNameByKey, japNameLatin, japNameScript } from './jap-names.ts';

test('the five names have scripts, colours and a motif', () => {
  assert.equal(JAP_NAMES.length, 5);
  for (const n of JAP_NAMES) {
    assert.ok(n.dev && n.gu && n.lat && n.motif);
    assert.match(n.d1, /^#[0-9A-F]{6}$/);
  }
  assert.equal(japNameByKey('ram')?.dev, 'राम');
  assert.equal(japNameByKey('nobody'), undefined);
});

test('a goal title picks its name; unknown titles fall back to Radha', () => {
  assert.equal(defaultJapName('Daily naam jap (108)').key, 'radha');
  assert.equal(defaultJapName('Ram naam jap').key, 'ram');
  assert.equal(defaultJapName('program').key, 'radha');
  assert.equal(defaultJapName('हनुमान जप').key, 'hanuman');
  assert.equal(defaultJapName('Krishna 108').key, 'krishna');
});

test('script and spelling follow the interface language', () => {
  const radha = japNameByKey('radha');
  assert.ok(radha);
  assert.equal(japNameScript(radha, 'gu'), 'રાધા');
  assert.equal(japNameScript(radha, 'hi'), 'राधा');
  assert.equal(japNameLatin(radha, 'en'), 'Radha');
  assert.equal(japNameLatin(radha, 'hi'), null);
  assert.equal(japNameLatin(radha, 'gu'), null);
});
