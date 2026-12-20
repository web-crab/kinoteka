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
  ratings: packRatings([
    [133093, 87, 2_200_000],
    [11126994, 90, 350_000],
  ]),
  oscars: { '133093': [4, 4], '137523': [0, 1] },
  tops: {
    film: [entry(278, 'Побег из Шоушенка')],
    series: [entry(1396, 'Во все тяжкие')],
    cartoon: [entry(129, 'Унесённые призраками')],
    animseries: [entry(94605, 'Аркейн')],
  },
};

test('the IMDb score by the id TMDB gives', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.date).toBe('2026-12-01');
  expect(memory.rating('tt0133093')).toBe(8.7);
  expect(memory.rating('tt11126994')).toBe(9);
  expect(memory.rating('tt0000001')).toBeNull();
  expect(memory.rating(undefined)).toBeNull();
});

test('how many voted on IMDb, near enough to sort by', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.votes('tt0133093')).toBeGreaterThan(2_000_000);
  expect(memory.votes('tt11126994')).toBeLessThan(400_000);
  expect(memory.votes('tt0000001')).toBeNull();
  expect(memory.votes(undefined)).toBeNull();
});

test('the Oscars: the wins, else the nominations', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.oscar('tt0133093')).toEqual({
    name: 'oscar',
    won: true,
    count: 4,
  });
  expect(memory.oscar('tt0137523')).toEqual({
    name: 'oscar',
    won: false,
    count: 1,
  });
  expect(memory.oscar('tt0111161')).toBeNull();
  expect(memory.oscar(undefined)).toBeNull();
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
  // The first file, without the votes.
  expect(readMemory({ ...FILE, v: 1 })).toBeNull();
  expect(readMemory({ ...FILE, ratings: { ids: 1 } })).toBeNull();
  expect(
    readMemory({ ...FILE, ratings: { ids: '', scores: '' } }),
  ).toBeNull();
  expect(readMemory({ ...FILE, tops: { film: [] } })).toBeNull();
});
