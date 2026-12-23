import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AppIconId } from './app-icon-catalog.ts';
import {
  createFollowController,
  INITIAL_STATE,
  MIN_REFETCH_MS,
  type FollowDeps,
  type FollowState,
} from './follow-controller.ts';
import { FOLLOW_STATE_KEY, parseFollowState, serialiseFollowState } from './follow-state.ts';
import {
  parseRemoteIconConfig,
  type Platform,
  type RemoteIconConfig,
} from './remote-icon-config.ts';

const wire = (over: Record<string, unknown> = {}, serverTime = '2027-03-22T00:00:00Z') => ({
  enabled: true,
  icon: 'holi',
  source: 'schedule',
  defaultIcon: null,
  restIcon: null,
  festival: 'Holi',
  activeUntil: '2027-03-24T00:00:00Z',
  updatedAt: '2027-03-01T00:00:00Z',
  serverTime,
  ...over,
});
const cfg = (over: Record<string, unknown> = {}) =>
  parseRemoteIconConfig(wire(over)) as RemoteIconConfig;

function rig(
  opts: {
    platform?: Platform;
    state?: FollowState;
    fetch?: () => RemoteIconConfig | null;
    current?: AppIconId | null;
    supported?: boolean;
    changeOk?: boolean;
  } = {},
) {
  const log = { fetches: 0, changes: [] as (AppIconId | null)[], saves: 0 };
  let clock = Date.parse('2027-03-22T00:00:00Z');
  let current = opts.current ?? null;
  let saved: FollowState = opts.state ?? { ...INITIAL_STATE, follow: true };
  let next: () => RemoteIconConfig | null = opts.fetch ?? (() => cfg());
  const deps: FollowDeps = {
    loadState: async () => saved,
    saveState: async (s) => {
      saved = s;
      log.saves++;
    },
    fetchConfig: async () => {
      log.fetches++;
      return next();
    },
    supported: () => opts.supported ?? true,
    readCurrent: () => current,
    changeIcon: async (id) => {
      if (opts.changeOk === false) return false;
      log.changes.push(id);
      current = id;
      return true;
    },
    platform: () => opts.platform ?? 'android',
    now: () => clock,
  };
  const c = createFollowController(deps);
  return {
    c,
    log,
    advance: (ms: number) => {
      clock += ms;
    },
    setFetch: (f: () => RemoteIconConfig | null) => {
      next = f;
    },
    state: () => saved,
    current: () => current,
    setCurrent: (v: AppIconId | null) => {
      current = v;
    },
  };
}

test('Follow off: no network call, no icon change', async () => {
  const r = rig({ state: INITIAL_STATE });
  await r.c.sync('launch');
  assert.equal(r.log.fetches, 0);
  assert.deepEqual(r.log.changes, []);
});

test('launch applies the festival icon once; foreground within 10 minutes neither refetches nor changes again', async () => {
  const r = rig();
  await r.c.sync('launch');
  assert.deepEqual(r.log.changes, ['holi']);
  assert.equal(r.log.fetches, 1);
  r.advance(60_000);
  await r.c.sync('foreground');
  await r.c.sync('foreground');
  assert.equal(r.log.fetches, 1);
  assert.deepEqual(r.log.changes, ['holi']);
  assert.equal(r.state().lastApplied, 'holi');
});

test('foreground after the throttle window refetches, but an unchanged answer changes nothing', async () => {
  const r = rig();
  await r.c.sync('launch');
  r.advance(MIN_REFETCH_MS + 1);
  await r.c.sync('foreground');
  assert.equal(r.log.fetches, 2);
  assert.deepEqual(r.log.changes, ['holi']);
});

test('overlapping triggers share one run (no double fetch or double change)', async () => {
  const r = rig();
  await Promise.all([r.c.sync('launch'), r.c.sync('foreground'), r.c.sync('foreground')]);
  assert.equal(r.log.fetches, 1);
  assert.deepEqual(r.log.changes, ['holi']);
});

test('offline: the saved answer is used, nothing is applied twice, and the festival still ends on time', async () => {
  const r = rig();
  await r.c.sync('launch');
  r.setFetch(() => null); // offline from now on
  r.advance(MIN_REFETCH_MS + 1);
  await r.c.sync('foreground');
  assert.equal(r.c.getView().offline, true);
  assert.deepEqual(r.log.changes, ['holi']);
  // two days later (still offline): the saved answer's window is over, so the default returns
  r.setFetch(() => null);
  r.advance(2 * 24 * 3600_000);
  r.setCurrent('holi');
  await r.c.sync('foreground');
  assert.deepEqual(r.log.changes, ['holi', null]);
});

