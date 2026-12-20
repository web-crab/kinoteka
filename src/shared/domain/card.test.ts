import { describe, expect, it } from 'vitest';
import { packTitles } from '../memory/codec';
import { readMemory, type MemoryFile } from '../memory/memory';
import { toCard, withEmmy } from './card';
import type { Item } from './types';

const entry = (tmdb: number, title: string) => ({
  imdb: `tt${tmdb}`,
  tmdb,
  title,
  orig: '',
  year: '1999',
  poster: '',
});

const FILE: MemoryFile = {
  v: 3,
  date: '2026-12-01',
  titles: {
    movie: packTitles([
      { id: 603, score10: 87, genres: ['Action', 'Sci-Fi'], runtime: 136 },
      { id: 550, score10: 88, genres: ['Drama'], runtime: 139 },
      { id: 129, score10: 86, genres: ['Adventure', 'Animation', 'Family'] },
    ]),
    tv: packTitles([
      {
        id: 94605,
        score10: 90,
        genres: ['Action', 'Adventure', 'Animation'],
        imdb: 11126994,
        ended: 2024,
        seasons: 2,
        episodes: 18,
      },
      {
        id: 1396,
        score10: 95,
        genres: ['Crime', 'Drama', 'Thriller'],
        imdb: 903747,
        ended: null,
        seasons: 5,
      },
    ]),
  },
  oscars: { '603': [4, 4], '550': [0, 1] },
  tops: {
    film: [entry(278, 'Побег из Шоушенка'), entry(603, 'Матрица')],
    series: [entry(1396, 'Во все тяжкие')],
    cartoon: [entry(129, 'Унесённые призраками')],
    animseries: [entry(94605, 'Аркейн')],
    all: [
      ['series', 0],
      ['film', 0],
      ['animseries', 0],
      ['film', 1],
    ],
  },
};

const memory = readMemory(structuredClone(FILE))!;

const item = (over: Partial<Item> & Pick<Item, 'tmdb'>): Item => ({
  id: `${over.media ?? 'movie'}:${over.tmdb}`,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '/m.jpg',
  overview: '',
  ...over,
});

const MATRIX = item({ tmdb: 603 });
const ARCANE = item({
  tmdb: 94605,
  media: 'tv',
  kind: 'animseries',
  title: 'Аркейн',
  year: '2021',
});

describe('toCard', () => {
  it('a film: its title, the line, the score, the top of its type, the Oscars, its minutes', () => {
    expect(toCard(MATRIX, memory)).toEqual({
      item: MATRIX,
      title: 'Матрица',
      line: '1999, боевик, фантастика',
      rating: 8.7,
      top: 2,
      award: {
        name: 'oscar',
        won: true,
        count: 4,
        text: '4 «Оскара»',
      },
      more: '2 ч 16 мин',
      status: undefined,
      imdb: '',
    });
  });

  it('a series: its years in the line, its seasons, its IMDb id for the Emmys; no award yet', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, боевик, приключения',
      rating: 9,
      top: 1,
      award: null,
      more: '2 сезона, 18 серий',
      imdb: 'tt11126994',
    });
    const running = toCard(
      item({ tmdb: 1396, media: 'tv', kind: 'series', year: '2008' }),
      memory,
    );
    expect(running).toMatchObject({
      line: '2008–…, криминал, драма',
      more: '5 сезонов',
      imdb: 'tt0903747',
    });
  });

  it('nominations alone: no medal, the text says so', () => {
    expect(toCard(item({ tmdb: 550 }), memory).award).toEqual({
      name: 'oscar',
      won: false,
      count: 1,
      text: '1 номинация на «Оскар»',
    });
  });

  it('a top of the list in place of its type: «Всё» numbers its own', () => {
    expect(toCard(MATRIX, memory, { top: 'all' }).top).toBe(4);
    expect(toCard(ARCANE, memory, { top: 'all' }).top).toBe(3);
    // Asked as a film, a cartoon is in no top of films.
    expect(toCard(item({ tmdb: 129, kind: 'cartoon' }), memory).top).toBe(1);
    expect(toCard(item({ tmdb: 129 }), memory).top).toBeNull();
  });

  it('a title the memory does not hold: «—» (null), the year alone, nothing more', () => {
    const odd = item({ tmdb: 55931, kind: 'cartoon', year: '2008' });
    expect(toCard(odd, memory)).toMatchObject({
      line: '2008',
      rating: null,
      top: null,
      award: null,
      more: '',
      imdb: '',
    });
  });

  it('no memory: no score at all (undefined), the year alone', () => {
    expect(toCard(MATRIX, null)).toEqual({
      item: MATRIX,
      title: 'Матрица',
      line: '1999',
      rating: undefined,
      top: null,
      award: null,
      more: '',
      status: undefined,
      imdb: '',
    });
  });

  it('its list in the catalog, when the list shows it', () => {
    expect(toCard(MATRIX, memory, { status: 'liked' }).status).toBe('liked');
  });
});

describe('withEmmy', () => {
  it("a series' Emmys from OMDb, with their text", () => {
    const card = toCard(ARCANE, memory);
    expect(withEmmy(card, { name: 'emmy', won: true, count: 8 }).award).toEqual(
      { name: 'emmy', won: true, count: 8, text: '8 «Эмми»' },
    );
  });

  it('no answer yet, or none: the card as it was', () => {
    const card = toCard(ARCANE, memory);
    expect(withEmmy(card, null)).toBe(card);
  });

  it("the memory's Oscars stay", () => {
    const card = toCard(MATRIX, memory);
    expect(
      withEmmy(card, { name: 'emmy', won: true, count: 1 }).award,
    ).toMatchObject({ name: 'oscar', count: 4 });
  });
});
