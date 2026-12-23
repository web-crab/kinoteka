import { describe, expect, it } from 'vitest';
import { toAward } from './awards';
import type { Card, Facts } from './card';
import {
  chipGroups,
  countKinds,
  countRefined,
  isRefined,
  moodOf,
  NO_REFINE,
  readRefine,
  refineCards,
  sortCards,
  writeRefine,
  type Refine,
} from './refine';
import type { Item } from './types';

const film = (
  id: number,
  title: string,
  facts: Partial<Facts> = {},
  over: Partial<Card> = {},
): Card =>
  ({
    item: { id: `movie:${id}`, tmdb: id, media: 'movie', title } as Item,
    rating: null,
    top: null,
    award: null,
    facts: {
      year: null,
      genres: [],
      runtime: 0,
      seasons: 0,
      episodes: 0,
      ended: undefined,
      ...facts,
    },
    ...over,
  }) as Card;

const series = (
  id: number,
  title: string,
  facts: Partial<Facts> = {},
  over: Partial<Card> = {},
): Card => {
  const c = film(id, title, facts, over);
  return { ...c, item: { ...c.item, id: `tv:${id}`, media: 'tv' } };
};

const MATRIX = film(
  1,
  'Матрица',
  { year: 1999, genres: ['Action', 'Sci-Fi'], runtime: 136 },
  { rating: 8.7, top: 118, award: toAward('oscar', true, 4) },
);
const AMELIE = film(
  2,
  'Амели',
  { year: 2001, genres: ['Comedy', 'Romance'], runtime: 122 },
  { rating: 8.3, award: toAward('oscar', false, 5) },
);
const JAWS = film(
  3,
  'Челюсти',
  { year: 1975, genres: ['Adventure', 'Thriller'], runtime: 124 },
  { rating: 8.1 },
);
const SHORT = film(
  4,
  'Ёжик в тумане',
  { year: 1975, genres: ['Animation', 'Comedy'], runtime: 10 },
  { rating: 7.9 },
);
const UNKNOWN = film(5, 'Без сведений');
const ARCANE = series(
  6,
  'Аркейн',
  {
    year: 2021,
    genres: ['Animation', 'Action', 'Adventure'],
    seasons: 2,
    episodes: 18,
    ended: 2024,
  },
  { rating: 9.0, top: 12 },
);
const CHERNOBYL = series(
  7,
  'Чернобыль',
  {
    year: 2019,
    genres: ['Drama', 'History', 'Thriller'],
    seasons: 1,
    episodes: 5,
    ended: 2019,
  },
  { rating: 9.3, award: toAward('emmy', true, 10) },
);
const RUNNING = series(8, 'Идёт', { year: 2022, seasons: 3, episodes: 30 });

const ALL = [MATRIX, AMELIE, JAWS, SHORT, UNKNOWN, ARCANE, CHERNOBYL, RUNNING];
const names = (cards: readonly Card[]) => cards.map((c) => c.item.title);
const only = (r: Partial<Refine>) =>
  names(refineCards(ALL, { ...NO_REFINE, ...r }));

describe('the mood of genres', () => {
  it('lighter: more light genres than heavy ones; a comedy counts twice', () => {
    expect(moodOf(['Comedy', 'Romance'])).toBe('light');
    expect(moodOf(['Action', 'Sci-Fi'])).toBe('light');
    expect(moodOf(['Comedy', 'Drama'])).toBe('light');
  });

  it('heavier: as many heavy genres as light ones, or more', () => {
    expect(moodOf(['Crime', 'Drama'])).toBe('heavy');
    expect(moodOf(['Drama', 'Romance'])).toBe('heavy');
    expect(moodOf(['Action', 'Crime', 'Drama'])).toBe('heavy');
    expect(moodOf(['Comedy', 'Crime', 'Drama'])).toBe('heavy');
  });

  it('no known genre: no mood', () => {
    expect(moodOf([])).toBeNull();
    expect(moodOf(['News'])).toBeNull();
  });
});

describe('refineCards', () => {
  it('nothing chosen: the same list', () => {
    expect(refineCards(ALL, NO_REFINE)).toBe(ALL);
    expect(isRefined(NO_REFINE)).toBe(false);
    expect(countRefined(NO_REFINE)).toBe(0);
    expect(countRefined({ ...NO_REFINE, mood: 'light', top: true })).toBe(2);
  });

  it('a mood and a genre', () => {
    expect(only({ mood: 'light' })).toEqual([
      'Матрица',
      'Амели',
      'Ёжик в тумане',
      'Аркейн',
    ]);
    expect(only({ mood: 'heavy' })).toEqual(['Челюсти', 'Чернобыль']);
    expect(only({ genre: 'Comedy' })).toEqual(['Амели', 'Ёжик в тумане']);
    expect(only({ mood: 'heavy', genre: 'Comedy' })).toEqual([]);
  });

  it('years: before 1990, 1990–2014, 2015 and later; no year, none of them', () => {
    expect(only({ years: 'old' })).toEqual(['Челюсти', 'Ёжик в тумане']);
    expect(only({ years: 'mid' })).toEqual(['Матрица', 'Амели']);
    expect(only({ years: 'new' })).toEqual(['Аркейн', 'Чернобыль', 'Идёт']);
  });

  it('length: a film up to 1 h 45, up to 2 h 15, longer; a series of one season', () => {
    expect(only({ length: 'short' })).toEqual(['Ёжик в тумане']);
    expect(only({ length: 'mid' })).toEqual([
      'Амели',
      'Челюсти',
      'Ёжик в тумане',
    ]);
    expect(only({ length: 'long' })).toEqual(['Матрица']);
    expect(only({ length: 'season' })).toEqual(['Чернобыль']);
  });

  it('an award won, a place in a top, a series that has ended', () => {
    expect(only({ award: true })).toEqual(['Матрица', 'Чернобыль']);
    expect(only({ top: true })).toEqual(['Матрица', 'Аркейн']);
    expect(only({ ended: true })).toEqual(['Аркейн', 'Чернобыль']);
    expect(only({ top: true, ended: true })).toEqual(['Аркейн']);
  });
});

