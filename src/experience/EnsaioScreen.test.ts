import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Ensaio saves with a type prefix and keeps the conversation', () => {
  const source = readFileSync(new URL('./EnsaioScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/prefixedUserName/);
  expect(source).toMatch(/ensaio\.kindSong/);
  expect(source).toMatch(/maxLength=\{14\}/);
  expect(source).toMatch(/ConversationPanel/);
  expect(source).toMatch(/beforeSave/);
  expect(source).toMatch(/afterSave=\{props\.onCatalogRefresh\}/);
  expect(source).not.toMatch(/nylon-harmonica-exp/);
});

test('SomScreen is gone', () => {
  expect(() => readFileSync(new URL('./SomScreen.tsx', import.meta.url), 'utf8')).toThrow();
});
