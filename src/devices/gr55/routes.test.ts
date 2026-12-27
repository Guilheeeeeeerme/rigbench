import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { connectRoute, instrumentoRoute, showRoute, somRoute } from './routes';

describe('GR-55 routes', () => {
  test('the live rooms are connect, show, som, and instrumento', () => {
    expect(connectRoute).toBe('conectar');
    expect(showRoute).toBe('show');
    expect(somRoute).toBe('som');
    expect(instrumentoRoute).toBe('instrumento');
  });

  test('connected rooms share one Gr55Screen layout', () => {
    const source = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/<Route element=\{<Gr55Screen \/>\}>/);
    expect(source).toMatch(/path="\/som"/);
    expect(source).toMatch(/path="\/instrumento"/);
    expect(source).toMatch(/path="\/setup".*Navigate to="\/som"/);
    expect(source).toMatch(/path="\/preparar".*Navigate to="\/som"/);
  });
});