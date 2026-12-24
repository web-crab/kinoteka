import { describe, expect, it } from 'vitest';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { readMemory } from '../memory/memory';
import { toAward, toAwards } from './awards';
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
      genreLine: 'Фантастика',
      years: '1999',
      genres: 'фантастика, боевик',
      rating: 8.7,
      top: 118,
      topKind: 'film',
      awards: toAwards([toAward('oscar', true, 4)]),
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
        age: null,
      },
    });
  });

  it('a series: its years, seasons and episodes short on the card, in words for the window; its IMDb id for the Emmys', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, 18 серий',
      genreLine: 'Приключения',
      years: '2021–2024',
      genres: 'приключения, боевик',
      top: 3,
      awards: null,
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
      awards: null,
      more: '',
    };
    expect(toCard(item(55931), memory)).toMatchObject({
      rating: null,
      ...none,
    });
    expect(toCard(MATRIX, null)).toMatchObject({ rating: undefined, ...none });
  });
});

it("a series' minutes are an episode's: the filters read them, the card never shows them as its length", () => {
  const shown = (card: { line: string; more: string }) => card.line + card.more;
  // «Во все тяжкие» of the fixtures: 45 minutes an episode.
  const series = item(1396, { media: 'tv', kind: 'series', year: '2008' });
  const card = toCard(series, memory);
  expect(card.facts).toMatchObject({ runtime: 45, seasons: 5, episodes: 62 });
  expect(shown(card)).not.toContain('мин');
  // The seasons unknown: still no minutes in their place.
  const bare = toCard(series, {
    ...memory,
    title: () => ({ id: 1, score10: 80, genres: [], runtime: 45, ended: null }),
  });
  expect(bare.facts.runtime).toBe(45);
  expect(shown(bare)).not.toContain('мин');
});

it('the age a title is for is the memory`s: the animated ones have it, the little ones` is 0', () => {
  const cartoon = item(129, { kind: 'cartoon', year: '2001' });
  const aged = (age?: number) => ({
    ...memory,
    title: () => ({ id: 129, score10: 86, genres: ['Animation'], age }),
  });
  expect(toCard(cartoon, aged(12)).facts.age).toBe(12);
  expect(toCard(cartoon, aged(0)).facts.age).toBe(0);
  expect(toCard(cartoon, aged()).facts.age).toBeNull();
  expect(toCard(cartoon, null).facts.age).toBeNull();
});

it("withEmmy: a series' Emmys with the memory's prizes; no awards while OMDb is asked; none, the same card", () => {
  const emmy = toAward('emmy', true, 8);
  const globe = toAward('globe', true, 2);
  const arcane = toCard(ARCANE, memory);
  const prized = { ...arcane, awards: toAwards([globe]) };
  expect(withEmmy(arcane, emmy).awards).toEqual(toAwards([emmy]));
  expect(withEmmy(prized, emmy).awards).toEqual(toAwards([emmy, globe]));
  expect(withEmmy(prized, undefined).awards).toBeNull();
  expect(withEmmy(prized, null)).toBe(prized);
});
