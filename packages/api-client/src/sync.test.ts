import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyFailure } from './classify.ts';
import { effectiveFlag, parseServerFlags } from './flags.ts';

test('network errors and 5xx/429/408 are retryable', () => {
  assert.equal(classifyFailure({}).failure, 'retry');
  assert.equal(classifyFailure({ status: 503 }).failure, 'retry');
  assert.equal(classifyFailure({ status: 429 }).failure, 'retry');
  assert.equal(classifyFailure({ status: 408 }).failure, 'retry');
});

test('auth, consent, conflict, forbidden and invalid need action, never auto-retry', () => {
  assert.deepEqual(
    [
      classifyFailure({ status: 401 }),
      classifyFailure({ message: 'CONSENT_REQUIRED' }),
      classifyFailure({ code: '23505', message: 'BATCH_CONFLICT' }),
      classifyFailure({ code: '42501', message: 'new row violates row-level security policy' }),
      classifyFailure({ status: 400 }),
      classifyFailure({ message: 'BATCH_TOO_LARGE' }),
    ].map((f) => f.failure),
    ['action', 'action', 'action', 'action', 'action', 'action'],
  );
  assert.equal(classifyFailure({ message: 'CONSENT_REQUIRED' }).code, 'CONSENT_REQUIRED');
  assert.equal(classifyFailure({ code: '23505' }).code, 'CONFLICT');
  assert.equal(classifyFailure({ status: 401 }).code, 'AUTH_REQUIRED');
});

test('failure codes never echo server text', () => {
  const f = classifyFailure({ status: 500, message: 'secret detail 27.0,77.0' });
  assert.ok(!JSON.stringify(f).includes('secret'));
});

test('server flags cannot enable what the build keeps off', () => {
  const local = { 'module.yatra': true, 'module.shravan': false };
  assert.equal(effectiveFlag('module.shravan', local, { 'module.shravan': true }), false);
  assert.equal(effectiveFlag('module.unknown', local, { 'module.unknown': true }), false);
});

test('server flag false is a kill switch; missing or unreachable keeps local value', () => {
  const local = { 'module.yatra': true };
  assert.equal(effectiveFlag('module.yatra', local, { 'module.yatra': false }), false);
  assert.equal(effectiveFlag('module.yatra', local, {}), true);
  assert.equal(effectiveFlag('module.yatra', local, undefined), true);
});

test('malformed server flag payloads are dropped', () => {
  assert.deepEqual(parseServerFlags(null), {});
  assert.deepEqual(parseServerFlags('x'), {});
  assert.deepEqual(
    parseServerFlags([
      { key: 'a', enabled: true },
      { key: 3, enabled: true },
      { key: 'b', enabled: 'yes' },
      null,
    ]),
    { a: true },
  );
});
