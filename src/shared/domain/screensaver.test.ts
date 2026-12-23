import { expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import { screensaverTitles, shuffled } from './screensaver';
import type { Item, Status } from './types';

const items = fix(structuredClone(fixture)).items;
const ids = (list: readonly Item[]) => list.map((i) => i.id);
const without = (...gone: Status[]) =>
  items.filter((i) => !gone.includes(i.status!));
const top: Item[] = [
  { ...items[0]!, id: 'movie:1', tmdb: 1, status: undefined },
];

it('«Напотом» alone while it has titles', () => {
  expect(ids(screensaverTitles(items, top))).toEqual([
    'movie:157336',
    'movie:129',
    'movie:4935',
  ]);
});

it('«Топчик» when «Напотом» is empty', () => {
  expect(ids(screensaverTitles(without('later'), top))).toEqual([
    'movie:603',
    'movie:550',
    'tv:94605',
  ]);
});

it('the top 250 when both are empty, whatever else the catalog holds', () => {
  expect(screensaverTitles(without('later', 'liked'), top)).toBe(top);
  expect(screensaverTitles([], [])).toEqual([]);
});

it('shuffles a copy by the given dice', () => {
  const list = [1, 2, 3, 4];
  expect(shuffled(list, () => 0)).toEqual([2, 3, 4, 1]);
  expect(list).toEqual([1, 2, 3, 4]);
  expect(shuffled(list).sort()).toEqual(list);
});
