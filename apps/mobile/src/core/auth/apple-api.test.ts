import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAppleApi, type AppleIdTokenAuthClientLike, type AppleSdkLike } from './apple-api.ts';

type AuthResult = Awaited<ReturnType<AppleIdTokenAuthClientLike['signInWithIdToken']>>;

const GOOD: AuthResult = { data: { session: { access_token: 'a', refresh_token: 'r', user: { id: 'user-1' } } }, error: null };

function fakeAuth(result: AuthResult, seen: unknown[] = []): AppleIdTokenAuthClientLike {
  return { signInWithIdToken: (args) => { seen.push(args); return Promise.resolve(result); } };
}

function fakeSdk(over: Partial<AppleSdkLike> = {}, sent: string[] = []): AppleSdkLike {
  return {
    isAvailable: () => Promise.resolve(true),
    randomNonce: () => Promise.resolve('raw-nonce'),
    sha256: (v) => Promise.resolve(`hash(${v})`),
    signIn: (hashed) => { sent.push(hashed); return Promise.resolve({ type: 'success' as const, identityToken: 'A-TOKEN', fullName: ' Radha Devi ' }); },
    ...over,
  };
}

describe('Sign in with Apple', () => {
  it('sends Apple the HASHED nonce and Supabase the RAW nonce, and returns the session and name', async () => {
    const sent: string[] = [];
    const seen: unknown[] = [];
    const r = await createAppleApi(fakeSdk({}, sent), fakeAuth(GOOD, seen)).signIn();
    assert.deepEqual(sent, ['hash(raw-nonce)']);
    assert.deepEqual(seen, [{ provider: 'apple', token: 'A-TOKEN', nonce: 'raw-nonce' }]);
    assert.deepEqual(r, { ok: true, session: { accessToken: 'a', refreshToken: 'r', userId: 'user-1' }, name: 'Radha Devi' });
  });

  it('has no name when Apple does not send one (every sign-in after the first)', async () => {
    const sdk = fakeSdk({ signIn: () => Promise.resolve({ type: 'success', identityToken: 'T', fullName: null }) });
    const r = await createAppleApi(sdk, fakeAuth(GOOD)).signIn();
    assert.equal(r.ok && r.name, null);
  });

  it('is unavailable without the native module or a Supabase client', async () => {
    for (const api of [createAppleApi(undefined, fakeAuth(GOOD)), createAppleApi(fakeSdk(), undefined)]) {
      assert.equal(await api.isAvailable(), false);
      assert.deepEqual(await api.signIn(), { ok: false, reason: 'unavailable' });
    }
    assert.equal(await createAppleApi(fakeSdk(), fakeAuth(GOOD)).isAvailable(), true);
    assert.equal(await createAppleApi(fakeSdk({ isAvailable: () => Promise.reject(new Error('x')) }), fakeAuth(GOOD)).isAvailable(), false);
    assert.equal(await createAppleApi(fakeSdk({ isAvailable: () => Promise.resolve(false) }), fakeAuth(GOOD)).isAvailable(), false);
  });

  it('treats closing the Apple sheet as cancelled, however it is reported', async () => {
    const closed = createAppleApi(fakeSdk({ signIn: () => Promise.resolve({ type: 'cancelled' }) }), fakeAuth(GOOD));
    assert.deepEqual(await closed.signIn(), { ok: false, reason: 'cancelled' });
    for (const code of ['ERR_REQUEST_CANCELED', '1001']) {
      const api = createAppleApi(fakeSdk({ signIn: () => Promise.reject(Object.assign(new Error('x'), { code })) }), fakeAuth(GOOD));
      assert.deepEqual(await api.signIn(), { ok: false, reason: 'cancelled' });
    }
  });

  it('never calls Supabase when Apple gives no identity token', async () => {
    const seen: unknown[] = [];
    const sdk = fakeSdk({ signIn: () => Promise.resolve({ type: 'success', identityToken: null, fullName: null }) });
    assert.deepEqual(await createAppleApi(sdk, fakeAuth(GOOD, seen)).signIn(), { ok: false, reason: 'unavailable' });
    assert.equal(seen.length, 0);
  });

  it('uses a new nonce for every attempt', async () => {
    let n = 0;
    const seen: { nonce: string }[] = [];
    const sdk = fakeSdk({ randomNonce: () => Promise.resolve(`nonce-${++n}`) });
    const api = createAppleApi(sdk, { signInWithIdToken: (a) => { seen.push(a); return Promise.resolve(GOOD); } });
    await api.signIn();
    await api.signIn();
    assert.deepEqual(seen.map((s) => s.nonce), ['nonce-1', 'nonce-2']);
  });

  it('maps SDK and Supabase failures to the fixed reasons', async () => {
    const offline = createAppleApi(fakeSdk({ signIn: () => Promise.reject(new Error('The network connection was lost')) }), fakeAuth(GOOD));
    assert.deepEqual(await offline.signIn(), { ok: false, reason: 'network' });
    const broken = createAppleApi(fakeSdk({ signIn: () => Promise.reject(Object.assign(new Error('x'), { code: 'ERR_REQUEST_FAILED' })) }), fakeAuth(GOOD));
    assert.deepEqual(await broken.signIn(), { ok: false, reason: 'unavailable' });

    const retry = createAppleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } }));
    assert.deepEqual(await retry.signIn(), { ok: false, reason: 'network' });
    const limited = createAppleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { status: 429 } }));
    assert.deepEqual(await limited.signIn(), { ok: false, reason: 'rate-limited' });
    const rejected = createAppleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { status: 400, message: 'Provider is not enabled' } }));
    assert.deepEqual(await rejected.signIn(), { ok: false, reason: 'unavailable' });
    const thrown = createAppleApi(fakeSdk(), { signInWithIdToken: () => Promise.reject(new Error('boom')) });
    assert.deepEqual(await thrown.signIn(), { ok: false, reason: 'network' });
  });

  it('refuses an incomplete session', async () => {
    const half = createAppleApi(fakeSdk(), fakeAuth({ data: { session: { access_token: 'a', refresh_token: '', user: { id: 'u' } } }, error: null }));
    assert.deepEqual(await half.signIn(), { ok: false, reason: 'unavailable' });
  });
});
