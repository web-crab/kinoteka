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

test('the age a title is for survives packing: 0 is an age, no age is none', () => {
  const rows: TitleRow[] = [
    { id: 12, score10: 82, genres: ['Animation'], runtime: 100, age: 0 },
    { id: 129, score10: 86, genres: ['Animation'], runtime: 125, age: 12 },
    { id: 603, score10: 87, genres: ['Action'], runtime: 136 },
    { id: 12477, score10: 85, genres: ['Animation'], runtime: 89, age: 18 },
  ];
  const packed = packTitles(rows);
  expect(packed.age).toBe('1,d,,j');
  const table = unpackTitles(packed);
  for (const row of rows) expect(readRow(table, row.id)).toEqual(row);
  // A file built before the ages has no such column, and its titles no age.
  expect(packTitles(FILMS).age).toBeUndefined();
  expect(
    readRow(unpackTitles(packTitles(FILMS)), FILMS[0]!.id),
  ).not.toHaveProperty('age');
});

/** Thousands of titles: ids a step of one to tens of thousands apart, every field varied. */
function many(series: boolean): TitleRow[] {
  const rows: TitleRow[] = [];
  let id = 0;
  for (let i = 0; i < 5000; i++) {
    id += i % 13 === 0 ? 40_000 + i : 1 + (i % 40);
    const row: TitleRow = {
      id,
      score10: 10 + (i % 91),
      genres: GENRES.filter((_, g) => ((i * 2654435761) >>> g) & 1).slice(0, 3),
    };
    if (series) {
      row.imdb = 100_000 + i * 2311;
      row.ended = i % 3 ? 1990 + (i % 36) : null;
      row.seasons = i % 7;
      row.episodes = (i * 17) % 400;
    } else {
      row.runtime = i % 5 ? 60 + (i % 200) : 0;
    }
    rows.push(row);
  }
  return rows;
}

test('thousands of titles: each found by its id, none before, between or after them', () => {
  for (const rows of [many(false), many(true)]) {
    const table = unpackTitles(packTitles(rows));
    for (const row of rows) expect(readRow(table, row.id)).toEqual(row);
    const ids = new Set(rows.map((r) => r.id));
    const absent = [
      0,
      rows.at(-1)!.id + 1,
      2 ** 31,
      ...rows.map((r) => r.id + 1),
    ];
    for (const id of absent.filter((a) => !ids.has(a))) {
      expect(readRow(table, id)).toBeNull();
    }
  }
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
