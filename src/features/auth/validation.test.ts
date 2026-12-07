/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { friendlyAuthError, isEmail, isEmailCode, passwordProblem } from './validation.ts';

test('isEmail accepts ordinary addresses and rejects broken ones', () => {
  assert.equal(isEmail('anna@example.com'), true);
  assert.equal(isEmail('  anna@example.com.mt '), true);
  assert.equal(isEmail('anna@example'), false);
  assert.equal(isEmail('anna example.com'), false);
  assert.equal(isEmail(''), false);
});

test('passwordProblem wants 8 characters with a letter and a number', () => {
  assert.match(passwordProblem('abc1') ?? '', /at least 8/);
  assert.match(passwordProblem('abcdefgh') ?? '', /letter and one number/);
  assert.match(passwordProblem('12345678') ?? '', /letter and one number/);
  assert.equal(passwordProblem('sliema2026'), null);
});

test('isEmailCode wants exactly six digits', () => {
  assert.equal(isEmailCode('123456'), true);
  assert.equal(isEmailCode(' 123456 '), true);
  assert.equal(isEmailCode('12345'), false);
  assert.equal(isEmailCode('12345a'), false);
});

test('friendlyAuthError maps Supabase messages to plain sentences', () => {
  assert.match(friendlyAuthError('Invalid login credentials'), /don’t match/);
  assert.match(friendlyAuthError('User already registered'), /Sign in instead/);
  assert.match(friendlyAuthError('Token has expired or is invalid'), /expired/);
  assert.match(friendlyAuthError('Something odd'), /Try again/);
});
