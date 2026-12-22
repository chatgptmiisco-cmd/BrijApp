import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatCountdown,
  formatIndianMobile,
  indianMobileDigits,
  isValidEmail,
  isValidIndianMobile,
  isStandardPassword,
  passwordStrength,
  toE164India,
} from './auth-logic.ts';

test('mobile numbers are reduced to ten digits and validated for India', () => {
  assert.equal(indianMobileDigits('+91 98765 43210'), '9876543210');
  assert.equal(indianMobileDigits('098765 43210'), '9876543210');
  assert.equal(indianMobileDigits('98765-43210999'), '9876543210');
  assert.equal(isValidIndianMobile('98765 43210'), true);
  assert.equal(isValidIndianMobile('12345 67890'), false, 'must start with 6 to 9');
  assert.equal(isValidIndianMobile('98765'), false);
  assert.equal(toE164India('98765 43210'), '+919876543210');
  assert.equal(toE164India('1234'), null);
  assert.equal(formatIndianMobile('9876543210'), '98765 43210');
  assert.equal(formatIndianMobile('98765'), '98765');
});

test('email validation', () => {
  assert.equal(isValidEmail('radha@example.com'), true);
  assert.equal(isValidEmail(' radha@example.com '), true);
  assert.equal(isValidEmail('radha@example'), false);
  assert.equal(isValidEmail('radha example@x.com'), false);
  assert.equal(isValidEmail(''), false);
});

test('password strength guides but short passwords never score above 1', () => {
  assert.equal(passwordStrength(''), 0);
  assert.equal(passwordStrength('Ab1!'), 1, 'too short stays weak even with every class');
  assert.equal(passwordStrength('abcdefgh'), 1);
  assert.equal(passwordStrength('abcdefG1'), 3);
  assert.equal(passwordStrength('abcdefG1!'), 4);
});

test('countdown formatting', () => {
  assert.equal(formatCountdown(24), '0:24');
  assert.equal(formatCountdown(60), '1:00');
  assert.equal(formatCountdown(-3), '0:00');
});

test('standard password: 8+ characters with upper case, lower case and a number', () => {
  assert.equal(isStandardPassword('Abcdefg1'), true);
  assert.equal(isStandardPassword('abcdefg1'), false, 'no upper case');
  assert.equal(isStandardPassword('ABCDEFG1'), false, 'no lower case');
  assert.equal(isStandardPassword('Abcdefgh'), false, 'no number');
  assert.equal(isStandardPassword('Abcde1'), false, 'too short');
  assert.equal(isStandardPassword(''), false);
});
