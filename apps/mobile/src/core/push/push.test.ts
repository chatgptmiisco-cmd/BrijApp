import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSafeRoute, routeFromNotificationData } from './push-logic.ts';
import { createPushApi, type NotificationsLike, type PushDeps, type RpcClientLike } from './push-service.ts';

const TOKEN = 'ExponentPushToken[abcdefghijklmnop]';

function setup(over: { granted?: boolean; canAskAgain?: boolean; requestGrants?: boolean; token?: string | Error; rpcError?: boolean; client?: boolean; device?: boolean; projectId?: string | undefined; native?: boolean; platform?: 'android' | 'ios' | 'other' } = {}) {
  const rpcCalls: { fn: string; args: Record<string, unknown> }[] = [];
  const events: string[] = [];
  const store = { enabled: false, token: null as string | null, asked: false, choice: false };
  const notifications: NotificationsLike = {
    getPermissionsAsync: () => Promise.resolve({ granted: over.granted ?? true, canAskAgain: over.canAskAgain ?? true }),
    requestPermissionsAsync: () => { events.push('requestPermission'); return Promise.resolve({ granted: over.requestGrants ?? true }); },
    getExpoPushTokenAsync: () => {
      if (over.token instanceof Error) return Promise.reject(over.token);
      return Promise.resolve({ data: over.token ?? TOKEN });
    },
    setNotificationChannelAsync: () => { events.push('channel'); return Promise.resolve(); },
  };
  const client: RpcClientLike = {
    rpc: (fn, args) => { rpcCalls.push({ fn, args }); return Promise.resolve({ error: over.rpcError ? { message: 'x' } : null }); },
  };
  const deps: PushDeps = {
    notifications: () => (over.native === false ? null : notifications),
    projectId: () => ('projectId' in over ? over.projectId : 'project-1'),
    isRealDevice: () => over.device ?? true,
    platform: () => over.platform ?? 'android',
    appEnv: () => 'staging',
    clientFor: () => Promise.resolve(over.client === false ? null : client),
    prefs: {
      isEnabled: () => Promise.resolve(store.enabled),
      setEnabled: (_o, on) => { store.enabled = on; store.choice = true; return Promise.resolve(); },
      getToken: () => Promise.resolve(store.token),
      setToken: (_o, t) => { store.token = t; return Promise.resolve(); },
      hasChoice: () => Promise.resolve(store.choice),
      wasAsked: () => Promise.resolve(store.asked),
      markAsked: () => { store.asked = true; return Promise.resolve(); },
    },
  };
  return { api: createPushApi(deps), rpcCalls, events, store };
}

describe('push routes', () => {
  it('follows only plain in-app paths', () => {
    assert.equal(isSafeRoute('/sankalp'), true);
    assert.equal(isSafeRoute('https://evil.example'), false);
    assert.equal(isSafeRoute('//evil.example'), false);
    assert.equal(isSafeRoute('/a/../b'), false);
    assert.equal(routeFromNotificationData({ route: '/home' }), '/home');
    assert.equal(routeFromNotificationData({ route: 'http://x' }), null);
    assert.equal(routeFromNotificationData({}), null);
    assert.equal(routeFromNotificationData(undefined), null);
  });
});

describe('turning push on', () => {
  it('asks the OS, gets the token, saves it to the account and remembers the choice', async () => {
    const t = setup({ granted: false });
    assert.equal(await t.api.enable('owner-1', true), 'ok');
    assert.deepEqual(t.events, ['requestPermission', 'channel']);
    assert.deepEqual(t.rpcCalls, [{ fn: 'register_push_token', args: { p_token: TOKEN, p_platform: 'android', p_app_env: 'staging' } }]);
    assert.deepEqual({ enabled: t.store.enabled, token: t.store.token }, { enabled: true, token: TOKEN });
  });
  it('does not ask again when the permission is already granted', async () => {
    const t = setup({ granted: true });
    await t.api.enable('owner-1', true);
    assert.equal(t.events.includes('requestPermission'), false);
  });
  it('a guest cannot turn it on', async () => {
    const t = setup();
    assert.equal(await t.api.enable('guest-1', false), 'signed-out');
    assert.equal(t.rpcCalls.length, 0);
    assert.equal(t.store.enabled, false);
  });
  it('stays off when the person says no, and never saves a token', async () => {
    const t = setup({ granted: false, requestGrants: false });
    assert.equal(await t.api.enable('owner-1', true), 'denied');
    assert.deepEqual({ enabled: t.store.enabled, token: t.store.token }, { enabled: false, token: null });
    assert.equal(t.rpcCalls.length, 0);
  });
  it('does not even ask when the OS says it can no longer ask', async () => {
    const t = setup({ granted: false, canAskAgain: false });
    assert.equal(await t.api.enable('owner-1', true), 'denied');
    assert.equal(t.events.includes('requestPermission'), false);
  });
  it('reports unavailable without the module, project, a real phone, or push credentials', async () => {
    assert.equal(await setup({ native: false }).api.enable('o', true), 'unavailable');
    assert.equal(await setup({ projectId: undefined }).api.enable('o', true), 'unavailable');
    assert.equal(await setup({ device: false }).api.enable('o', true), 'unavailable');
    assert.equal(await setup({ platform: 'other' }).api.enable('o', true), 'unavailable');
    assert.equal(await setup({ token: new Error('Default FirebaseApp is not initialized') }).api.enable('o', true), 'unavailable');
    assert.equal(await setup({ token: 'not-a-token' }).api.enable('o', true), 'unavailable');
  });
  it('is not turned on when the server cannot be reached', async () => {
    for (const t of [setup({ rpcError: true }), setup({ client: false })]) {
      assert.equal(await t.api.enable('owner-1', true), 'network');
      assert.deepEqual({ enabled: t.store.enabled, token: t.store.token }, { enabled: false, token: null });
    }
  });
});

