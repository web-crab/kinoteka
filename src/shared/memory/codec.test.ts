import { expect, test } from 'vitest';
import {
  GENRES,
  imdbNumber,
  packTitles,
  readRow,
  unpackTitles,
  type TitleRow,
} from './codec';

const FILMS: TitleRow[] = [
  { id: 603, score10: 87, genres: ['Action', 'Sci-Fi'], runtime: 136 },
  { id: 13, score10: 88, genres: ['Drama', 'Romance'], runtime: 142 },
  { id: 1, score10: 10, genres: [], runtime: 0 },
  { id: 2, score10: 100, genres: ['Western'], runtime: 873 },
];

const SERIES: TitleRow[] = [
  {
    id: 1399,
    score10: 92,
    genres: ['Action', 'Adventure', 'Drama'],
    imdb: 944947,
    ended: 2019,
    seasons: 8,
    episodes: 73,
  },
  // Runs still: no year it ended.
  {
    id: 94605,
    score10: 90,
    genres: ['Action', 'Adventure', 'Animation'],
    imdb: 11126994,
    ended: null,
    seasons: 2,
    episodes: 18,
  },
];

test('films survive packing: the score at the edges of the scale, genres, minutes', () => {
  const table = unpackTitles(packTitles(FILMS));
  for (const row of FILMS) expect(readRow(table, row.id)).toEqual(row);
  expect(readRow(table, 404)).toBeNull();
});

test('series survive packing: the IMDb id, the year it ended or none, seasons and episodes', () => {
  const table = unpackTitles(packTitles(SERIES));
  for (const row of SERIES) expect(readRow(table, row.id)).toEqual(row);
});

test('small: a sign of score a title, a letter a genre; nothing JSON has to escape', () => {
  const packed = packTitles(FILMS);
  expect(packed.scores).toHaveLength(FILMS.length);
  // In the ids' order: 1, 2, 13, 603.
  expect(packed.genres).toBe(',B,iu,av');
  expect(Object.values(packed).join('')).not.toMatch(/["\\]/);
  // A film has no series' columns.
  expect(Object.keys(packed).sort()).toEqual([
    'genres',
    'ids',
    'runtime',
    'scores',
  ]);
});

test('a genre IMDb adds later is left out, the rest kept in their order', () => {
  const table = unpackTitles(
    packTitles([
      { id: 5, score10: 70, genres: ['Comedy', 'Cyberpunk', 'Action'] },
    ]),
  );
  expect(readRow(table, 5)!.genres).toEqual(['Action', 'Comedy']);
});

test("IMDb's genres in alphabetical order, as the datasets give them", () => {
  expect([...GENRES]).toEqual([...GENRES].sort());
  expect(GENRES).toContain('Sci-Fi');
});

test('no titles, empty strings', () => {
  const packed = packTitles([]);
  expect(packed).toEqual({ ids: '', scores: '', genres: '' });
  expect(readRow(unpackTitles(packed), 1)).toBeNull();
});

test('an IMDb id as a number: leading zeros and eight digits alike', () => {
  expect(imdbNumber('tt0068646')).toBe(68646);
  expect(imdbNumber('tt11126994')).toBe(11126994);
  expect(imdbNumber('nm0000401')).toBeNull();
  expect(imdbNumber('tt')).toBeNull();
  expect(imdbNumber('')).toBeNull();
  expect(imdbNumber(undefined)).toBeNull();
});
