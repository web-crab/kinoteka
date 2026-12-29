import { expect, it } from 'vitest';
import { kinopoiskKeyOf, setKinopoiskKey } from './kinopoisk';
import type { Catalog } from './types';

it('the key is a field of the catalog; an empty one takes it away', () => {
  const c: Catalog = { items: [], tags: [] };
  setKinopoiskKey(' 8c-key ')(c);
  expect(c).toEqual({ items: [], tags: [], kinopoisk: '8c-key' });
  expect(kinopoiskKeyOf(c)).toBe('8c-key');
  setKinopoiskKey('  ')(c);
  expect(c).toEqual({ items: [], tags: [] });
  expect(kinopoiskKeyOf(c)).toBe('');
  expect(kinopoiskKeyOf({ items: [], tags: [], kinopoisk: 7 })).toBe('');
});
