import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('proposal card confirms inside the conversation', () => {
  const source = readFileSync(new URL('./ConversationPanel.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/confirm/);
  expect(source).toMatch(/cancel/);
  expect(source).toMatch(/applyCatalogChanges/);
});

test('successful AI save refreshes the USER catalog', () => {
  const source = readFileSync(new URL('./ConversationPanel.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/afterSave\?: \(\) => void/);
  expect(source).toMatch(
    /const saved = await props\.session\.save\(proposal\.saveSlot\);[\s\S]*if \(!saved\.ok\) \{[\s\S]*return;[\s\S]*\}[\s\S]*props\.afterSave\?\.\(\)/,
  );
});

test('Show does not import the conversation panel', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).not.toMatch(/ConversationPanel/);
});
