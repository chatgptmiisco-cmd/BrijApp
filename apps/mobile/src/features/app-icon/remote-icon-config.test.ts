import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  decideFollow,
  needsTap,
  parseRemoteIconConfig,
  targetFor,
  type FollowInput,
  type RemoteIconConfig,
} from './remote-icon-config.ts';

const T0 = Date.parse('2027-03-22T00:00:00Z');
const wire = (over: Record<string, unknown> = {}) => ({
  enabled: true,
  icon: 'holi',
  source: 'schedule',
  defaultIcon: 'shri_radha',
  restIcon: 'divine_bansuri',
  festival: 'Holi',
  activeUntil: '2027-03-24T00:00:00Z',
  updatedAt: '2027-03-01T00:00:00Z',
  serverTime: '2027-03-22T00:00:00Z',
  ...over,
});
const cfg = (over: Record<string, unknown> = {}): RemoteIconConfig =>
  parseRemoteIconConfig(wire(over)) as RemoteIconConfig;
const input = (over: Partial<FollowInput> = {}): FollowInput => ({
  follow: true,
  supported: true,
  platform: 'android',
  current: null,
  lastApplied: null,
  config: cfg(),
  nowMs: T0,
  skewMs: 0,
  userInitiated: false,
  ...over,
});

test('parse: a valid answer round-trips, malformed ones are rejected', () => {
  const c = cfg();
  assert.equal(c.icon, 'holi');
  assert.equal(c.activeUntil, Date.parse('2027-03-24T00:00:00Z'));
  for (const bad of [
    null,
    'x',
    {},
    wire({ enabled: 'yes' }),
    wire({ icon: 'Bad-Id' }),
    wire({ icon: 5 }),
    wire({ source: 'weird' }),
    wire({ serverTime: 'nope' }),
    wire({ serverTime: null }),
    wire({ activeUntil: 'tomorrow' }),
  ]) {
    assert.equal(parseRemoteIconConfig(bad), null);
  }
  assert.equal(
    parseRemoteIconConfig(
      wire({
        icon: null,
        defaultIcon: null,
        restIcon: null,
        festival: null,
        activeUntil: null,
        source: 'default',
      }),
    )?.icon,
    null,
  );
});

test('target: known icon, and null means the built-in default', () => {
  assert.deepEqual(targetFor(cfg(), T0).icon, 'holi');
  assert.equal(
    targetFor(cfg({ icon: null, source: 'default', festival: null, activeUntil: null }), T0).icon,
    null,
  );
});

test('target: an unsupported icon id falls back to the default icon (or the built-in one), never throws', () => {
  const t = targetFor(cfg({ icon: 'future_festival_2030', source: 'schedule' }), T0);
  assert.equal(t.icon, 'shri_radha');
  assert.equal(t.unsupported, true);
  const t2 = targetFor(cfg({ icon: 'future_festival_2030', defaultIcon: 'also_unknown' }), T0);
  assert.equal(t2.icon, null);
});

test('target: a saved answer past its festival window restores on time while offline (server clock skew included)', () => {
  const c = cfg();
  assert.equal(targetFor(c, Date.parse('2027-03-23T23:59:00Z')).icon, 'holi');
  const after = targetFor(c, Date.parse('2027-03-24T00:00:01Z'));
  assert.equal(after.icon, 'divine_bansuri');
  assert.equal(after.festival, null);
  // phone clock 10 minutes behind the server: the window has ended by server time
  assert.equal(
    targetFor(c, Date.parse('2027-03-23T23:55:00Z'), 10 * 60 * 1000).icon,
    'divine_bansuri',
  );
  // pinned/default answers do not expire
  assert.equal(
    targetFor(cfg({ source: 'pinned', icon: 'divine_bansuri', activeUntil: null }), T0 + 1e12).icon,
    'divine_bansuri',
  );
});

test('decide: follow off, unsupported or no answer does nothing', () => {
  assert.deepEqual(decideFollow(input({ follow: false })), { kind: 'none', reason: 'off' });
  assert.deepEqual(decideFollow(input({ supported: false })), {
    kind: 'none',
    reason: 'unsupported',
  });
  assert.deepEqual(decideFollow(input({ config: null })), { kind: 'none', reason: 'no-config' });
});

test('decide: applies a differing icon, but never repeats a change the launcher already shows', () => {
  assert.deepEqual(decideFollow(input()), { kind: 'apply', icon: 'holi', restore: false });
  assert.deepEqual(decideFollow(input({ current: 'holi', lastApplied: 'holi' })), {
    kind: 'none',
    reason: 'already-set',
  });
  assert.deepEqual(
    decideFollow(
      input({
        config: cfg({ icon: null, source: 'default', festival: null, activeUntil: null }),
        current: null,
      }),
    ),
    { kind: 'none', reason: 'already-set' },
  );
});

test('decide: after the festival the default returns', () => {
  const d = decideFollow(
    input({ current: 'holi', lastApplied: 'holi', nowMs: Date.parse('2027-03-25T00:00:00Z') }),
  );
  assert.deepEqual(d, { kind: 'apply', icon: 'divine_bansuri', restore: false });
});

test('decide: remote switched off takes back only an icon this feature set', () => {
  const off = cfg({ enabled: false, icon: null, source: 'off', festival: null, activeUntil: null });
  assert.deepEqual(decideFollow(input({ config: off, current: 'holi', lastApplied: 'holi' })), {
    kind: 'apply',
    icon: null,
    restore: true,
  });
  assert.deepEqual(decideFollow(input({ config: off, current: 'diwali', lastApplied: 'holi' })), {
    kind: 'none',
    reason: 'disabled',
  });
  assert.deepEqual(decideFollow(input({ config: off, current: 'diwali', lastApplied: null })), {
    kind: 'none',
    reason: 'disabled',
  });
});

test('decide: iOS waits for a tap unless the person just asked; Android applies by itself', () => {
  assert.equal(needsTap('ios', false), true);
  assert.equal(needsTap('ios', true), false);
  assert.equal(needsTap('android', false), false);
  assert.deepEqual(decideFollow(input({ platform: 'ios' })), {
    kind: 'pending',
    icon: 'holi',
    restore: false,
  });
  assert.deepEqual(decideFollow(input({ platform: 'ios', userInitiated: true })), {
    kind: 'apply',
    icon: 'holi',
    restore: false,
  });
});
