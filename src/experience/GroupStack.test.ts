import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import type { FieldHost } from '../devices/gr55/FieldControl';
import { SYSTEM } from '../devices/gr55/systemMap';
import { hostWithSystemConfirm } from './GroupStack';

test('groups start collapsed', () => {
  const source = readFileSync(new URL('./GroupStack.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/<details/);
  expect(source).not.toMatch(/<details[^>]*\sopen/);
});

test('confirmSystemWrite false skips host.write', () => {
  const write = vi.fn();
  const host = {
    subscribe: () => () => {},
    fieldSnapshot: () => '',
    read: <T,>() => 'GUITAR' as T,
    write,
  } satisfies FieldHost;
  const wrapped = hostWithSystemConfirm(host, () => false);
  wrapped.write(SYSTEM.common.guitarBassSelect, 'BASS');
  expect(write).not.toHaveBeenCalled();
});