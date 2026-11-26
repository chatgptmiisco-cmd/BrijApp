import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSensitiveKey, redact, redactString, REDACTED } from './redact.ts';

test('sensitive keys are dropped wholesale, regardless of casing or separators', () => {
  const out = redact({
    latitude: 27.49831,
    Longitude: 77.46551,
    phone_number: '+919812345678',
    OTP: '123456',
    accessToken: 'abc',
    'x-api-key': 'k',
    Authorization: 'Bearer abcdefgh',
    sessionId: 'safe-id',
    distanceMeters: 1200,
  }) as Record<string, unknown>;
  for (const k of [
    'latitude',
    'Longitude',
    'phone_number',
    'OTP',
    'accessToken',
    'x-api-key',
    'Authorization',
  ]) {
    assert.equal(out[k], REDACTED, k);
  }
  assert.equal(out.sessionId, 'safe-id');
  assert.equal(out.distanceMeters, 1200);
});

test('secrets embedded in free text are scrubbed', () => {
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.c2lnbmF0dXJl';
  const s = redactString(
    `call failed for +91 98123 45678 at 27.49831, 77.46551 with ${jwt} and Bearer abcdef123456 key sb_secret_abcd1234`,
  );
  for (const leak of [
    '98123',
    '27.49831',
    '77.46551',
    'eyJhbGci',
    'abcdef123456',
    'sb_secret_abcd1234',
  ]) {
    assert.ok(!s.includes(leak), `leaked ${leak}: ${s}`);
  }
});

test('ordinary numbers and text are left alone', () => {
  assert.equal(
    redactString('synced 12 batches in 3.5 seconds'),
    'synced 12 batches in 3.5 seconds',
  );
  assert.equal(redactString('version 1.2.3'), 'version 1.2.3');
});

test('nested structures, arrays and errors are handled', () => {
  const out = redact({
    points: [{ lat: 1.23456, lng: 2.34567, accuracyM: 10 }],
    err: new Error('failed at 27.49831, 77.46551'),
  }) as {
    points: Record<string, unknown>[];
    err: { name: string; message: string; stack?: string };
  };
  assert.equal(out.points[0]!.lat, REDACTED);
  assert.equal(out.points[0]!.lng, REDACTED);
  assert.equal(out.points[0]!.accuracyM, 10);
  assert.ok(!out.err.message.includes('27.49831'));
  assert.equal(out.err.stack, undefined);
});

test('cycles and deep nesting never throw', () => {
  const a: Record<string, unknown> = { name: 'a' };
  a.self = a;
  assert.doesNotThrow(() => redact(a));
  let deep: Record<string, unknown> = { v: 1 };
  for (let i = 0; i < 20; i++) deep = { next: deep };
  assert.doesNotThrow(() => redact(deep));
});

test('key classifier does not over-match common safe keys', () => {
  for (const safe of ['sessionId', 'segmentNo', 'code', 'status', 'distanceMeters', 'locale']) {
    assert.equal(isSensitiveKey(safe), false, safe);
  }
});
