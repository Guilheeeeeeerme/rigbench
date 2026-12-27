import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('AI save on Ensaio rescans the USER catalog', () => {
  const source = readFileSync(new URL('./Gr55ShowWorkspace.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/onCatalogRefresh=\{\(\) => \{\s*void refreshCatalog\(\);/);
});
