import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { resolveStaticPath } from './staticPath';

test('maps / to index.html inside the static root', () => {
  const root = mkdtempSync(join(tmpdir(), 'rigbench-static-'));
  writeFileSync(join(root, 'index.html'), '<html></html>');
  expect(resolveStaticPath(root, '/')).toBe(join(root, 'index.html'));
});

test('rejects path traversal outside the static root', () => {
  const root = mkdtempSync(join(tmpdir(), 'rigbench-static-'));
  expect(resolveStaticPath(root, '/../secret.txt')).toBeNull();
  expect(resolveStaticPath(root, '/%2e%2e/secret.txt')).toBeNull();
});
