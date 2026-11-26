import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideNextStep, type PermissionSnapshot } from './permission-flow.ts';

const base: PermissionSnapshot = {
  servicesEnabled: true,
  foreground: 'undetermined',
  foregroundCanAskAgain: true,
  background: 'undetermined',
  approximateOnly: false,
};
const open = { backgroundDeclined: false, approximateAccepted: false };

test('device location switched off comes first', () => {
  assert.deepEqual(decideNextStep({ ...base, servicesEnabled: false }, open), {
    kind: 'enable-services',
  });
});

test('fresh install: ask foreground first, in its own step', () => {
  assert.deepEqual(decideNextStep(base, open), { kind: 'request-foreground' });
});

test('GPS-T02: denied foreground blocks GPS and offers manual entry; settings only when the prompt is spent', () => {
  assert.deepEqual(
    decideNextStep({ ...base, foreground: 'denied', foregroundCanAskAgain: true }, open),
    {
      kind: 'foreground-blocked',
      canOpenSettings: false,
    },
  );
  assert.deepEqual(
    decideNextStep({ ...base, foreground: 'denied', foregroundCanAskAgain: false }, open),
    {
      kind: 'foreground-blocked',
      canOpenSettings: true,
    },
  );
});

test('background is requested only AFTER foreground, as a separate step', () => {
  assert.deepEqual(decideNextStep({ ...base, foreground: 'granted' }, open), {
    kind: 'request-background',
  });
});

test('everything granted → locked-screen recording is possible', () => {
  assert.deepEqual(
    decideNextStep({ ...base, foreground: 'granted', background: 'granted' }, open),
    {
      kind: 'ready',
      mode: 'background',
    },
  );
});

test('GPS-T02: background denied or declined → foreground-only with an honest warning, never blocked', () => {
  assert.deepEqual(decideNextStep({ ...base, foreground: 'granted', background: 'denied' }, open), {
    kind: 'ready',
    mode: 'foreground-only',
  });
  assert.deepEqual(
    decideNextStep({ ...base, foreground: 'granted' }, { ...open, backgroundDeclined: true }),
    { kind: 'ready', mode: 'foreground-only' },
  );
});

test('approximate-only location is warned about before recording, once accepted it proceeds', () => {
  const approx = { ...base, foreground: 'granted' as const, approximateOnly: true };
  assert.deepEqual(decideNextStep(approx, open), { kind: 'approximate-warning' });
  assert.deepEqual(
    decideNextStep({ ...approx, background: 'granted' }, { ...open, approximateAccepted: true }),
    {
      kind: 'ready',
      mode: 'background',
    },
  );
});
