import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEmailApi, type EmailAuthClientLike } from './email-api.ts';

const SESSION = { access_token: 'a', refresh_token: 'r', user: { id: 'user-12345678' } };
const OK = { session: { accessToken: 'a', refreshToken: 'r', userId: 'user-12345678' } };

function client(over: Partial<EmailAuthClientLike> = {}): EmailAuthClientLike {
  return {
    signInWithPassword: () => Promise.resolve({ data: { session: SESSION }, error: null }),
    signUp: () => Promise.resolve({ data: { session: SESSION, user: { id: 'user-12345678', identities: [{}] } }, error: null }),
    resetPasswordForEmail: () => Promise.resolve({ error: null }),
    verifyOtp: () => Promise.resolve({ data: { session: SESSION }, error: null }),
    updateUser: () => Promise.resolve({ error: null }),
    ...over,
  };
}
const fail = (error: object) => ({ data: { session: null, user: null }, error });

describe('email + password', () => {
  it('signs in and returns a complete session', async () => {
    assert.deepEqual(await createEmailApi(client()).signIn('a@b.co', 'secret123'), { ok: true, ...OK });
  });

  it('maps sign-in failures to fixed reasons', async () => {
    const cases: [object, string][] = [
      [{ status: 400, code: 'invalid_credentials' }, 'wrong-password'],
      [{ status: 400, code: 'email_not_confirmed' }, 'email-unconfirmed'],
      [{ status: 429, code: 'over_request_rate_limit' }, 'rate-limited'],
      [{ name: 'AuthRetryableFetchError', status: 0 }, 'network'],
      [{ status: 500 }, 'unavailable'],
    ];
    for (const [error, reason] of cases) {
      const api = createEmailApi(client({ signInWithPassword: () => Promise.resolve(fail(error)) }));
      assert.deepEqual(await api.signIn('a@b.co', 'x'), { ok: false, reason });
    }
    assert.deepEqual(await createEmailApi(undefined).signIn('a@b.co', 'x'), { ok: false, reason: 'unavailable' });
    const thrown = createEmailApi(client({ signInWithPassword: () => Promise.reject(new Error('x')) }));
    assert.deepEqual(await thrown.signIn('a@b.co', 'x'), { ok: false, reason: 'network' });
  });

  it('sign-up: signs in at once, or asks to confirm the email, or reports an existing account', async () => {
    assert.deepEqual(await createEmailApi(client()).signUp('a@b.co', 'secret123', 'Radha'), { ok: true, ...OK });

    const confirm = createEmailApi(client({ signUp: () => Promise.resolve({ data: { session: null, user: { id: 'u1', identities: [{}] } }, error: null }) }));
    assert.deepEqual(await confirm.signUp('a@b.co', 'secret123', 'R'), { ok: false, reason: 'confirm-email' });

    const hidden = createEmailApi(client({ signUp: () => Promise.resolve({ data: { session: null, user: { id: 'u1', identities: [] } }, error: null }) }));
    assert.deepEqual(await hidden.signUp('a@b.co', 'secret123', 'R'), { ok: false, reason: 'already-registered' });

    const exists = createEmailApi(client({ signUp: () => Promise.resolve(fail({ status: 422, code: 'user_already_exists' })) }));
    assert.deepEqual(await exists.signUp('a@b.co', 'secret123', 'R'), { ok: false, reason: 'already-registered' });
    const weak = createEmailApi(client({ signUp: () => Promise.resolve(fail({ status: 422, code: 'weak_password' })) }));
    assert.deepEqual(await weak.signUp('a@b.co', '12345678', 'R'), { ok: false, reason: 'weak-password' });
  });

  it('sign-up sends the name as user metadata, trimmed to 80', async () => {
    let seen: unknown;
    const api = createEmailApi(client({ signUp: (a) => { seen = a; return Promise.resolve({ data: { session: SESSION, user: { id: 'u' } }, error: null }); } }));
    await api.signUp('a@b.co', 'secret123', 'x'.repeat(100));
    assert.equal(((seen as { options: { data: { full_name: string } } }).options.data.full_name).length, 80);
  });

  it('password reset: sends the email, then verifies the code and sets the password', async () => {
    assert.deepEqual(await createEmailApi(client()).requestReset('a@b.co'), { ok: true });
    const order: string[] = [];
    const api = createEmailApi(client({
      verifyOtp: (a) => { order.push(`verify:${a.type}`); return Promise.resolve({ data: { session: SESSION }, error: null }); },
      updateUser: (a) => { order.push(`update:${a.password}`); return Promise.resolve({ error: null }); },
    }));
    assert.deepEqual(await api.confirmReset('a@b.co', '123456', 'newpass123'), { ok: true, ...OK });
    assert.deepEqual(order, ['verify:recovery', 'update:newpass123']);
  });

  it('password reset: a bad code never changes the password', async () => {
    let updated = false;
    const api = createEmailApi(client({
      verifyOtp: () => Promise.resolve(fail({ status: 403, code: 'otp_expired' })),
      updateUser: () => { updated = true; return Promise.resolve({ error: null }); },
    }));
    assert.deepEqual(await api.confirmReset('a@b.co', '000000', 'newpass123'), { ok: false, reason: 'wrong-code' });
    assert.equal(updated, false);
  });
});
