import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Show has four bands and no Save or conversation', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/bandUserSlots/);
  expect(source).toMatch(/displaySoundName/);
  expect(source).toMatch(/show\.songs/);
  expect(source).toMatch(/show\.solos/);
  expect(source).toMatch(/show\.clear/);
  expect(source).toMatch(/show\.other/);
  expect(source).not.toMatch(/onSave/);
  expect(source).not.toMatch(/ConversationPanel/);
  expect(source).not.toMatch(/intention\.save/);
});

test('Show still offers guitar and effects mix', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/onEffectsOn/);
  expect(source).toMatch(/onGuitarOn/);
  expect(source).toMatch(/show\.effectsOn/);
  expect(source).toMatch(/show\.guitarOn/);
});
