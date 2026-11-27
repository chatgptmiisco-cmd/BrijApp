import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planSignIn, planSignOut } from './owner-switch.ts';
import {
  decideOtpRequest,
  decideOtpVerify,
  maskPhone,
  normalizeIndianMobile,
  normalizeOtpCode,
  OTP_MAX_REQUESTS_PER_HOUR,
  OTP_MAX_WRONG_CODES,
  OTP_REQUEST_COOLDOWN_MS,
} from './phone-otp.ts';

test('Indian mobile numbers normalise to E.164 and everything else is rejected', () => {
  for (const ok of ['9876543210', '98765 43210', '+91 98765-43210', '09876543210', '919876543210', '(+91) 6000000000']) {
    assert.match(normalizeIndianMobile(ok) ?? '', /^\+91[6-9]\d{9}$/, ok);
  }
  assert.equal(normalizeIndianMobile('98765 43210'), '+919876543210');
  for (const bad of ['', '12345', '5876543210', '98765432100', '+1 415 555 0100', 'abcdefghij', '98765-4321']) {
    assert.equal(normalizeIndianMobile(bad), null, bad);
  }
});

test('OTP codes are exactly six digits', () => {
  assert.equal(normalizeOtpCode('123456'), '123456');
  assert.equal(normalizeOtpCode('123 456'), '123456');
  for (const bad of ['12345', '1234567', '12a456', '']) assert.equal(normalizeOtpCode(bad), null, bad);
});

test('OTP requests: cooldown, then an hourly cap, then they recover', () => {
  const t0 = 1_000_000_000;
  assert.deepEqual(decideOtpRequest([], t0), { allowed: true });

  const soon = decideOtpRequest([t0], t0 + 10_000);
  assert.equal(soon.allowed, false);
  if (!soon.allowed) {
    assert.equal(soon.reason, 'COOLDOWN');
    assert.equal(soon.retryAfterMs, OTP_REQUEST_COOLDOWN_MS - 10_000);
  }
  assert.equal(decideOtpRequest([t0], t0 + OTP_REQUEST_COOLDOWN_MS).allowed, true);

  // five requests spread over the hour hit the cap even though each respected the cooldown
  const spread = Array.from({ length: OTP_MAX_REQUESTS_PER_HOUR }, (_, i) => t0 + i * 60_000);
  const capped = decideOtpRequest(spread, t0 + 6 * 60_000);
  assert.equal(capped.allowed, false);
  if (!capped.allowed) {
    assert.equal(capped.reason, 'HOURLY_LIMIT');
    assert.equal(capped.retryAfterMs, 60 * 60_000 - 6 * 60_000, 'waits until the oldest request ages out');
  }
  assert.equal(decideOtpRequest(spread, t0 + 61 * 60_000).allowed, true, 'old requests no longer count');
});

test('wrong codes: five tries per code, then a new code is required', () => {
  const first = decideOtpVerify(0);
  assert.equal(first.allowed && first.attemptsLeft, OTP_MAX_WRONG_CODES);
  const last = decideOtpVerify(OTP_MAX_WRONG_CODES - 1);
  assert.equal(last.allowed && last.attemptsLeft, 1);
  assert.deepEqual(decideOtpVerify(OTP_MAX_WRONG_CODES), { allowed: false, reason: 'TOO_MANY_WRONG_CODES' });
});

test('phone numbers are masked for display and logs', () => {
  assert.equal(maskPhone('+919876543210'), '+91 ••••••••10');
  assert.ok(!maskPhone('+919876543210').includes('98765'));
  assert.equal(maskPhone('12'), '••••');
});

const guest = { id: 'guest-0000000000', kind: 'guest' as const };
const accA = { id: 'acct-aaaaaaaaaa', kind: 'account' as const };

test('guest signs in with records: a merge is offered but never started without confirmation', () => {
  const plan = planSignIn({ current: guest, accountUserId: accA.id, guestHasRecords: true, userConfirmedMerge: false, journal: undefined });
  assert.equal(plan.reason, 'sign-in');
  assert.deepEqual(plan.merge, { action: 'needs-confirmation' });
  const confirmed = planSignIn({ current: guest, accountUserId: accA.id, guestHasRecords: true, userConfirmedMerge: true, journal: undefined });
  assert.deepEqual(confirmed.merge, { action: 'start' });
});

test('guest with no records signs in with nothing to merge', () => {
  const plan = planSignIn({ current: guest, accountUserId: accA.id, guestHasRecords: false, userConfirmedMerge: false, journal: undefined });
  assert.equal(plan.merge, undefined);
});

test('an interrupted merge resumes and a completed one is never repeated (idempotent)', () => {
  const started = { id: 'j1', fromOwnerId: guest.id, toOwnerId: accA.id, state: 'STARTED' as const };
  const resumed = planSignIn({ current: guest, accountUserId: accA.id, guestHasRecords: true, userConfirmedMerge: true, journal: started });
  assert.deepEqual(resumed.merge, { action: 'resume', journalId: 'j1' });
  const done = planSignIn({ current: guest, accountUserId: accA.id, guestHasRecords: true, userConfirmedMerge: true, journal: { ...started, state: 'COMPLETED' } });
  assert.deepEqual(done.merge, { action: 'skip-already-merged' });
});

test('switching between two accounts never merges them or exposes the previous one', () => {
  const plan = planSignIn({ current: accA, accountUserId: 'acct-bbbbbbbbbb', guestHasRecords: true, userConfirmedMerge: true, journal: undefined });
  assert.equal(plan.reason, 'account-switch');
  assert.equal(plan.merge, undefined);
  assert.equal(plan.toOwnerId, 'acct-bbbbbbbbbb');
});

test('signing in again as the same account changes nothing', () => {
  const plan = planSignIn({ current: accA, accountUserId: accA.id, guestHasRecords: false, userConfirmedMerge: false, journal: undefined });
  assert.equal(plan.reason, 'already-signed-in');
});

test('signing out returns to the device guest owner and a guest cannot sign out', () => {
  assert.deepEqual(planSignOut({ current: accA, deviceGuestOwnerId: guest.id }), { reason: 'sign-out', toOwnerId: guest.id });
  assert.deepEqual(planSignOut({ current: guest, deviceGuestOwnerId: guest.id }), { reason: 'already-guest' });
});