test('offline with nothing saved: do nothing', async () => {
  const r = rig({ fetch: () => null });
  await r.c.sync('launch');
  assert.deepEqual(r.log.changes, []);
  assert.equal(r.c.getView().offline, true);
});

test('a failed native change is not retried in a loop and is not recorded as applied', async () => {
  const r = rig({ changeOk: false });
  await r.c.sync('launch');
  await r.c.sync('foreground');
  assert.equal(r.state().lastApplied, null);
  assert.equal(r.log.fetches, 1);
});

test('unsupported icon id from the server: the default icon is applied instead and the screen is told', async () => {
  const r = rig({ fetch: () => cfg({ icon: 'future_festival_2030', defaultIcon: 'shri_radha' }) });
  await r.c.sync('launch');
  assert.deepEqual(r.log.changes, ['shri_radha']);
  assert.equal(r.c.getView().unsupportedIcon, true);
});

test('a manual choice turns Follow off, so the icon is never changed back', async () => {
  const r = rig();
  await r.c.sync('launch');
  r.setCurrent('diwali'); // the person picked Diwali in the gallery
  await r.c.manualChoice();
  assert.equal(r.state().follow, false);
  assert.equal(r.state().lastApplied, null);
  r.advance(MIN_REFETCH_MS + 1);
  await r.c.sync('foreground');
  assert.deepEqual(r.log.changes, ['holi']);
  assert.equal(r.current(), 'diwali');
});

test('remote switched off: an icon Follow set is taken back, a manual one is not', async () => {
  const r = rig();
  await r.c.sync('launch');
  r.setFetch(() =>
    cfg({ enabled: false, icon: null, source: 'off', festival: null, activeUntil: null }),
  );
  r.advance(MIN_REFETCH_MS + 1);
  await r.c.sync('foreground');
  assert.deepEqual(r.log.changes, ['holi', null]);

  const m = rig({
    state: { ...INITIAL_STATE, follow: true, lastApplied: 'holi' },
    current: 'diwali',
    fetch: () =>
      cfg({ enabled: false, icon: null, source: 'off', festival: null, activeUntil: null }),
  });
  await m.c.sync('launch');
  assert.deepEqual(m.log.changes, []);
});

test('iOS: a due change waits for a tap; Apply performs it; turning Follow on is itself a tap', async () => {
  const r = rig({ platform: 'ios' });
  await r.c.sync('launch');
  assert.deepEqual(r.log.changes, []);
  assert.deepEqual(r.c.getView().pending, { icon: 'holi', restore: false });
  assert.equal(await r.c.applyPending(), true);
  assert.deepEqual(r.log.changes, ['holi']);
  assert.equal(r.c.getView().pending, null);
  assert.equal(r.state().lastApplied, 'holi');

  const t = rig({ platform: 'ios', state: INITIAL_STATE });
  await t.c.setFollow(true);
  assert.deepEqual(t.log.changes, ['holi']);
});

test('turning Follow off keeps the current icon and stops all activity', async () => {
  const r = rig();
  await r.c.sync('launch');
  await r.c.setFollow(false);
  r.advance(MIN_REFETCH_MS + 1);
  await r.c.sync('foreground');
  assert.equal(r.log.fetches, 1);
  assert.equal(r.current(), 'holi');
});

test('state text: round-trips, and damaged text reads as "not following"', () => {
  const s: FollowState = {
    follow: true,
    lastApplied: 'holi',
    cache: { config: cfg(), receivedAt: 123 },
  };
  assert.deepEqual(parseFollowState(serialiseFollowState(s)), s);
  for (const bad of [null, '', 'not json', '{"v":2}', '{"v":1,"follow":"yes"}'])
    assert.deepEqual(parseFollowState(bad), INITIAL_STATE);
  assert.equal(
    parseFollowState(
      '{"v":1,"follow":true,"lastApplied":"gone_icon","cache":{"receivedAt":"x","config":{}}}',
    ).lastApplied,
    null,
  );
  assert.ok(FOLLOW_STATE_KEY.startsWith('mb.'));
});
