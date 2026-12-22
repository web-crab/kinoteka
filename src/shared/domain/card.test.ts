import { describe, expect, it } from 'vitest';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { readMemory } from '../memory/memory';
import { toAward } from './awards';
import { toCard, withEmmy } from './card';
import type { Item } from './types';

// The memory of the fake backend, as the app's tests see it.
const memory = readMemory(fakeMemoryFile())!;

const item = (tmdb: number, over: Partial<Item> = {}): Item => ({
  id: `${over.media ?? 'movie'}:${tmdb}`,
  tmdb,
  media: 'movie',
  kind: 'film',
  title: '',
  orig: '',
  year: '1999',
  poster: '',
  ...over,
});

const MATRIX = item(603);
const ARCANE = item(94605, { media: 'tv', kind: 'animseries', year: '2021' });

describe('toCard', () => {
  it('a film: its year and minutes, its genres, the score, the top of its type, the Oscars with their text', () => {
    expect(toCard(MATRIX, memory)).toEqual({
      item: MATRIX,
      line: '1999, 2 ч 16 мин',
      genreLine: 'Боевик, фантастика',
      years: '1999',
      genres: 'боевик, фантастика',
      rating: 8.7,
      top: 118,
      topKind: 'film',
      award: { name: 'oscar', won: true, count: 4, text: '4 «Оскара»' },
      more: '2 ч 16 мин',
      status: undefined,
      imdb: '',
      imdbKind: false,
      facts: {
        year: 1999,
        genres: ['Action', 'Sci-Fi'],
        runtime: 136,
        seasons: 0,
        episodes: 0,
        ended: undefined,
      },
    });
  });

  it('a series: its years, seasons and episodes short on the card, in words for the window; its IMDb id for the Emmys', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, 2 сез., 18 сер.',
      genreLine: 'Боевик, приключения',
      years: '2021–2024',
      genres: 'боевик, приключения',
      top: 3,
      award: null,
      more: '2 сезона, 18 серий',
      imdb: 'tt11126994',
    });
  });

  it("the top of the list in place of its type: «Всё» numbers its own; a top's record has IMDb's type", () => {
    const spirited = item(129, { kind: 'cartoon' });
    expect(toCard(spirited, memory)).toMatchObject({
      top: 11,
      topKind: 'cartoon',
      imdbKind: false,
    });
    expect(toCard(spirited, memory, { top: 'all' })).toMatchObject({
      top: 43,
      topKind: 'all',
      imdbKind: true,
    });
  });

  it("a type TMDB's genres gave other than IMDb's: the place in the other top of the same kind on TMDB", () => {
    // The record's type is TMDB's (genre 16), the tops' IMDb's (Animation): they may differ.
    expect(toCard(item(129, { kind: 'film' }), memory)).toMatchObject({
      top: 11,
      topKind: 'cartoon',
    });
    expect(toCard({ ...MATRIX, kind: 'cartoon' }, memory)).toMatchObject({
      top: 118,
      topKind: 'film',
    });
    expect(toCard({ ...ARCANE, kind: 'series' }, memory)).toMatchObject({
      top: 3,
      topKind: 'animseries',
    });
  });

  it('a title the memory does not hold: «—» (null); no memory: no score at all', () => {
    const none = {
      line: '1999',
      genreLine: '',
      years: '1999',
      genres: '',
      top: null,
      topKind: null,
      award: null,
      more: '',
    };
    expect(toCard(item(55931), memory)).toMatchObject({
      rating: null,
      ...none,
    });
    expect(toCard(MATRIX, null)).toMatchObject({ rating: undefined, ...none });
  });
});

it("withEmmy: a series' Emmys; the memory's Oscars stay; no answer, the same card", () => {
  const emmy = toAward('emmy', true, 8);
  const arcane = toCard(ARCANE, memory);
  expect(withEmmy(arcane, emmy).award).toBe(emmy);
  expect(withEmmy(arcane, null)).toBe(arcane);
  expect(withEmmy(toCard(MATRIX, memory), emmy).award?.name).toBe('oscar');
});
