import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('proposal card confirms inside the conversation', () => {
  const source = readFileSync(new URL('./ConversationPanel.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/confirm/);
  expect(source).toMatch(/cancel/);
  expect(source).toMatch(/applyCatalogChanges/);
});

test('Palco does not import the conversation panel', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).not.toMatch(/ConversationPanel/);
});
