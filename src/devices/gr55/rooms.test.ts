import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the shell links Show, Ensaio, and Instrumento', () => {
  const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/ensaioRoute/);
  expect(source).toMatch(/instrumentoRoute/);
  expect(source).not.toMatch(/setupRoute/);
  expect(source).not.toMatch(/somRoute/);
});

test('Ensaio does not mount recipes', () => {
  const source = readFileSync(
    new URL('../../experience/EnsaioScreen.tsx', import.meta.url),
    'utf8',
  );
  expect(source).not.toMatch(/nylon-harmonica-exp/);
});
