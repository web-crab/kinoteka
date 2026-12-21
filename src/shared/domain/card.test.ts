import { describe, expect, it } from 'vitest';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { readMemory } from '../memory/memory';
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
  overview: '',
  ...over,
});

const MATRIX = item(603);
const ARCANE = item(94605, { media: 'tv', kind: 'animseries', year: '2021' });

describe('toCard', () => {
  it('a film: the line, the score, the top of its type, the Oscars with their text, its minutes', () => {
    expect(toCard(MATRIX, memory)).toEqual({
      item: MATRIX,
      line: '1999, боевик, фантастика',
      years: '1999',
      genres: 'боевик, фантастика',
      rating: 8.7,
      top: 118,
      award: { name: 'oscar', won: true, count: 4, text: '4 «Оскара»' },
      more: '2 ч 16 мин',
      status: undefined,
      imdb: '',
    });
  });

  it('a series: its years and seasons, its IMDb id for the Emmys', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, боевик, приключения',
      years: '2021–2024',
      genres: 'боевик, приключения',
      top: 3,
      award: null,
      more: '2 сезона, 18 серий',
      imdb: 'tt11126994',
    });
  });

  it('the top of the list in place of its type: «Всё» numbers its own', () => {
    const spirited = item(129, { kind: 'cartoon' });
    expect(toCard(spirited, memory).top).toBe(11);
    expect(toCard(spirited, memory, { top: 'all' }).top).toBe(43);
    // As a film, a cartoon is in no top of films.
    expect(toCard({ ...spirited, kind: 'film' }, memory).top).toBeNull();
  });

  it('a title the memory does not hold: «—» (null); no memory: no score at all', () => {
    const none = {
      line: '1999',
      years: '1999',
      genres: '',
      top: null,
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

it("withEmmy: a series' Emmys with their text; the memory's Oscars stay; no answer, the same card", () => {
  const emmy = { name: 'emmy', won: true, count: 8 } as const;
  const arcane = toCard(ARCANE, memory);
  expect(withEmmy(arcane, emmy).award).toEqual({ ...emmy, text: '8 «Эмми»' });
  expect(withEmmy(arcane, null)).toBe(arcane);
  expect(withEmmy(toCard(MATRIX, memory), emmy).award?.name).toBe('oscar');
});
