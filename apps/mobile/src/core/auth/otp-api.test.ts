import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOtpApi, type AuthClientLike, type AuthErrorLike } from './otp-api.ts';

function fake(opts: { sendError?: AuthErrorLike; verifyError?: AuthErrorLike; session?: unknown | null } = {}) {
  const calls: { fn: string; args: unknown }[] = [];
  const client: AuthClientLike = {
    signInWithOtp(args) {
      calls.push({ fn: 'signInWithOtp', args });
      return Promise.resolve({ error: opts.sendError ?? null });
    },
    verifyOtp(args) {
      calls.push({ fn: 'verifyOtp', args });
      const session = opts.session === undefined
        ? { access_token: 'a', refresh_token: 'r', user: { id: 'u-12345678' } }
        : (opts.session as never);
      return Promise.resolve({ data: { session }, error: opts.verifyError ?? null });
    },
  };
  return { client, calls };
}
const P = '+919876543210';

test('login never creates an account; sign-up may; only phone is sent', async () => {
  const f = fake();
  const api = createOtpApi(f.client);
  assert.deepEqual(await api.requestOtp(P, 'login'), { ok: true });
  assert.deepEqual(await api.requestOtp(P, 'signup'), { ok: true });
  assert.deepEqual(f.calls[0]?.args, { phone: P, options: { shouldCreateUser: false } });
  assert.deepEqual(f.calls[1]?.args, { phone: P, options: { shouldCreateUser: true } });
});

test('request failures map to fixed reasons', async () => {
  const cases: [AuthErrorLike, string][] = [
    [{ status: 429, code: 'over_sms_send_rate_limit' }, 'rate-limited'],
    [{ status: 422, code: 'otp_disabled', message: 'Signups not allowed for otp' }, 'not-registered'],
    [{ status: 400, code: 'validation_failed' }, 'invalid-phone'],
    [{ status: 500, code: 'sms_send_failed', message: 'provider text that must not leak' }, 'unavailable'],
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'network'],
  ];
  for (const [error, reason] of cases) {
    assert.deepEqual(await createOtpApi(fake({ sendError: error }).client).requestOtp(P, 'login'), { ok: false, reason });
  }
});

test('no client configured: reported, never thrown', async () => {
  assert.deepEqual(await createOtpApi(undefined).requestOtp(P, 'login'), { ok: false, reason: 'unavailable' });
  assert.deepEqual(await createOtpApi(undefined).verifyOtp(P, '123456'), { ok: false, reason: 'unavailable' });
});

test('a thrown network failure is reported as network', async () => {
  const client = { signInWithOtp: () => Promise.reject(new Error('offline')), verifyOtp: () => Promise.reject(new Error('offline')) } as unknown as AuthClientLike;
  assert.deepEqual(await createOtpApi(client).requestOtp(P, 'login'), { ok: false, reason: 'network' });
  assert.deepEqual(await createOtpApi(client).verifyOtp(P, '123456'), { ok: false, reason: 'network' });
});

test('verify: only a complete session signs in; the call carries phone, code and type only', async () => {
  const f = fake();
  assert.deepEqual(await createOtpApi(f.client).verifyOtp(P, '123456'), { ok: true, session: { accessToken: 'a', refreshToken: 'r', userId: 'u-12345678' } });
  assert.deepEqual(f.calls[0]?.args, { phone: P, token: '123456', type: 'sms' });
  assert.deepEqual(await createOtpApi(fake({ session: null }).client).verifyOtp(P, '123456'), { ok: false, reason: 'unavailable' });
});

test('verify: wrong or expired codes are told apart from outages', async () => {
  assert.deepEqual(await createOtpApi(fake({ verifyError: { status: 403, code: 'otp_expired' } }).client).verifyOtp(P, '0'), { ok: false, reason: 'wrong-code' });
  assert.deepEqual(await createOtpApi(fake({ verifyError: { status: 500 } }).client).verifyOtp(P, '0'), { ok: false, reason: 'unavailable' });
});
