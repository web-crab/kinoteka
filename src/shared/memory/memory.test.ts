import { expect, test } from 'vitest';
import { packRatings } from './codec';
import { readMemory, type MemoryFile } from './memory';

const entry = (tmdb: number, title: string) => ({
  imdb: `tt${tmdb}`,
  tmdb,
  title,
  orig: `${title} (orig)`,
  year: '1994',
  poster: `/${tmdb}.jpg`,
});

const FILE: MemoryFile = {
  v: 2,
  date: '2026-12-01',
  ratings: {
    movie: packRatings([
      [603, 87],
      [550, 88],
    ]),
    tv: packRatings([[94605, 90]]),
  },
  oscars: { '603': [4, 4], '550': [0, 1] },
  tops: {
    film: [entry(278, 'Побег из Шоушенка')],
    series: [entry(1396, 'Во все тяжкие')],
    cartoon: [entry(129, 'Унесённые призраками')],
    animseries: [entry(94605, 'Аркейн')],
  },
};

const film = (tmdb: number) => ({ media: 'movie' as const, tmdb });
const series = (tmdb: number) => ({ media: 'tv' as const, tmdb });

test("IMDb's score by the TMDB id any list gives: films and series apart", () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.date).toBe('2026-12-01');
  expect(memory.rating(film(603))).toBe(8.7);
  expect(memory.rating(series(94605))).toBe(9);
  // TMDB numbers films and series apart: series 603 is another title.
  expect(memory.rating(series(603))).toBeNull();
  expect(memory.rating(film(1))).toBeNull();
});

test('the Oscars of a film: the wins, else the nominations', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.oscar(film(603))).toEqual({
    name: 'oscar',
    won: true,
    count: 4,
  });
  expect(memory.oscar(film(550))).toEqual({
    name: 'oscar',
    won: false,
    count: 1,
  });
  expect(memory.oscar(film(278))).toBeNull();
  expect(memory.oscar(series(603))).toBeNull();
});

test('a top holds catalog records of its type', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.tops.film[0]).toEqual({
    id: 'movie:278',
    tmdb: 278,
    media: 'movie',
    kind: 'film',
    title: 'Побег из Шоушенка',
    orig: 'Побег из Шоушенка (orig)',
    year: '1994',
    poster: '/278.jpg',
    overview: '',
  });
  expect(memory.tops.series[0]).toMatchObject({
    id: 'tv:1396',
    kind: 'series',
  });
  expect(memory.tops.cartoon[0]).toMatchObject({
    id: 'movie:129',
    kind: 'cartoon',
  });
  expect(memory.tops.animseries[0]).toMatchObject({
    id: 'tv:94605',
    kind: 'animseries',
  });
});

test('a file of another shape is no memory', () => {
  expect(readMemory(null)).toBeNull();
  expect(readMemory({})).toBeNull();
  // The first file: the scores by IMDb id.
  expect(readMemory({ ...FILE, v: 1 })).toBeNull();
  expect(readMemory({ ...FILE, ratings: { ids: '', scores: '' } })).toBeNull();
  expect(
    readMemory({
      ...FILE,
      ratings: { movie: { ids: 1 }, tv: FILE.ratings.tv },
    }),
  ).toBeNull();
  expect(readMemory({ ...FILE, tops: { film: [] } })).toBeNull();
});
