import { expect, test } from 'vitest';
import {
  bandUserSlots,
  displaySoundName,
  prefixedUserName,
  soundKindFromName,
} from './soundKind';

test('M S C plus a space select the band; MAsian stays Other', () => {
  expect(soundKindFromName('M Asian DADGAD')).toBe('song');
  expect(soundKindFromName('S Alto Sax')).toBe('solo');
  expect(soundKindFromName('C Violao')).toBe('clear');
  expect(soundKindFromName('MAsian')).toBeNull();
  expect(soundKindFromName('Asian DADGAD')).toBeNull();
});

test('Show display drops only a valid prefix', () => {
  expect(displaySoundName('M Asian DADGAD')).toBe('Asian DADGAD');
  expect(displaySoundName('Asian DADGAD')).toBe('Asian DADGAD');
  expect(displaySoundName('MAsian')).toBe('MAsian');
});

test('Save prefixes the display name and stays within 16 characters', () => {
  expect(prefixedUserName('song', 'Asian DADGAD')).toBe('M Asian DADGAD');
  expect(prefixedUserName('clear', 'Violao')).toBe('C Violao');
  expect(prefixedUserName('solo', '12345678901234')).toBe('S 12345678901234');
  expect(prefixedUserName('song', '123456789012345').length).toBe(16);
});

test('empty and whitespace-only display names throw', () => {
  expect(() => prefixedUserName('song', '')).toThrow();
  expect(() => prefixedUserName('solo', '   ')).toThrow();
});

test('named slots land in Songs, Solos, Clear, or Other', () => {
  expect(
    bandUserSlots([
      { slot: 0, name: 'M Asian DADGAD' },
      { slot: 1, name: 'S Alto Sax' },
      { slot: 2, name: 'C Violao' },
      { slot: 3, name: 'StackOfSoloSynth' },
    ]),
  ).toEqual({
    song: [{ slot: 0, name: 'M Asian DADGAD' }],
    solo: [{ slot: 1, name: 'S Alto Sax' }],
    clear: [{ slot: 2, name: 'C Violao' }],
    other: [{ slot: 3, name: 'StackOfSoloSynth' }],
  });
});