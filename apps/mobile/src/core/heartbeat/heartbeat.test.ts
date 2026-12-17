import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPayload, isInstallId, shouldSend, MIN_GAP_MS } from './heartbeat-logic.ts';
import { createHeartbeat, type HeartbeatDeps } from './heartbeat-service.ts';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const TOKEN = 'ExponentPushToken[abcdefghijklmnop]';

describe('heartbeat rules', () => {
  it('spaces repeated reports but lets a change of state through quickly', () => {
    assert.equal(shouldSend(null, 1000, 'active'), true);
    assert.equal(shouldSend({ at: 1000, state: 'active' }, 1000 + MIN_GAP_MS - 1, 'active'), false);
    assert.equal(shouldSend({ at: 1000, state: 'active' }, 1000 + MIN_GAP_MS, 'active'), true);
    assert.equal(shouldSend({ at: 1000, state: 'active' }, 1000 + 1999, 'background'), false);
    assert.equal(shouldSend({ at: 1000, state: 'active' }, 1000 + 2000, 'background'), true);
    assert.equal(shouldSend({ at: 5000, state: 'active' }, 1000, 'active'), true, 'clock went backwards');
  });
  it('accepts only a random v4 id', () => {
    assert.equal(isInstallId(ID), true);
    for (const bad of ['', 'abc', null, undefined, 42, '123e4567-e89b-12d3-a456-426614174000']) assert.equal(isInstallId(bad), false);
  });
  it('sends only the allowed fields, and nothing about the person', () => {
    const p = buildPayload({ installId: ID, platform: 'android', appEnv: 'production', appVersion: '1.1.0', osVersion: 34, state: 'active', pushToken: TOKEN });
    assert.deepEqual(Object.keys(p).sort(), ['p_app_env', 'p_app_version', 'p_install_id', 'p_os_version', 'p_platform', 'p_push_token', 'p_state']);
    assert.equal(p.p_os_version, '34');
    assert.equal(p.p_push_token, TOKEN);
  });
  it('drops a malformed push token and an empty os version, and bounds lengths', () => {
    const p = buildPayload({ installId: ID, platform: 'ios', appEnv: 'dev', appVersion: 'x'.repeat(50), osVersion: undefined, state: 'background', pushToken: 'not-a-token' });
    assert.equal(p.p_push_token, null);
    assert.equal(p.p_os_version, null);
    assert.equal(p.p_app_version.length, 32);
  });
});

function setup(over: Partial<{ send: boolean; platform: 'android' | 'ios' | 'other'; stored: string | null; forget: boolean; sendThrows: boolean }> = {}) {
  const calls: string[] = [];
  const sent: { state: string; token: string | null }[] = [];
  let now = 1_000_000;
  let stored: string | null = over.stored ?? null;
  const deps: HeartbeatDeps = {
    now: () => now,
    installId: async () => { stored ??= ID; return stored; },
    existingInstallId: async () => stored,
    clearInstallId: async () => { calls.push('clear'); stored = null; },
    platform: () => over.platform ?? 'android',
    appEnv: () => 'staging',
    appVersion: () => '1.1.0',
    osVersion: () => 34,
    pushToken: async () => TOKEN,
    send: async (p) => { if (over.sendThrows) throw new Error('x'); sent.push({ state: p.p_state, token: p.p_push_token }); return over.send ?? true; },
    forget: async (id) => { calls.push(`forget:${id}`); return over.forget ?? true; },
  };
  return { hb: createHeartbeat(deps), sent, calls, advance: (ms: number) => { now += ms; }, stored: () => stored };
}

describe('heartbeat service', () => {
  it('sends nothing until enabled, and creates no id for a phone that never opted in', async () => {
    const t = setup();
    await t.hb.beat('active');
    assert.equal(t.sent.length, 0);
    assert.equal(t.stored(), null);
  });
  it('sends one report per quick burst and another after the gap', async () => {
    const t = setup();
    t.hb.enable();
    await Promise.all([t.hb.beat('active'), t.hb.beat('active'), t.hb.beat('active')]);
    assert.equal(t.sent.length, 1);
    t.advance(MIN_GAP_MS);
    await t.hb.beat('active');
    await t.hb.beat('background');
    assert.deepEqual(t.sent.map((s) => s.state), ['active', 'active']);
    t.advance(2000);
    await t.hb.beat('background');
    assert.deepEqual(t.sent.map((s) => s.state), ['active', 'active', 'background']);
  });
  it('includes the push token when there is one', async () => {
    const t = setup();
    t.hb.enable();
    await t.hb.beat('active');
    assert.equal(t.sent[0]?.token, TOKEN);
  });
  it('tries again at the next trigger after a failed send (offline or an error)', async () => {
    for (const t of [setup({ send: false }), setup({ sendThrows: true })]) {
      t.hb.enable();
      await t.hb.beat('active');
      await t.hb.beat('active'); // no waiting needed: the failure released the claim
    }
    const t = setup({ send: false });
    t.hb.enable();
    await t.hb.beat('active');
    await t.hb.beat('active');
    assert.equal(t.sent.length, 2);
  });
  it('does nothing on a platform it does not support', async () => {
    const t = setup({ platform: 'other' });
    t.hb.enable();
    await t.hb.beat('active');
    assert.equal(t.sent.length, 0);
  });
  it('pause stops sending but keeps the id (the app is only being paused)', async () => {
    const t = setup();
    t.hb.enable();
    await t.hb.beat('active');
    t.hb.pause();
    t.advance(MIN_GAP_MS * 2);
    await t.hb.beat('active');
    assert.equal(t.sent.length, 1);
    assert.equal(t.stored(), ID);
    assert.deepEqual(t.calls, []);
  });
  it('turning it off deletes the phone from the server and drops the local id', async () => {
    const t = setup();
    t.hb.enable();
    await t.hb.beat('active');
    await t.hb.forgetIfAny();
    assert.deepEqual(t.calls, [`forget:${ID}`, 'clear']);
    assert.equal(t.stored(), null);
    t.advance(MIN_GAP_MS * 2);
    await t.hb.beat('active'); // disabled: no new report, no new id
    assert.equal(t.sent.length, 1);
    assert.equal(t.stored(), null);
  });
  it('keeps the id for a retry when the server cannot be reached, and does nothing for a phone with no id', async () => {
    const offline = setup({ stored: ID, forget: false });
    await offline.hb.forgetIfAny();
    assert.deepEqual(offline.calls, [`forget:${ID}`]);
    assert.equal(offline.stored(), ID);
    const never = setup();
    await never.hb.forgetIfAny();
    assert.deepEqual(never.calls, []);
  });
});
