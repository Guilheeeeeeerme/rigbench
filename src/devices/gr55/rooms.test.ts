import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

test('the shell links Palco, Som, and Instrumento', () => {
  const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/somRoute/);
  expect(source).toMatch(/instrumentoRoute/);
  expect(source).not.toMatch(/setupRoute/);
});

test('Som does not mount recipes', () => {
  const source = readFileSync(new URL('../../experience/SomScreen.tsx', import.meta.url), 'utf8');
  expect(source).not.toMatch(/nylon-harmonica-exp/);
});