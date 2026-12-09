/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type MemberRow, namesLabel, sortChats } from './groups.ts';

const ME = 'me';
const row = (chat: string, who: string, over: Partial<MemberRow> = {}, group = true): MemberRow => ({
  chat_id: chat,
  profile_id: who,
  accepted_at: '2026-12-09T10:00:00Z',
  left_at: null,
  chats: { is_group: group, created_by: 'ben' },
  ...over,
});

describe('sortChats', () => {
  it('keeps one-to-one chats apart from groups', () => {
    const { direct, groups } = sortChats(
      [row('c1', ME, {}, false), row('c1', 'ana', {}, false), row('g1', ME), row('g1', 'ben'), row('g1', 'sam')],
      ME,
    );
    assert.deepEqual([...direct], [['c1', 'ana']]);
    assert.equal(groups.length, 1);
    assert.deepEqual(
      groups[0].others.map((m) => m.id),
      ['ben', 'sam'],
    );
    assert.equal(groups[0].invited, false);
    assert.equal(groups[0].startedBy, 'ben');
  });

  it('marks an invite you have not answered, and who has not joined yet', () => {
    const { groups } = sortChats([row('g1', ME, { accepted_at: null }), row('g1', 'ben'), row('g1', 'sam')], ME);
    assert.equal(groups[0].invited, true);
    const { groups: theirs } = sortChats(
      [row('g1', ME), row('g1', 'ben'), row('g1', 'ana', { accepted_at: null })],
      ME,
    );
    assert.deepEqual(theirs[0].others, [
      { id: 'ben', joined: true },
      { id: 'ana', joined: false },
    ]);
  });

  it('drops groups you left and people who left', () => {
    const { groups } = sortChats(
      [
        row('g1', ME, { left_at: '2026-12-09T11:00:00Z' }),
        row('g1', 'ben'),
        row('g2', ME),
        row('g2', 'sam', { left_at: '2026-12-09T11:00:00Z' }),
        row('g2', 'ana'),
      ],
      ME,
    );
    assert.deepEqual(
      groups.map((g) => [g.chatId, g.others.map((m) => m.id)]),
      [['g2', ['ana']]],
    );
  });
});

describe('namesLabel', () => {
  it('joins names the way people say them', () => {
    assert.equal(namesLabel(['Ben']), 'Ben');
    assert.equal(namesLabel(['Ben', 'Sam']), 'Ben and Sam');
    assert.equal(namesLabel(['Ben', 'Sam', 'Ana']), 'Ben, Sam and Ana');
  });
});
