/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goneTokens, messagesFor, type OutboxRow, outboxIdOf } from './expo.ts';

const row: OutboxRow = {
  id: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
  recipient_id: '00000000-0000-0000-0000-00000000000a',
  kind: 'message',
  title: 'New message',
  body: 'Anna sent you a message.',
  path: '/chat/00000000-0000-0000-0000-00000000000b',
};

test('only a uuid is accepted as the outbox id', () => {
  assert.equal(outboxIdOf({ id: row.id }), row.id);
  assert.equal(outboxIdOf({ id: 'abc' }), null);
  assert.equal(outboxIdOf({ id: 5 }), null);
  assert.equal(outboxIdOf(null), null);
  assert.equal(outboxIdOf({ id: `${row.id}' or 1=1` }), null);
});

test('one message per phone, with the screen to open', () => {
  const m = messagesFor(row, ['ExponentPushToken[aaaaaaaaaaaa]', 'ExponentPushToken[bbbbbbbbbbbb]']);
  assert.equal(m.length, 2);
  assert.deepEqual(m[0], {
    to: 'ExponentPushToken[aaaaaaaaaaaa]',
    title: 'New message',
    body: 'Anna sent you a message.',
    data: { path: row.path, kind: 'message' },
    sound: 'default',
    priority: 'high',
    channelId: 'default',
  });
  assert.equal(m[1].to, 'ExponentPushToken[bbbbbbbbbbbb]');
});

test('phones Expo says are gone are picked out, by position', () => {
  const sent = messagesFor(row, ['ExponentPushToken[aaaaaaaaaaaa]', 'ExponentPushToken[bbbbbbbbbbbb]']);
  const response = {
    data: [
      { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } },
      { status: 'ok', id: 'x' },
    ],
  };
  assert.deepEqual(goneTokens(sent, response), ['ExponentPushToken[aaaaaaaaaaaa]']);
});

test('other errors and odd answers forget nothing', () => {
  const sent = messagesFor(row, ['ExponentPushToken[aaaaaaaaaaaa]']);
  assert.deepEqual(goneTokens(sent, { data: [{ status: 'error', details: { error: 'MessageRateExceeded' } }] }), []);
  assert.deepEqual(goneTokens(sent, { errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS' }] }), []);
  assert.deepEqual(goneTokens(sent, null), []);
});
