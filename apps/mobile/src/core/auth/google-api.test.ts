import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGoogleApi, type GoogleSdkLike, type IdTokenAuthClientLike } from './google-api.ts';

const CONFIG = { webClientId: 'web.apps.googleusercontent.com', iosClientId: 'ios.apps.googleusercontent.com' };

function fakeSdk(over: Partial<GoogleSdkLike> = {}, calls: string[] = []): GoogleSdkLike {
  return {
    configure: () => { calls.push('configure'); },
    hasPlayServices: () => { calls.push('play'); return Promise.resolve(true); },
    signOut: () => { calls.push('signOut'); return Promise.resolve(null); },
    signIn: () => { calls.push('signIn'); return Promise.resolve({ type: 'success' as const, data: { idToken: 'G-TOKEN', user: { name: ' Radha Devi ', email: 'r@example.com' } } }); },
    ...over,
  };
}

function fakeAuth(result: Awaited<ReturnType<IdTokenAuthClientLike['signInWithIdToken']>>, seen: unknown[] = []): IdTokenAuthClientLike {
  return { signInWithIdToken: (args) => { seen.push(args); return Promise.resolve(result); } };
}

const GOOD = { data: { session: { access_token: 'a', refresh_token: 'r', user: { id: 'user-12345678' } } }, error: null };

describe('google sign-in', () => {
  it('exchanges the Google ID token for a Supabase session and trims the name', async () => {
    const seen: unknown[] = [];
    const calls: string[] = [];
    const api = createGoogleApi(fakeSdk({}, calls), fakeAuth(GOOD, seen), CONFIG);
    const r = await api.signIn();
    assert.deepEqual(r, { ok: true, session: { accessToken: 'a', refreshToken: 'r', userId: 'user-12345678' }, name: 'Radha Devi' });
    assert.deepEqual(seen, [{ provider: 'google', token: 'G-TOKEN' }]);
    assert.deepEqual(calls, ['configure', 'play', 'signOut', 'signIn']);
  });

  it('is unavailable without the native module, a Supabase client or a web client ID', async () => {
    for (const api of [
      createGoogleApi(undefined, fakeAuth(GOOD), CONFIG),
      createGoogleApi(fakeSdk(), undefined, CONFIG),
      createGoogleApi(fakeSdk(), fakeAuth(GOOD), undefined),
      createGoogleApi(fakeSdk(), fakeAuth(GOOD), { webClientId: '' }),
    ]) {
      assert.equal(api.isAvailable(), false);
      assert.deepEqual(await api.signIn(), { ok: false, reason: 'unavailable' });
    }
    assert.equal(createGoogleApi(fakeSdk(), fakeAuth(GOOD), CONFIG).isAvailable(), true);
  });

  it('treats closing the chooser as cancelled, whichever way the SDK reports it', async () => {
    const closed = createGoogleApi(fakeSdk({ signIn: () => Promise.resolve({ type: 'cancelled', data: null }) }), fakeAuth(GOOD), CONFIG);
    assert.deepEqual(await closed.signIn(), { ok: false, reason: 'cancelled' });
    for (const code of ['12501', '-5', 'ASYNC_OP_IN_PROGRESS']) {
      const api = createGoogleApi(fakeSdk({ signIn: () => Promise.reject(Object.assign(new Error('x'), { code })) }), fakeAuth(GOOD), CONFIG);
      assert.deepEqual(await api.signIn(), { ok: false, reason: 'cancelled' });
    }
  });

  it('never calls Supabase when Google gives no ID token', async () => {
    const seen: unknown[] = [];
    const sdk = fakeSdk({ signIn: () => Promise.resolve({ type: 'success', data: { idToken: null, user: { name: null, email: 'a@b.c' } } }) });
    assert.deepEqual(await createGoogleApi(sdk, fakeAuth(GOOD, seen), CONFIG).signIn(), { ok: false, reason: 'unavailable' });
    assert.equal(seen.length, 0);
  });

  it('maps SDK and Supabase failures to the fixed reasons', async () => {
    const offlineSdk = createGoogleApi(fakeSdk({ signIn: () => Promise.reject(new Error('A network error has occurred')) }), fakeAuth(GOOD), CONFIG);
    assert.deepEqual(await offlineSdk.signIn(), { ok: false, reason: 'network' });
    const noPlay = createGoogleApi(fakeSdk({ hasPlayServices: () => Promise.reject(Object.assign(new Error('x'), { code: 'PLAY_SERVICES_NOT_AVAILABLE' })) }), fakeAuth(GOOD), CONFIG);
    assert.deepEqual(await noPlay.signIn(), { ok: false, reason: 'unavailable' });

    const retry = createGoogleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } }), CONFIG);
    assert.deepEqual(await retry.signIn(), { ok: false, reason: 'network' });
    const limited = createGoogleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { status: 429 } }), CONFIG);
    assert.deepEqual(await limited.signIn(), { ok: false, reason: 'rate-limited' });
    const rejected = createGoogleApi(fakeSdk(), fakeAuth({ data: { session: null }, error: { status: 400, message: 'Unacceptable audience' } }), CONFIG);
    assert.deepEqual(await rejected.signIn(), { ok: false, reason: 'unavailable' });
    const thrown = createGoogleApi(fakeSdk(), { signInWithIdToken: () => Promise.reject(new Error('boom')) }, CONFIG);
    assert.deepEqual(await thrown.signIn(), { ok: false, reason: 'network' });
  });

  it('refuses an incomplete session', async () => {
    const half = createGoogleApi(fakeSdk(), fakeAuth({ data: { session: { access_token: 'a', refresh_token: '', user: { id: 'u' } } }, error: null }), CONFIG);
    assert.deepEqual(await half.signIn(), { ok: false, reason: 'unavailable' });
  });

  it('configures the SDK once', async () => {
    const calls: string[] = [];
    const api = createGoogleApi(fakeSdk({}, calls), fakeAuth(GOOD), CONFIG);
    await api.signIn();
    await api.signIn();
    assert.equal(calls.filter((c) => c === 'configure').length, 1);
  });
});
