import { expect, test } from 'vitest';
import { packTitles } from './codec';
import { toAward } from '../domain/awards';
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
  v: 3,
  date: '2026-12-01',
  titles: {
    movie: packTitles([
      { id: 603, score10: 87, genres: ['Action', 'Sci-Fi'], runtime: 136 },
      { id: 550, score10: 88, genres: ['Drama'], runtime: 139 },
    ]),
    tv: packTitles([
      {
        id: 94605,
        score10: 90,
        genres: ['Action', 'Adventure', 'Animation'],
        imdb: 11126994,
        ended: null,
        seasons: 2,
        episodes: 18,
      },
    ]),
  },
  oscars: { '603': [4, 4], '550': [0, 1] },
  tops: {
    film: [entry(278, 'Побег из Шоушенка')],
    series: [entry(1396, 'Во все тяжкие')],
    cartoon: [entry(129, 'Унесённые призраками')],
    animseries: [entry(94605, 'Аркейн')],
    all: [
      ['animseries', 0],
      ['film', 0],
      ['series', 0],
    ],
  },
};

const film = (tmdb: number) => ({ media: 'movie' as const, tmdb });
const series = (tmdb: number) => ({ media: 'tv' as const, tmdb });

test("a title by the TMDB id any list gives, at once: a film's score, genres, minutes", () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.title(film(603))).toEqual({
    id: 603,
    score10: 87,
    genres: ['Action', 'Sci-Fi'],
    runtime: 136,
  });
  expect(memory.title(film(1))).toBeNull();
});

test('a series: its score and genres, the year it ended (null running), seasons, IMDb number', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.title(series(94605))).toEqual({
    id: 94605,
    score10: 90,
    genres: ['Action', 'Adventure', 'Animation'],
    imdb: 11126994,
    ended: null,
    seasons: 2,
    episodes: 18,
  });
  // TMDB нумерует фильмы и сериалы отдельно: сериал 603 — другая запись.
  expect(memory.title(series(603))).toBeNull();
});

test('the Oscars with their categories, as the other prizes', () => {
  const memory = readMemory({
    ...structuredClone(FILE),
    oscars: { cats: ['Звук', 'Монтаж'], titles: { m603: [[0, 1], [0]] } },
  })!;
  expect(memory.awards(film(603))).toEqual([
    {
      ...toAward('oscar', true, 2),
      categories: ['Звук', 'Монтаж'],
    },
  ]);
  expect(memory.awards(film(550))).toEqual([]);
});

test('a file from before the categories: the Oscars by number alone', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.awards(film(603))).toEqual([toAward('oscar', true, 4)]);
  expect(memory.awards(film(550))).toEqual([toAward('oscar', false, 1)]);
  expect(memory.awards(film(278))).toEqual([]);
  expect(memory.awards(series(603))).toEqual([]);
});

test('the Golden Globes after the Oscars, with their categories; films and series apart', () => {
  const memory = readMemory({
    ...structuredClone(FILE),
    globes: {
      cats: ['Песня', 'Музыка'],
      titles: { m603: [[1], [0, 0]], t94605: [[], [0]] },
    },
  })!;
  expect(memory.awards(film(603))).toEqual([
    toAward('oscar', true, 4),
    {
      ...toAward('globe', true, 1),
      categories: ['Музыка'],
    },
  ]);
  expect(memory.awards(series(94605))).toMatchObject([
    { ...toAward('globe', false, 1), categories: ['Песня'] },
  ]);
});

test("a series' Emmys stand between the Oscars and the Globes; an older file has none", () => {
  const prize = { cats: ['Грим'], titles: { t94605: [[0], [0]] } };
  const memory = readMemory({
    ...structuredClone(FILE),
    emmys: prize,
    globes: prize,
  })!;
  expect(memory.awards(series(94605))).toMatchObject([
    {
      ...toAward('emmy', true, 1),
      categories: ['Грим'],
    },
    toAward('globe', true, 1),
  ]);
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

test('«Всё»: the places of the four tops, the best first, as their records', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.tops.all.map((i) => i.id)).toEqual([
    'tv:94605',
    'movie:278',
    'tv:1396',
  ]);
  expect(memory.tops.all[1]).toBe(memory.tops.film[0]);
  // Места, которого в файле нет, нет и в ответе.
  const odd = structuredClone(FILE);
  odd.tops.all = [
    ['film', 5],
    ['film', 0],
  ];
  expect(readMemory(odd)!.tops.all.map((i) => i.id)).toEqual(['movie:278']);
});

