import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { connectRoute, setupRoute, showRoute } from './routes';

describe('GR-55 routes', () => {
  test('the three live routes are connect, show, and setup', () => {
    expect(connectRoute).toBe('conectar');
    expect(showRoute).toBe('show');
    expect(setupRoute).toBe('setup');
  });

  test('Show and Setup share one Gr55Screen layout so the session survives room nav', () => {
    const source = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/<Route element=\{<Gr55Screen \/>\}>/);
    expect(source).not.toMatch(/path="\/show" element=\{<Gr55Screen \/>\}/);
    expect(source).not.toMatch(/path="\/setup" element=\{<Gr55Screen \/>\}/);
  });

  test('the connected shell rereads on focus unless busy or scanning the catalog', () => {
    const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/visibilitychange/);
    expect(source).toMatch(/scanBusy/);
  });
});
