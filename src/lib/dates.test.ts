/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageFrom, birthDateToInput, formatBirthDateInput, parseBirthDate } from './dates.ts';

const now = new Date('2026-12-07T12:00:00Z');

test('ageFrom counts whole years, turning over on the birthday', () => {
  assert.equal(ageFrom('2000-12-07', now), 26);
  assert.equal(ageFrom('2000-12-08', now), 25);
  assert.equal(ageFrom('2008-12-07', now), 18);
  assert.equal(ageFrom('', now), 0);
});

test('formatBirthDateInput adds separators as digits are typed', () => {
  assert.equal(formatBirthDateInput('1'), '1');
  assert.equal(formatBirthDateInput('140'), '14 / 0');
  assert.equal(formatBirthDateInput('14031995'), '14 / 03 / 1995');
  assert.equal(formatBirthDateInput('14 / 03 / 19951'), '14 / 03 / 1995');
});

test('parseBirthDate accepts real dates only', () => {
  assert.equal(parseBirthDate('14 / 03 / 1995'), '1995-03-14');
  assert.equal(parseBirthDate('29/02/2000'), '2000-02-29');
  assert.equal(parseBirthDate('29/02/2001'), '');
  assert.equal(parseBirthDate('31/04/1995'), '');
  assert.equal(parseBirthDate('14/03/95'), '');
});

test('birthDateToInput shows a saved date back in the field', () => {
  assert.equal(birthDateToInput('1995-03-14'), '14 / 03 / 1995');
  assert.equal(birthDateToInput(''), '');
});
