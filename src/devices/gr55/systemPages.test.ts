import { expect, test } from 'vitest';
import { t } from '../../copy';
import { buildSystemPages } from './systemPages';

test('Instrumento pages cover common, pedals, and ten GK sets', () => {
  const pages = buildSystemPages(t);
  expect(pages.map((page) => page.id)).toEqual([
    'common',
    'pedals',
    'gk-1',
    'gk-2',
    'gk-3',
    'gk-4',
    'gk-5',
    'gk-6',
    'gk-7',
    'gk-8',
    'gk-9',
    'gk-10',
  ]);
  expect(pages[0]?.sections[0]?.keys).toContain('gkSetSelect');
});