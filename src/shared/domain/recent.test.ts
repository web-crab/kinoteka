import { expect, it } from 'vitest';
import { addTitle, EMPTY_RECENT, readRecent } from './recent';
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
};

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
