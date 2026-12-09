/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actionFor, kindOf, profileIdOf, sameSecret } from './event.ts';

const ME = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const purchase = (over: Record<string, unknown> = {}) => ({
  api_version: '1.0',
  event: {
    type: 'NON_RENEWING_PURCHASE',
    app_user_id: ME,
    product_id: 'seeker_pass_3m',
    transaction_id: '2000000123',
    purchased_at_ms: Date.UTC(2026, 11, 7, 12),
    ...over,
  },
});

test('a seeker pass purchase is recorded for the signed-in person', () => {
  assert.deepEqual(actionFor(purchase()), {
    do: 'record',
    profileId: ME,
    kind: 'seeker_pass',
    transactionId: '2000000123',
    purchasedAt: '2026-12-07T12:00:00.000Z',
  });
});

test('a host pass, and a product id with a suffix', () => {
  const a = actionFor(purchase({ product_id: 'host_pass_3m:base' }));
  assert.equal(a.do === 'record' && a.kind, 'host_pass');
  assert.equal(kindOf('something_else'), null);
});

test('the host upgrade (seeker who found a flat) gives a Host pass', () => {
  const a = actionFor(purchase({ product_id: 'host_upgrade_3m' }));
  assert.equal(a.do === 'record' && a.kind, 'host_pass');
});

test('the person is found in aliases when the last id is anonymous', () => {
  assert.equal(profileIdOf({ app_user_id: '$RCAnonymousID:abc', aliases: ['$RCAnonymousID:abc', ME] }), ME);
  assert.equal(actionFor(purchase({ app_user_id: '$RCAnonymousID:abc' })).do, 'ignore');
});

test('unknown products, other events and junk are ignored', () => {
  assert.equal(actionFor(purchase({ product_id: 'boost' })).do, 'ignore');
  assert.equal(actionFor(purchase({ type: 'TEST' })).do, 'ignore');
  assert.equal(actionFor(purchase({ transaction_id: undefined })).do, 'ignore');
  assert.equal(actionFor(null).do, 'ignore');
  assert.equal(actionFor({}).do, 'ignore');
});

test('a refund ends the pass', () => {
  assert.deepEqual(actionFor(purchase({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT' })), {
    do: 'end',
    transactionId: '2000000123',
  });
});

test('the shared secret must match exactly', () => {
  assert.equal(sameSecret('Bearer abc', 'Bearer abc'), true);
  assert.equal(sameSecret('Bearer abd', 'Bearer abc'), false);
  assert.equal(sameSecret('Bearer ab', 'Bearer abc'), false);
  assert.equal(sameSecret(null, 'x'), false);
  assert.equal(sameSecret('x', ''), false);
});
