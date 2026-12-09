/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Profile } from '../matching/types.ts';
import { attachRoomies, myRoomies, roomieCandidates, type RoomieRow } from './links.ts';

const row = (over: Partial<RoomieRow> = {}): RoomieRow => ({
  id: 'l1',
  requester_id: 'ana',
  partner_id: 'ben',
  status: 'accepted',
  plan: 'find_flat',
  flat_area: null,
  flat_rent: null,
  flat_bills_included: false,
  flat_available_from: null,
  ...over,
});
const person = (id: string) => ({ id, firstName: id.toUpperCase() }) as Profile;

describe('roomie links', () => {
  it('gives both roomies each other, and no one else', () => {
    const [ana, ben, cy] = attachRoomies([person('ana'), person('ben'), person('cy')], [row()]);
    assert.equal(ana.roomie?.roomieId, 'ben');
    assert.equal(ana.roomie?.roomieName, 'BEN');
    assert.equal(ben.roomie?.roomieId, 'ana');
    assert.equal(cy.roomie, undefined);
  });

  it('ignores requests that weren’t accepted', () => {
    const [ana] = attachRoomies([person('ana'), person('ben')], [row({ status: 'pending' })]);
    assert.equal(ana.roomie, undefined);
  });

  it('includes the flat only when the pair has one', () => {
    const withFlat = row({
      plan: 'have_flat',
      flat_area: 'Sliema',
      flat_rent: 650,
      flat_bills_included: true,
      flat_available_from: '2027-01-15',
    });
    const [ana] = attachRoomies([person('ana'), person('ben')], [withFlat]);
    assert.deepEqual(ana.roomie?.flat, { area: 'Sliema', rent: 650, billsIncluded: true, availableFrom: '2027-01-15' });
  });

  it('splits your requests into sent and received', () => {
    const rows = [
      row({ id: 'in', requester_id: 'cy', partner_id: 'me', status: 'pending' }),
      row({ id: 'out', requester_id: 'me', partner_id: 'dee', status: 'pending' }),
    ];
    const mine = myRoomies(rows, 'me', () => undefined);
    assert.equal(mine.link, undefined);
    assert.deepEqual(mine.incoming, [{ linkId: 'in', fromId: 'cy' }]);
    assert.deepEqual(mine.outgoing, [{ linkId: 'out', toId: 'dee' }]);
  });
});

describe('roomieCandidates', () => {
  const seeker = (id: string, over: Partial<Profile> = {}) =>
    ({ id, firstName: id, role: 'seeker', ...over }) as Profile;
  const none = { incoming: [], outgoing: [] };

  it('lists matched seekers without a roomie', () => {
    const people = [seeker('mina'), seeker('zoe'), seeker('hal', { role: 'host' } as Partial<Profile>)];
    assert.deepEqual(
      roomieCandidates(people, ['mina', 'hal'], none).map((p) => p.id),
      ['mina'],
    );
  });

  it('leaves out people who already have a roomie or a request with you', () => {
    const linked = seeker('ana', { roomie: { linkId: 'x', roomieId: 'ben', roomieName: 'Ben', plan: 'find_flat' } });
    const people = [linked, seeker('mina'), seeker('zoe'), seeker('tom')];
    const mine = { incoming: [{ linkId: 'l1', fromId: 'mina' }], outgoing: [{ linkId: 'l2', toId: 'zoe' }] };
    assert.deepEqual(
      roomieCandidates(people, ['ana', 'mina', 'zoe', 'tom'], mine).map((p) => p.id),
      ['tom'],
    );
  });

  it('is empty once you have a roomie', () => {
    const mine = { ...none, link: { linkId: 'l', roomieId: 'ben', roomieName: 'Ben', plan: 'find_flat' as const } };
    assert.deepEqual(roomieCandidates([seeker('mina')], ['mina'], mine), []);
  });
});
