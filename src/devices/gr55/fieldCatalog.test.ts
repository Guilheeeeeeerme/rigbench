import { describe, expect, test } from 'vitest';
import { fieldById, patchCatalog, systemCatalog } from './fieldCatalog';

describe('field catalog', () => {
  test('delay level is a patch field', () => {
    const entry = fieldById('patch.delay.delay.delayEffectLevel', 'GUITAR');
    expect(entry?.area).toBe('patch');
  });

  test('GK set select is a system field', () => {
    const entry = fieldById('system.common.gkSetSelect', 'GUITAR');
    expect(entry?.area).toBe('system');
  });

  test('catalogs are non-empty and ids are unique', () => {
    const ids = [...patchCatalog('GUITAR'), ...systemCatalog()].map((item) => item.fieldId);
    expect(ids.length).toBeGreaterThan(20);
    expect(new Set(ids).size).toBe(ids.length);
  });
});