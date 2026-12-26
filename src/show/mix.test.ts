import { describe, expect, test } from 'vitest';
import {
  effectsFaderFromLevels,
  scaleEffectsMix,
  snapshotIsSilent,
} from './mix';

describe('effects mix', () => {
  const snapshot = { pcm1: 80, pcm2: 40, modeling: 0 };

  test('scales every snapshot level by the same percentage and keeps zeros at zero', () => {
    expect(scaleEffectsMix(snapshot, 50)).toEqual({ pcm1: 40, pcm2: 20, modeling: 0 });
    expect(scaleEffectsMix(snapshot, 100)).toEqual(snapshot);
    expect(scaleEffectsMix(snapshot, 0)).toEqual({ pcm1: 0, pcm2: 0, modeling: 0 });
  });

  test('a silent snapshot cannot be scaled', () => {
    const silent = { pcm1: 0, pcm2: 0, modeling: 0 };
    expect(snapshotIsSilent(silent)).toBe(true);
    expect(scaleEffectsMix(silent, 70)).toEqual(silent);
    expect(effectsFaderFromLevels(silent, silent)).toBe(0);
  });

  test('the fader reads 100 when current levels match the snapshot', () => {
    expect(effectsFaderFromLevels(snapshot, snapshot)).toBe(100);
    expect(effectsFaderFromLevels(snapshot, { pcm1: 40, pcm2: 20, modeling: 0 })).toBe(50);
  });
});