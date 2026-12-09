/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { routeForPath } from './routes.ts';

const ID = '00000000-0000-0000-0000-00000000000a';

test('chat, group and profile paths open their screens', () => {
  assert.deepEqual(routeForPath(`/chat/${ID}`), { pathname: '/chat/[id]', params: { id: ID } });
  assert.deepEqual(routeForPath(`/group/${ID}`), { pathname: '/group/[id]', params: { id: ID } });
  assert.deepEqual(routeForPath(`/profile/${ID}`), { pathname: '/profile/[id]', params: { id: ID } });
});

test('anything else opens nothing', () => {
  assert.equal(routeForPath(undefined), null);
  assert.equal(routeForPath(42), null);
  assert.equal(routeForPath('/account'), null);
  assert.equal(routeForPath(`/chat/${ID}/extra`), null);
  assert.equal(routeForPath(`https://example.com/chat/${ID}`), null);
  assert.equal(routeForPath('/chat/not-an-id'), null);
});
