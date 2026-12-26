import { describe, expect, test } from 'vitest';
import { connectRoute, setupRoute, showRoute } from './routes';

describe('GR-55 routes', () => {
  test('the three live routes are connect, show, and setup', () => {
    expect(connectRoute).toBe('conectar');
    expect(showRoute).toBe('show');
    expect(setupRoute).toBe('setup');
  });
});
