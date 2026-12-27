import { describe, expect, test } from 'vitest';
import { validateProposal } from './validateProposal';

describe('validateProposal', () => {
  test('Som accepts a delay change', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Raise delay',
        changes: [{ fieldId: 'patch.delay.delay.delayEffectLevel', value: 40 }],
      },
      'GUITAR',
    );
    expect(result.ok).toBe(true);
  });

  test('Som refuses a system field', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Change GK set',
        changes: [{ fieldId: 'system.common.gkSetSelect', value: 1 }],
      },
      'GUITAR',
    );
    expect(result).toEqual({ ok: false, code: 'wrong-room' });
  });

  test('unknown field is refused', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Nope',
        changes: [{ fieldId: 'patch.delay.delay.notAField', value: 1 }],
      },
      'GUITAR',
    );
    expect(result).toEqual({ ok: false, code: 'unknown-field' });
  });

  test('patch room accepts a USER saveSlot', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Save',
        changes: [{ fieldId: 'patch.delay.delay.delayEffectLevel', value: 40 }],
        saveSlot: 0,
      },
      'GUITAR',
    );
    expect(result.ok).toBe(true);
  });

  test('system room refuses saveSlot', () => {
    const result = validateProposal(
      'system',
      {
        kind: 'proposal',
        text: 'Save',
        changes: [{ fieldId: 'system.common.gkSetSelect', value: 1 }],
        saveSlot: 12,
      },
      'GUITAR',
    );
    expect(result).toEqual({ ok: false, code: 'wrong-room' });
  });

  test('non-integer or out-of-range saveSlot is unknown-field', () => {
    const outOfRange = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Save',
        changes: [{ fieldId: 'patch.delay.delay.delayEffectLevel', value: 40 }],
        saveSlot: 297,
      },
      'GUITAR',
    );
    const fractional = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Save',
        changes: [{ fieldId: 'patch.delay.delay.delayEffectLevel', value: 40 }],
        saveSlot: 1.5,
      },
      'GUITAR',
    );
    expect(outOfRange).toEqual({ ok: false, code: 'unknown-field' });
    expect(fractional).toEqual({ ok: false, code: 'unknown-field' });
  });
});