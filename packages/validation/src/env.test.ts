import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPrivilegedSupabaseKey, parseClientEnv } from './env.ts';

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (role: string) => `${b64url({ alg: 'HS256' })}.${b64url({ role })}.sig`;

test('dev env with nothing but APP_ENV is valid (Supabase arrives in Phase 04)', () => {
  const r = parseClientEnv({ EXPO_PUBLIC_APP_ENV: 'dev' });
  assert.equal(r.ok, true);
});

test('missing APP_ENV defaults to dev (development builds and Expo Go)', () => {
  for (const v of [undefined, '', '  ']) {
    const r = parseClientEnv({ EXPO_PUBLIC_APP_ENV: v });
    assert.equal(r.ok, true, `value ${String(v)}`);
    if (r.ok) assert.equal(r.env.appEnv, 'dev');
  }
});

test('unknown APP_ENV (including the old name local) fails clearly', () => {
  for (const v of ['prod', 'development', 'local']) {
    const r = parseClientEnv({ EXPO_PUBLIC_APP_ENV: v });
    assert.equal(r.ok, false, `value ${String(v)}`);
  }
});

test('staging and production require https URL and publishable key', () => {
  for (const env of ['staging', 'production']) {
    const none = parseClientEnv({ EXPO_PUBLIC_APP_ENV: env });
    assert.equal(none.ok, false);
    const http = parseClientEnv({
      EXPO_PUBLIC_APP_ENV: env,
      EXPO_PUBLIC_SUPABASE_URL: 'http://example.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
    });
    assert.equal(http.ok, false);
    const good = parseClientEnv({
      EXPO_PUBLIC_APP_ENV: env,
      EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
    });
    assert.equal(good.ok, true);
  }
});

test('local may use http (LAN Supabase) but must still be a valid URL', () => {
  const lan = parseClientEnv({
    EXPO_PUBLIC_APP_ENV: 'dev',
    EXPO_PUBLIC_SUPABASE_URL: 'http://192.168.1.20:54321',
  });
  assert.equal(lan.ok, true);
  const bad = parseClientEnv({
    EXPO_PUBLIC_APP_ENV: 'dev',
    EXPO_PUBLIC_SUPABASE_URL: 'not a url',
  });
  assert.equal(bad.ok, false);
});

test('privileged keys are detected and rejected in every environment', () => {
  assert.equal(isPrivilegedSupabaseKey('sb_secret_abc'), true);
  assert.equal(isPrivilegedSupabaseKey(jwt('service_role')), true);
  assert.equal(isPrivilegedSupabaseKey(jwt('anon')), false);
  assert.equal(isPrivilegedSupabaseKey('sb_publishable_abc'), false);
  assert.equal(isPrivilegedSupabaseKey('garbage'), false);

  for (const key of ['sb_secret_abc', jwt('service_role')]) {
    const r = parseClientEnv({
      EXPO_PUBLIC_APP_ENV: 'dev',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    });
    assert.equal(r.ok, false);
    if (!r.ok)
      assert.ok(
        r.issues.every((i) => !i.includes(key)),
        'issue text must not echo key',
      );
  }
});
