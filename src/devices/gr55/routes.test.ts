import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { connectRoute, ensaioRoute, instrumentoRoute, showRoute } from './routes';

test('the live rooms are connect, show, ensaio, and instrumento', () => {
  expect(connectRoute).toBe('conectar');
  expect(showRoute).toBe('show');
  expect(ensaioRoute).toBe('ensaio');
  expect(instrumentoRoute).toBe('instrumento');
});

test('connected rooms share one Gr55Screen layout', () => {
  const source = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/<Route element=\{<Gr55Screen \/>\}>/);
  expect(source).toMatch(/path="\/ensaio"/);
  expect(source).toMatch(/path="\/instrumento"/);
  expect(source).toMatch(/path="\/som".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/setup".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/preparar".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/palco".*Navigate to="\/show"/);
});
