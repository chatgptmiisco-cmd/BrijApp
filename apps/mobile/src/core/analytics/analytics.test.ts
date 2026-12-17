import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanProps, EVENT_KEYS, screenFromSegments, sessionExpired } from './analytics-logic.ts';
import { createAnalytics, type AnalyticsDeps } from './analytics-service.ts';

function deps(over: Partial<AnalyticsDeps> = {}) {
  let n = 0;
  let t = 1_000;
  const sent: unknown[] = [];
  const d: AnalyticsDeps = {
    now: () => (t += 10),
    uuid: () => `id-${++n}`,
    consented: () => true,
    installId: async () => 'install-1',
    existingInstallId: async () => 'install-1',
    platform: () => 'android',
    appEnv: () => 'production',
    appVersion: () => '1.0.0',
    send: async (b) => (sent.push(b), true),
    forget: async () => true,
    ...over,
  };
  return { d, sent, advance: (ms: number) => (t += ms) };
}

test('only catalogued property keys survive, text is shortened, numbers are bounded', () => {
  assert.deepEqual(cleanProps('story_complete', { story_id: 'a'.repeat(100), seconds: 12.3456, finished: true, email: 'x@y.z' } as never), { story_id: 'a'.repeat(64), seconds: 12.35, finished: true });
  assert.deepEqual(cleanProps('app_open', { anything: 1 } as never), {});
  assert.equal(cleanProps('jaap_session', { count: 9e9 }).count, 1_000_000);
});

test('screens are route patterns without ids or groups', () => {
  assert.equal(screenFromSegments(['(tabs)', 'home']), '/home');
  assert.equal(screenFromSegments(['shravan', '[id]']), '/shravan/[id]');
  assert.equal(screenFromSegments([]), '/');
});

test('session expires after 30 minutes idle', () => {
  assert.equal(sessionExpired(null, 5), true);
  assert.equal(sessionExpired(0, 29 * 60_000), false);
  assert.equal(sessionExpired(0, 31 * 60_000), true);
});

test('nothing is queued without consent', async () => {
  const { d, sent } = deps({ consented: () => false });
  const a = createAnalytics(d);
  a.track('app_open');
  await a.flush();
  assert.equal(a.pending(), 0);
  assert.equal(sent.length, 0);
});

test('events are batched with one session id and a unique id each', async () => {
  const { d, sent } = deps();
  const a = createAnalytics(d);
  a.track('app_open');
  a.track('screen_view', { screen: '/home' });
  await a.flush();
  assert.equal(sent.length, 1);
  const b = sent[0] as { sessionId: string; events: { id: string; name: string; props?: unknown }[] };
  assert.equal(b.events.length, 2);
  assert.notEqual(b.events[0]!.id, b.events[1]!.id);
  assert.deepEqual(b.events[1]!.props, { screen: '/home' });
});

test('a failed send keeps the events for the next try; the cap protects memory', async () => {
  let ok = false;
  const { d, sent } = deps({ send: async (b) => (sent2.push(b), ok) });
  const sent2: unknown[] = [];
  void sent;
  const a = createAnalytics(d);
  a.track('app_open');
  await a.flush();
  assert.equal(a.pending(), 1);
  ok = true;
  await a.flush();
  assert.equal(a.pending(), 0);
  for (let i = 0; i < 500; i += 1) a.track('screen_view', { screen: '/x' });
  assert.ok(a.pending() <= 200);
});

test('withdrawing drops the queue and asks the server to forget', async () => {
  const forgotten: string[] = [];
  const { d } = deps({ forget: async (id) => (forgotten.push(id), true) });
  const a = createAnalytics(d);
  a.track('app_open');
  await a.withdraw();
  assert.equal(a.pending(), 0);
  assert.deepEqual(forgotten, ['install-1']);
});

test('every event key list is a plain string list', () => {
  for (const keys of Object.values(EVENT_KEYS)) assert.ok(keys.every((k) => /^[a-z_]+$/.test(k)));
});
