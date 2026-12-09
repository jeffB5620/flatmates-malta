/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withoutJointCredits } from './itunes.ts';

test('joint credits are dropped when the artist is listed on their own', () => {
  const names = ['Dua Lipa', 'Calvin Harris, Dua Lipa', 'Martin Garrix & Dua Lipa', 'Simon & Garfunkel'];
  assert.deepEqual(
    withoutJointCredits(names.map((name) => ({ name }))).map((a) => a.name),
    ['Dua Lipa', 'Simon & Garfunkel'],
  );
});