describe('turning push off, refresh and logout', () => {
  it('off removes the token from the account and remembers the choice', async () => {
    const t = setup();
    await t.api.enable('o', true);
    t.rpcCalls.length = 0;
    await t.api.disable('o');
    assert.deepEqual(t.rpcCalls, [{ fn: 'revoke_push_token', args: { p_token: TOKEN } }]);
    assert.deepEqual({ enabled: t.store.enabled, token: t.store.token }, { enabled: false, token: null });
  });
  it('off still works with no network, and the phone stops asking', async () => {
    const t = setup();
    await t.api.enable('o', true);
    const off = setup({ client: false });
    off.store.enabled = true; off.store.token = TOKEN;
    await off.api.disable('o');
    assert.equal(off.store.enabled, false);
  });
  it('refresh re-registers a turned-on phone but never asks for permission', async () => {
    const t = setup({ granted: false });
    t.store.enabled = true;
    await t.api.refresh('o');
    assert.equal(t.rpcCalls.length, 0);
    assert.equal(t.events.includes('requestPermission'), false);
    const ok = setup();
    ok.store.enabled = true;
    await ok.api.refresh('o');
    assert.equal(ok.rpcCalls[0]?.fn, 'register_push_token');
    const off = setup();
    await off.api.refresh('o');
    assert.equal(off.rpcCalls.length, 0);
  });
  it('logging out removes the token but keeps the person\'s choice for the next login', async () => {
    const t = setup();
    await t.api.enable('o', true);
    t.rpcCalls.length = 0;
    await t.api.revokeForSignOut('o');
    assert.equal(t.rpcCalls[0]?.fn, 'revoke_push_token');
    assert.equal(t.store.enabled, true);
    assert.equal(t.store.token, null);
  });
  it('logging out never blocks, even when the server does not answer', async () => {
    const t = setup();
    t.store.token = TOKEN;
    const slow = createPushApi({ ...({} as PushDeps), notifications: () => null, projectId: () => 'p', isRealDevice: () => true, platform: () => 'android', appEnv: () => 'dev',
      clientFor: () => new Promise(() => undefined), prefs: { isEnabled: () => Promise.resolve(true), setEnabled: () => Promise.resolve(), getToken: () => Promise.resolve(TOKEN), setToken: () => Promise.resolve(), hasChoice: () => Promise.resolve(true), wasAsked: () => Promise.resolve(true), markAsked: () => Promise.resolve() } });
    const started = Date.now();
    await slow.revokeForSignOut('o');
    assert.ok(Date.now() - started < 6000);
  });
});

describe('state shown in Settings', () => {
  it('maps every situation', async () => {
    assert.equal(await setup().api.state(null, false), 'signed-out');
    assert.equal(await setup().api.state('g', false), 'signed-out');
    assert.equal(await setup({ native: false }).api.state('o', true), 'unavailable');
    assert.equal(await setup({ granted: false }).api.state('o', true), 'off');
    const denied = setup({ granted: false }); denied.store.enabled = true;
    assert.equal(await denied.api.state('o', true), 'denied');
    const on = setup(); on.store.enabled = true;
    assert.equal(await on.api.state('o', true), 'on');
    assert.equal(await setup({ granted: true }).api.state('o', true), 'off');
  });
});

describe('the one offer after login / sign-up', () => {
  it('asks the OS once, registers the phone and never offers again', async () => {
    const t = setup({ granted: false });
    assert.equal(await t.api.offerOnce('o', true), 'asked');
    assert.equal(t.events.filter((e) => e === 'requestPermission').length, 1);
    assert.deepEqual(t.store, { enabled: true, token: TOKEN, asked: true, choice: true });
    t.events.length = 0;
    assert.equal(await t.api.offerOnce('o', true), 'skipped');
    assert.equal(t.events.length, 0, 'no second prompt');
  });
  it('a refusal counts as answered: not asked again, and notifications stay off', async () => {
    const t = setup({ granted: false, requestGrants: false });
    assert.equal(await t.api.offerOnce('o', true), 'asked');
    assert.equal(t.store.enabled, false);
    assert.equal(t.store.asked, true);
    assert.equal(await t.api.offerOnce('o', true), 'skipped');
  });
  it('never asks a guest, or someone who already chose in Settings', async () => {
    const t = setup({ granted: false });
    assert.equal(await t.api.offerOnce('g', false), 'skipped');
    t.store.choice = true;
    assert.equal(await t.api.offerOnce('o', true), 'skipped');
    assert.equal(t.events.includes('requestPermission'), false);
  });
  it('does not ask on a phone or build that cannot do push', async () => {
    for (const over of [{ native: false }, { projectId: undefined }, { device: false }, { platform: 'other' as const }]) {
      const t = setup({ granted: false, ...over });
      assert.equal(await t.api.offerOnce('o', true), 'skipped');
      assert.equal(t.store.asked, false);
    }
  });
  it('a network failure is not counted, so the next start tries again', async () => {
    const t = setup({ granted: true, rpcError: true });
    assert.equal(await t.api.offerOnce('o', true), 'skipped');
    assert.equal(t.store.asked, false);
  });
});