describe('countKinds', () => {
  it('counts every type and all of them', () => {
    const cards = [
      { ...MATRIX, item: { ...MATRIX.item, kind: 'film' } },
      { ...ARCANE, item: { ...ARCANE.item, kind: 'animseries' } },
    ] as Card[];
    expect(countKinds(cards)).toEqual({
      all: 2,
      film: 1,
      series: 0,
      cartoon: 0,
      animseries: 1,
    });
  });
});

describe('sortCards', () => {
  it('recent is the order they came in', () => {
    expect(sortCards(ALL, 'recent')).toBe(ALL);
  });

  it('the best first; no score last', () => {
    expect(names(sortCards(ALL, 'score')).slice(0, 3)).toEqual([
      'Чернобыль',
      'Аркейн',
      'Матрица',
    ]);
    expect(names(sortCards(ALL, 'score')).slice(-2)).toEqual([
      'Без сведений',
      'Идёт',
    ]);
  });

  it('the new first; no year last', () => {
    expect(names(sortCards(ALL, 'year'))).toEqual([
      'Идёт',
      'Аркейн',
      'Чернобыль',
      'Амели',
      'Матрица',
      'Челюсти',
      'Ёжик в тумане',
      'Без сведений',
    ]);
  });

  it('the short first: films by minutes, then series by episodes; unknown last', () => {
    expect(names(sortCards(ALL, 'length'))).toEqual([
      'Ёжик в тумане',
      'Амели',
      'Челюсти',
      'Матрица',
      'Чернобыль',
      'Аркейн',
      'Идёт',
      'Без сведений',
    ]);
  });
});

describe('chipGroups', () => {
  const group = (key: string, r: Refine = NO_REFINE) =>
    chipGroups(ALL, r).find((g) => g.key === key)!;
  const labels = (key: string, r?: Refine) =>
    group(key, r).chips.map((c) => `${c.label} ${c.count}`);

  it('the rows, in order', () => {
    expect(chipGroups(ALL, NO_REFINE).map((g) => g.label)).toEqual([
      'Настроение',
      'Жанр',
      'Год',
      'Длительность',
      'Ещё',
    ]);
  });

  it('every choice of a row with how many it leaves; a click chooses it alone', () => {
    expect(labels('mood')).toEqual(['Полегче 4', 'Посерьёзнее 2']);
    expect(labels('years')).toEqual([
      'До 1990 2',
      '1990–2014 2',
      '2015 и новее 3',
    ]);
    expect(labels('length')).toEqual([
      'До 1 ч 45 мин 1',
      'До 2 ч 15 мин 3',
      'Длинные 1',
      '1 сезон 1',
    ]);
    expect(labels('more')).toEqual([
      'С наградами 2',
      'Из топ-250 2',
      'Сериал закончен 2',
    ]);
    const old = group('years').chips[0]!;
    expect(old.selected).toBe(false);
    expect(old.next).toEqual({ ...NO_REFINE, years: 'old' });
  });

  it('a chosen one is selected and a click clears it; the row counts under the other rows', () => {
    const r = { ...NO_REFINE, years: 'old' as const };
    const old = group('years', r).chips[0]!;
    expect(old.selected).toBe(true);
    expect(old.next).toEqual(NO_REFINE);
    // Another year of the same row counts as if chosen instead.
    expect(labels('years', r)[1]).toBe('1990–2014 2');
    expect(labels('mood', r)).toEqual(['Полегче 1', 'Посерьёзнее 1']);
  });

  it('genres: those the cards have, the frequent first, capitalised; none of an empty count unless chosen', () => {
    expect(labels('genre').slice(0, 4)).toEqual([
      'Боевик 2',
      'Комедия 2',
      'Приключения 2',
      'Триллер 2',
    ]);
    const r = { ...NO_REFINE, mood: 'heavy' as const, genre: 'Comedy' };
    expect(labels('genre', r)).toContain('Комедия 0');
    expect(labels('genre', r)).not.toContain('Мелодрама 0');
  });
});

describe('the address', () => {
  it('writes only what is chosen', () => {
    expect(writeRefine(NO_REFINE, 'recent')).toEqual({});
    expect(
      writeRefine(
        {
          mood: 'light',
          genre: 'Comedy',
          years: 'mid',
          length: 'season',
          award: true,
          top: true,
          ended: true,
        },
        'score',
      ),
    ).toEqual({
      by: 'score',
      mood: 'light',
      genre: 'Comedy',
      year: 'mid',
      len: 'season',
      award: true,
      best: true,
      ended: true,
    });
  });

  it('reads it back; what it does not know is dropped', () => {
    const r: Refine = {
      ...NO_REFINE,
      mood: 'heavy',
      genre: 'Drama',
      top: true,
    };
    expect(readRefine({ ...writeRefine(r, 'length') })).toEqual({
      refine: r,
      order: 'length',
    });
    expect(
      readRefine({
        by: 'name',
        mood: 'sad',
        genre: 'Nope',
        year: 1990,
        len: 'ep10',
        award: 'yes',
      }),
    ).toEqual({ refine: NO_REFINE, order: 'recent' });
  });
});
