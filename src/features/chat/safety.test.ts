/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkOutgoing } from './safety.ts';

describe('checkOutgoing', () => {
  it('blocks a host asking for a deposit', () => {
    assert.equal(checkOutgoing('Send the deposit by Revolut to hold it', true).ok, false);
  });

  it('lets a seeker mention a deposit', () => {
    assert.equal(checkOutgoing('How big is the deposit?', false).ok, true);
  });

  it('lets ordinary host messages through', () => {
    assert.equal(checkOutgoing('Viewings are Saturday morning', true).ok, true);
  });
});
