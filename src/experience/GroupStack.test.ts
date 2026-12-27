import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

test('groups start collapsed', () => {
  const source = readFileSync(new URL('./GroupStack.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/<details/);
  expect(source).not.toMatch(/<details[^>]*\sopen/);
});