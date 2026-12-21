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
      short: '1999, 2 ч 16 мин',
      genreLine: 'Боевик, фантастика',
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

  it('a series: its years, seasons and episodes, short on a narrow card; its IMDb id for the Emmys', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, 2 сезона, 18 серий',
      short: '2021–2024, 2 сез., 18 сер.',
      genreLine: 'Боевик, приключения',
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
      short: '1999',
      genreLine: '',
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

it("withEmmy: a series' Emmys; the memory's Oscars stay; no answer, the same card", () => {
  const emmy = toAward('emmy', true, 8);
  const arcane = toCard(ARCANE, memory);
  expect(withEmmy(arcane, emmy).award).toBe(emmy);
  expect(withEmmy(arcane, null)).toBe(arcane);
  expect(withEmmy(toCard(MATRIX, memory), emmy).award?.name).toBe('oscar');
});
