import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOtpApi } from './otp-api.ts';
import { parseAuthApiBaseUrl } from './auth-config.ts';

function fakeFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const calls: { url: string; body: unknown }[] = [];
  const impl = ((url: string, init: { body: string }) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return Promise.resolve(new Response(JSON.stringify(body), { status, headers }));
  }) as unknown as typeof fetch;
  return { impl, calls };
}
const api = (impl: typeof fetch) => createOtpApi({ baseUrl: 'https://x.test/api/v1', fetchImpl: impl });
const P = '+919876543210';

test('base url: https only, trailing slashes trimmed, anything else means "not configured"', () => {
  assert.equal(parseAuthApiBaseUrl('https://api.example.com/api/v1/'), 'https://api.example.com/api/v1');
  assert.equal(parseAuthApiBaseUrl('http://api.example.com'), null);
  assert.equal(parseAuthApiBaseUrl('https://user:pw@api.example.com'), null);
  assert.equal(parseAuthApiBaseUrl('not a url'), null);
  assert.equal(parseAuthApiBaseUrl(undefined), null);
  assert.equal(parseAuthApiBaseUrl('   '), null);
});

test('request: sends only phone and intent, and never uses a dev_code from the response', async () => {
  const f = fakeFetch(200, { phone: P, expires_in_seconds: 300, dev_code: '123456' });
  const r = await api(f.impl).requestOtp(P, 'login');
  assert.deepEqual(r, { ok: true, expiresInSeconds: 300 });
  assert.equal(JSON.stringify(r).includes('123456'), false);
  assert.deepEqual(f.calls[0]?.body, { phone: P, intent: 'login' });
  assert.equal(f.calls[0]?.url, 'https://x.test/api/v1/auth/otp/request');
});

test('request: maps statuses to fixed reasons', async () => {
  const cases: [number, string][] = [[400, 'invalid-phone'], [404, 'not-registered'], [409, 'already-registered'], [500, 'unavailable']];
  for (const [status, reason] of cases) {
    const r = await api(fakeFetch(status, { detail: 'server wording that must not leak' }).impl).requestOtp(P, 'signup');
    assert.deepEqual(r, { ok: false, reason });
  }
  const limited = fakeFetch(429, { detail: 'x' }, { 'Retry-After': '120' });
  assert.deepEqual(await api(limited.impl).requestOtp(P, 'login'), { ok: false, reason: 'rate-limited', retryAfterSeconds: 120 });
});

test('no base url or no network: reported, never thrown', async () => {
  assert.deepEqual(await createOtpApi({ baseUrl: null }).requestOtp(P, 'login'), { ok: false, reason: 'unavailable' });
  const failing = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
  assert.deepEqual(await api(failing).verifyOtp(P, '123456'), { ok: false, reason: 'network' });
});

test('verify: only a complete token response signs in; body carries phone and code (plus typed name/email for sign-up)', async () => {
  const ok = fakeFetch(200, { access_token: 'a', refresh_token: 'r', user_id: 'u-1' });
  assert.deepEqual(await api(ok.impl).verifyOtp(P, '123456'), { ok: true, session: { accessToken: 'a', refreshToken: 'r', userId: 'u-1' } });
  await api(ok.impl).verifyOtp(P, '123456', { name: 'Asha' });
  await api(ok.impl).verifyOtp(P, '123456', { name: 'Asha', email: 'a@b.co' });
  assert.deepEqual(ok.calls[0]?.body, { phone: P, code: '123456' });
  assert.deepEqual(ok.calls[1]?.body, { phone: P, code: '123456', name: 'Asha' });
  assert.deepEqual(ok.calls[2]?.body, { phone: P, code: '123456', name: 'Asha', email: 'a@b.co' });
  assert.deepEqual(await api(fakeFetch(200, { access_token: 'a' }).impl).verifyOtp(P, '123456'), { ok: false, reason: 'unavailable' });
});

test('verify: wrong code, deactivated account and unknown number are told apart', async () => {
  assert.deepEqual(await api(fakeFetch(401, { detail: 'Invalid or expired code.' }).impl).verifyOtp(P, '0'), { ok: false, reason: 'wrong-code' });
  assert.deepEqual(await api(fakeFetch(401, { detail: 'This account has been deactivated.' }).impl).verifyOtp(P, '0'), { ok: false, reason: 'deactivated' });
  assert.deepEqual(await api(fakeFetch(404, { detail: 'x' }).impl).verifyOtp(P, '0'), { ok: false, reason: 'not-registered' });
});
