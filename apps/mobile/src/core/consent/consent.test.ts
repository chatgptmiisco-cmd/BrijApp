import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONSENT_PURPOSES,
  foldConsent,
  isConsentPurpose,
  isGranted,
  NO_CONSENT,
  type ConsentEvent,
} from './consent.ts';

const ev = (
  id: string,
  purpose: ConsentEvent['purpose'],
  action: ConsentEvent['action'],
  at: string,
): ConsentEvent => ({
  id,
  purpose,
  action,
  noticeVersion: '1',
  source: 'settings',
  occurredAt: at,
});

test('nothing is granted without an explicit event', () => {
  const state = foldConsent([]);
  for (const p of CONSENT_PURPOSES) assert.equal(isGranted(state, p), false, p);
  assert.deepEqual(state, NO_CONSENT);
});

test('latest event wins; withdrawal is as effective as grant', () => {
  const events = [
    ev('a', 'analytics', 'grant', '2026-11-26T10:00:00Z'),
    ev('b', 'analytics', 'withdraw', '2026-11-26T11:00:00Z'),
    ev('c', 'marketing', 'grant', '2026-11-26T10:30:00Z'),
  ];
  const state = foldConsent(events);
  assert.equal(isGranted(state, 'analytics'), false);
  assert.equal(isGranted(state, 'marketing'), true);
});

test('purposes are independent (no bundling)', () => {
  const state = foldConsent([ev('a', 'marketing', 'grant', '2026-11-26T10:00:00Z')]);
  assert.equal(isGranted(state, 'analytics'), false);
  assert.equal(isGranted(state, 'cloud_backup'), false);
  assert.equal(isGranted(state, 'hometown_sharing'), false);
});

test('result does not depend on input order and tolerates duplicate delivery', () => {
  const a = ev('a', 'analytics', 'grant', '2026-11-26T10:00:00Z');
  const b = ev('b', 'analytics', 'withdraw', '2026-11-26T11:00:00Z');
  const forward = foldConsent([a, b]);
  assert.deepEqual(foldConsent([b, a]), forward);
  assert.deepEqual(foldConsent([a, b, a, b, b]), forward);
});

test('events at the same instant resolve deterministically by id', () => {
  const t = '2026-11-26T10:00:00Z';
  const x = foldConsent([ev('1', 'analytics', 'grant', t), ev('2', 'analytics', 'withdraw', t)]);
  const y = foldConsent([ev('2', 'analytics', 'withdraw', t), ev('1', 'analytics', 'grant', t)]);
  assert.deepEqual(x, y);
  assert.equal(isGranted(x, 'analytics'), false);
});

test('purpose guard rejects unknown values', () => {
  assert.equal(isConsentPurpose('analytics'), true);
  assert.equal(isConsentPurpose('ad_targeting'), false);
  assert.equal(isConsentPurpose(undefined), false);
});
