import { describe, expect, test } from 'vitest';
import { firstEmptyUserSlot, namedUserSlots } from './userCatalog';

const slots = [
  { slot: 0, name: 'Verse Pad' },
  { slot: 1, name: '   ' },
  { slot: 2, name: '' },
  { slot: 3, name: 'Solo Sax' },
];

test('the show grid lists only USER slots whose trimmed name is not empty', () => {
  expect(namedUserSlots(slots)).toEqual([
    { slot: 0, name: 'Verse Pad' },
    { slot: 3, name: 'Solo Sax' },
  ]);
});

test('new sound offers the first USER slot whose trimmed name is empty', () => {
  expect(firstEmptyUserSlot(slots)).toBe(1);
  expect(firstEmptyUserSlot([{ slot: 0, name: 'A' }])).toBeNull();
});