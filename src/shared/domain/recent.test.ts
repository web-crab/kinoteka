import { expect, it } from 'vitest';
import {
  addQuery,
  addTitle,
  EMPTY_RECENT,
  readRecent,
  removeQuery,
} from './recent';
import type { Item } from './types';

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
  overview: '',
};

it('addQuery trims, puts the newest first and keeps six', () => {
  let r = EMPTY_RECENT;
  for (const q of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', ' a7 '])
    r = addQuery(r, q);
  expect(r.queries).toEqual(['a7', 'a6', 'a5', 'a4', 'a3', 'a2']);
});

it('addQuery ignores a blank query', () => {
  expect(addQuery(EMPTY_RECENT, '   ')).toBe(EMPTY_RECENT);
});

it('addQuery raises a repeat, ignoring case and ё, in its newest spelling', () => {
  const r = addQuery(addQuery(addQuery(EMPTY_RECENT, 'Ёлки'), 'нолан'), 'елки');
  expect(r.queries).toEqual(['елки', 'нолан']);
});

it('removeQuery removes only that query', () => {
  const r = addQuery(addQuery(EMPTY_RECENT, 'нолан'), 'матрица');
  expect(removeQuery(r, 'нолан').queries).toEqual(['матрица']);
});

it('addTitle keeps a card snapshot without status, tags, rating or dates', () => {
  expect(addTitle(EMPTY_RECENT, matrix).titles).toEqual([snapshotOfMatrix]);
});

it('addTitle raises a repeat by id and keeps five', () => {
  const at = (n: number): Item => ({ ...matrix, id: `movie:${n}`, tmdb: n });
  let r = EMPTY_RECENT;
  for (const n of [1, 2, 3, 4, 5, 6]) r = addTitle(r, at(n));
  expect(r.titles.map((t) => t.tmdb)).toEqual([6, 5, 4, 3, 2]);
  r = addTitle(r, at(3));
  expect(r.titles.map((t) => t.tmdb)).toEqual([3, 6, 5, 4, 2]);
});

it('readRecent turns garbage into an empty history and clips long lists', () => {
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
  expect(readRecent(raw)).toEqual({
    queries: ['a', 'b', 'c', 'd', 'e', 'f'],
    titles: [snapshotOfMatrix],
  });
});