test('a place in a top by the whole id: the first is 1, outside the top null', () => {
  const memory = readMemory(structuredClone(FILE))!;
  expect(memory.place('film', { id: 'movie:278' })).toBe(1);
  expect(memory.place('all', { id: 'movie:278' })).toBe(2);
  expect(memory.place('all', { id: 'tv:94605' })).toBe(1);
  // TMDB нумерует фильмы и сериалы отдельно; мультфильма среди фильмов нет.
  expect(memory.place('film', { id: 'tv:278' })).toBeNull();
  expect(memory.place('film', { id: 'movie:129' })).toBeNull();
  expect(memory.place('cartoon', { id: 'movie:129' })).toBe(1);
});

test('a file of another shape is no memory', () => {
  expect(readMemory(null)).toBeNull();
  expect(readMemory({})).toBeNull();
  // Прежние файлы: оценки по номеру IMDb (1), одни оценки по номеру TMDB (2).
  expect(readMemory({ ...FILE, v: 1 })).toBeNull();
  expect(readMemory({ ...FILE, v: 2 })).toBeNull();
  expect(readMemory({ ...FILE, titles: { ids: '', scores: '' } })).toBeNull();
  expect(
    readMemory({
      ...FILE,
      titles: { movie: { ids: '', scores: '' }, tv: FILE.titles.tv },
    }),
  ).toBeNull();
  expect(readMemory({ ...FILE, tops: { film: [] } })).toBeNull();
  const four: Record<string, unknown> = { ...FILE.tops };
  delete four.all;
  expect(readMemory({ ...FILE, tops: four })).toBeNull();
});

test("a person's prizes by the IMDb id: wins first, the Oscar before the others, the newer first", () => {
  const memory = readMemory({
    ...structuredClone(FILE),
    oscars: {
      cats: ['Почётная награда', 'Режиссёр'],
      titles: {},
      people: { 401: '1-2000m603 0+1990' },
    },
    emmys: {
      cats: ['Мужская роль'],
      titles: {},
      people: { 401: '0+1993 0+1997t1399' },
    },
  })!;
  expect(memory.personAwards('nm0000401')).toEqual([
    {
      name: 'oscar',
      won: true,
      year: 1990,
      category: 'Почётная награда',
      work: null,
    },
    {
      name: 'emmy',
      won: true,
      year: 1997,
      category: 'Мужская роль',
      work: { media: 'tv', tmdb: 1399 },
    },
    {
      name: 'emmy',
      won: true,
      year: 1993,
      category: 'Мужская роль',
      work: null,
    },
    {
      name: 'oscar',
      won: false,
      year: 2000,
      category: 'Режиссёр',
      work: { media: 'movie', tmdb: 603 },
    },
  ]);
  expect(memory.personAwards('nm0000402')).toEqual([]);
  // Файл, собранный до людей.
  expect(readMemory(structuredClone(FILE))!.personAwards('nm0000401')).toEqual(
    [],
  );
});

test("a person's laurels by the TMDB number a card knows; a file from before it has none", () => {
  const file: MemoryFile = {
    ...structuredClone(FILE),
    oscars: { cats: ['Режиссёр'], titles: {}, people: { 401: '0+1990' } },
    globes: {
      cats: ['Режиссёр'],
      titles: {},
      people: { 401: '0+1991 0-1992', 206: '0-1995 0-1996' },
    },
  };
  // В файле номера TMDB в порядке премий, а не по возрастанию.
  const memory = readMemory({ ...file, people: { 6384: 206, 2975: 401 } })!;
  expect(memory.personLaurels(2975)).toMatchObject({
    won: true,
    count: 2,
    text: 'Оскар 1, Золотой глобус 1',
  });
  // Ничего не выиграно — номинации.
  expect(memory.personLaurels(6384)).toMatchObject({ won: false, count: 2 });
  expect(memory.personLaurels(401)).toBeNull();
  expect(readMemory(file)!.personLaurels(2975)).toBeNull();
});
