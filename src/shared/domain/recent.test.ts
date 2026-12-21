import { expect, it } from 'vitest';
import {
  addTitle,
  EMPTY_RECENT,
  forgetQueries,
  forgetQuery,
  queriesOf,
  readRecent,
  rememberQuery,
} from './recent';
import type { Catalog, Item, Recipe } from './types';

const matrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '/m.jpg',
  overview: 'текст',
  status: 'liked',
  tags: ['x'],
  rating: 8.2,
  added: '2026-01-01',
  updated: '2026-01-02',
};

const snapshotOfMatrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '/m.jpg',
};

const empty = (): Catalog => ({ items: [], tags: [] });
const after = (c: Catalog, ...recipes: Recipe[]) => {
  for (const r of recipes) r(c);
  return c;
};

it('queriesOf: a data file without the field, or with garbage in it, has no queries', () => {
  expect(queriesOf(empty())).toEqual([]);
  expect(queriesOf({ ...empty(), searches: 'x' })).toEqual([]);
  expect(queriesOf({ ...empty(), searches: ['a', 2, ' ', null, 'b'] })).toEqual(
    ['a', 'b'],
  );
});

it('rememberQuery trims, puts the newest first and keeps eight', () => {
  const c = after(
    empty(),
    ...['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', ' a9 '].map(
      rememberQuery,
    ),
  );
  expect(c.searches).toEqual(['a9', 'a8', 'a7', 'a6', 'a5', 'a4', 'a3', 'a2']);
});

it('rememberQuery ignores a blank query and leaves the rest of the file as it is', () => {
  const c = after({ ...empty(), other: 1 }, rememberQuery('   '));
  expect(c).toEqual({ items: [], tags: [], other: 1 });
});

it('rememberQuery raises a repeat, ignoring case and ё, in its newest spelling', () => {
  const c = after(empty(), ...['Ёлки', 'нолан', 'елки'].map(rememberQuery));
  expect(queriesOf(c)).toEqual(['елки', 'нолан']);
});

it('rememberQuery on a file another device spoiled starts the list anew', () => {
  const c = after({ ...empty(), searches: { a: 1 } }, rememberQuery('нолан'));
  expect(c.searches).toEqual(['нолан']);
});

it('forgetQuery removes only that query; forgetQueries all of them', () => {
  const c = after(empty(), rememberQuery('нолан'), rememberQuery('матрица'));
  expect(queriesOf(after(c, forgetQuery('нолан')))).toEqual(['матрица']);
  expect(queriesOf(after(c, forgetQueries()))).toEqual([]);
});

it('addTitle keeps a card snapshot without status, tags, rating or dates', () => {
  expect(addTitle(EMPTY_RECENT, matrix).titles).toEqual([snapshotOfMatrix]);
});

it('addTitle raises a repeat by id and keeps ten', () => {
  const at = (n: number): Item => ({ ...matrix, id: `movie:${n}`, tmdb: n });
  let r = EMPTY_RECENT;
  for (let n = 1; n <= 11; n++) r = addTitle(r, at(n));
  expect(r.titles.map((t) => t.tmdb)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  r = addTitle(r, at(3));
  expect(r.titles.map((t) => t.tmdb)).toEqual([3, 11, 10, 9, 8, 7, 6, 5, 4, 2]);
});

it('readRecent turns garbage into an empty history, clips a long list and drops the queries an older site kept here', () => {
  expect(readRecent(null)).toEqual(EMPTY_RECENT);
  expect(readRecent([1, 2])).toEqual(EMPTY_RECENT);
  expect(readRecent({ queries: 'x', titles: {} })).toEqual(EMPTY_RECENT);
  const raw = {
    queries: ['a', 2, '', 'b', 'c', 'd', 'e', 'f', 'g'],
    titles: [
      { id: 'movie:1' },
      { ...matrix },
      { ...snapshotOfMatrix, id: 'movie:2', kind: 'opera' },
      'x',
    ],
  };
  expect(readRecent(raw)).toEqual({ titles: [snapshotOfMatrix] });
  const many = Array.from({ length: 12 }, (_, n) => ({
    ...snapshotOfMatrix,
    id: `movie:${n}`,
  }));
  expect(readRecent({ titles: many }).titles).toHaveLength(10);
});
