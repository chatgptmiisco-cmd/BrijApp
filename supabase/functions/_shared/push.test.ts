import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMessages, chunk, countTickets, deadTokens, isSafeRoute, safeEqual, validateSendRequest } from './push.ts';

const U1 = '123e4567-e89b-12d3-a456-426614174000';
const ok = (o: object) => validateSendRequest({ title: 'Hari bol', body: 'A new update is ready.', ...o });

describe('send-push request', () => {
  it('accepts a targeted request and removes duplicate user ids', () => {
    const r = ok({ userIds: [U1, U1], route: '/sankalp', appEnv: 'production' });
    assert.ok(r.ok);
    if (r.ok) assert.deepEqual(r.value, { userIds: [U1], title: 'Hari bol', body: 'A new update is ready.', route: '/sankalp', appEnv: 'production' });
  });
  it('needs userIds or an explicit everyone: true', () => {
    assert.equal(ok({}).ok, false);
    assert.equal(ok({ everyone: 'yes' }).ok, false);
    assert.equal(ok({ everyone: true }).ok, true);
  });
  it('rejects bad input', () => {
    assert.equal(validateSendRequest(null).ok, false);
    assert.equal(validateSendRequest({ title: '', body: 'x', everyone: true }).ok, false);
    assert.equal(ok({ title: 'x'.repeat(66), everyone: true }).ok, false);
    assert.equal(ok({ userIds: ['not-a-uuid'] }).ok, false);
    assert.equal(ok({ userIds: [] }).ok, false);
    assert.equal(ok({ everyone: true, appEnv: 'prod' }).ok, false);
  });
  it('only lets an in-app path through as the route', () => {
    for (const good of ['/', '/sankalp', '/bhajan/library', '/settings/notifications']) assert.equal(isSafeRoute(good), true, good);
    for (const bad of ['https://evil.example', '//evil.example', 'sankalp', '/a/../b', '/a b', '/UPPER', 'javascript:alert(1)', '/a?x=1', 5, null]) {
      assert.equal(isSafeRoute(bad), false, String(bad));
    }
    assert.equal(ok({ everyone: true, route: 'https://evil.example' }).ok, false);
  });
});

describe('send-push delivery helpers', () => {
  it('splits into chunks of at most 100', () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.equal(chunk(Array.from({ length: 250 }, (_, i) => i), 100).length, 3);
    assert.deepEqual(chunk([], 100), []);
  });
  it('builds one message per token with a generic payload', () => {
    const m = buildMessages(['ExponentPushToken[a]'], { userIds: null, title: 'T', body: 'B', route: '/home', appEnv: null });
    assert.deepEqual(m, [{ to: 'ExponentPushToken[a]', title: 'T', body: 'B', sound: 'default', channelId: 'default', priority: 'high', data: { route: '/home' } }]);
    assert.deepEqual(buildMessages(['t'], { userIds: null, title: 'T', body: 'B', route: null, appEnv: null })[0]?.data, {});
  });
  it('removes only tokens the push service says are dead, matched by position', () => {
    const tokens = ['a', 'b', 'c', 'd'];
    const tickets = [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }, { status: 'error', details: { error: 'DeviceNotRegistered' } }];
    assert.deepEqual(deadTokens(tokens, tickets), ['b', 'd']);
    assert.deepEqual(countTickets(tickets), { sent: 1, failed: 3 });
  });
  it('compares secrets without short-circuiting on length', () => {
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abd'), false);
    assert.equal(safeEqual('abc', 'abcd'), false);
    assert.equal(safeEqual('', 'abc'), false);
  });
});
