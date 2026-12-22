import { describe, expect, it } from 'vitest';
import { toAward } from './awards';
import type { Card, Facts } from './card';
import {
  activeChips,
  chipGroups,
  countKinds,
  isRefined,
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
const FLEABAG = series(
  6,
  'Дрянь',
  {
    year: 2016,
    genres: ['Comedy', 'Drama'],
    seasons: 2,
    episodes: 12,
    ended: 2019,
  },
  { rating: 8.7, award: toAward('emmy', true, 6) },
);
const CHERNOBYL = series(
  7,
  'Чернобыль',
  {
    year: 2019,
    genres: ['Drama', 'History'],
    seasons: 1,
    episodes: 5,
    ended: 2019,
  },
  { rating: 9.3, top: 4 },
);
const RUNNING = series(
  8,
  'Разделение',
  {
    year: 2022,
    genres: ['Drama', 'Sci-Fi'],
    seasons: 2,
    episodes: 19,
    ended: null,
  },
  { rating: 8.7 },
);

const ALL = [MATRIX, AMELIE, JAWS, SHORT, UNKNOWN, FLEABAG, CHERNOBYL, RUNNING];
const names = (cards: readonly Card[]) => cards.map((c) => c.item.title);
const pick = (over: Partial<Refine>): Refine => ({ ...NO_REFINE, ...over });

describe('refineCards', () => {
  it('nothing chosen: the same list', () => {
    expect(refineCards(ALL, NO_REFINE)).toBe(ALL);
    expect(isRefined(NO_REFINE)).toBe(false);
    expect(isRefined(pick({ oscar: true }))).toBe(true);
  });

  it('genres: every chosen one', () => {
    expect(names(refineCards(ALL, pick({ genres: ['Comedy'] })))).toEqual([
      'Амели',
      'Ёжик в тумане',
      'Дрянь',
    ]);
    expect(
      names(refineCards(ALL, pick({ genres: ['Comedy', 'Drama'] }))),
    ).toEqual(['Дрянь']);
  });

  it('decades: any chosen one; 0 is everything before 1980; no year, no decade', () => {
    expect(names(refineCards(ALL, pick({ decades: [1990] })))).toEqual([
      'Матрица',
    ]);
    expect(names(refineCards(ALL, pick({ decades: [0, 2000] })))).toEqual([
      'Амели',
      'Челюсти',
      'Ёжик в тумане',
    ]);
  });

  it('a score from: titles without a score are out', () => {
    expect(names(refineCards(ALL, pick({ min: 8 })))).toEqual([
      'Матрица',
      'Амели',
      'Челюсти',
      'Дрянь',
      'Чернобыль',
      'Разделение',
    ]);
  });

  it('a length: films by minutes, series by seasons and episodes; unknown is out', () => {
    expect(names(refineCards(ALL, pick({ length: 'short' })))).toEqual([
      'Ёжик в тумане',
    ]);
    expect(names(refineCards(ALL, pick({ length: 'mid' })))).toEqual([
      'Амели',
      'Челюсти',
      'Ёжик в тумане',
    ]);
    expect(names(refineCards(ALL, pick({ length: 'long' })))).toEqual([
      'Матрица',
    ]);
    expect(names(refineCards(ALL, pick({ length: 'season' })))).toEqual([
      'Чернобыль',
    ]);
    expect(names(refineCards(ALL, pick({ length: 'ep10' })))).toEqual([
      'Чернобыль',
    ]);
  });

  it('an ended series, a won Oscar, a place in a top', () => {
    expect(names(refineCards(ALL, pick({ ended: true })))).toEqual([
      'Дрянь',
      'Чернобыль',
    ]);
    // A nomination is no Oscar; an Emmy is not one either.
    expect(names(refineCards(ALL, pick({ oscar: true })))).toEqual(['Матрица']);
    expect(names(refineCards(ALL, pick({ top: true })))).toEqual([
      'Матрица',
      'Чернобыль',
    ]);
  });

  it('all the choices together', () => {
    expect(
      names(
        refineCards(
          ALL,
          pick({ genres: ['Drama'], min: 8, ended: true, top: true }),
        ),
      ),
    ).toEqual(['Чернобыль']);
  });
});

describe('countKinds', () => {
  it('how many cards each type would show', () => {
    const kinds = ['film', 'film', 'cartoon', 'series'] as const;
    const cards = kinds.map((kind, i) => {
      const c = film(i, '');
      return { ...c, item: { ...c.item, kind } };
    });
    expect(countKinds(cards)).toEqual({
      all: 4,
      film: 2,
      series: 1,
      cartoon: 1,
      animseries: 0,
    });
  });
});

describe('sortCards', () => {
  it('recent: the order given', () => {
    expect(sortCards(ALL, 'recent')).toBe(ALL);
  });

  it('by score, the best first, equal ones as they were, without a score last', () => {
    expect(names(sortCards(ALL, 'score'))).toEqual([
      'Чернобыль',
      'Матрица',
      'Дрянь',
      'Разделение',
      'Амели',
      'Челюсти',
      'Ёжик в тумане',
      'Без сведений',
    ]);
  });

  it('by year, the newest first, without a year last', () => {
    expect(names(sortCards(ALL, 'year'))).toEqual([
      'Разделение',
      'Чернобыль',
      'Дрянь',
      'Амели',
      'Матрица',
      'Челюсти',
      'Ёжик в тумане',
      'Без сведений',
    ]);
  });

  it('by length, the shortest first: films by minutes, then series by episodes, unknown last', () => {
    expect(names(sortCards(ALL, 'length'))).toEqual([
      'Ёжик в тумане',
      'Амели',
      'Челюсти',
      'Матрица',
      'Чернобыль',
      'Дрянь',
      'Разделение',
      'Без сведений',
    ]);
  });

  it('by name, in Russian: ё beside е', () => {
    expect(names(sortCards(ALL, 'name'))).toEqual([
      'Амели',
      'Без сведений',
      'Дрянь',
      'Ёжик в тумане',
      'Матрица',
      'Разделение',
      'Челюсти',
      'Чернобыль',
    ]);
  });
});

describe('chipGroups', () => {
  const group = (r: Refine, key: string) =>
    chipGroups(ALL, r)
      .find((g) => g.key === key)
      ?.chips.map((c) => [c.label, c.count, ...(c.selected ? ['on'] : [])]);

  it('genres of the list in Russian with counts, the most frequent first; no «Animation»', () => {
    expect(group(NO_REFINE, 'genre')).toEqual([
      ['драма', 3],
      ['комедия', 3],
      ['фантастика', 2],
      ['боевик', 1],
      ['история', 1],
      ['мелодрама', 1],
      ['приключения', 1],
      ['триллер', 1],
    ]);
  });

  it('a genre counts what one more genre would leave; a chosen one stays', () => {
    expect(group(pick({ genres: ['Comedy'] }), 'genre')).toEqual([
      ['комедия', 3, 'on'],
      ['драма', 1],
      ['мелодрама', 1],
    ]);
  });

  it('decades of the list, old to new; a decade counts as if it were the only one', () => {
    expect(group(pick({ decades: [1990] }), 'decade')).toEqual([
      ['до 1980', 2],
      ['90-е', 1, 'on'],
      ['2000-е', 1],
      ['2010-е', 2],
      ['2020-е', 1],
    ]);
  });

  it('scores, lengths and the rest: only what the list has; other choices narrow the counts', () => {
    expect(group(NO_REFINE, 'score')).toEqual([
      ['7+', 7],
      ['8+', 6],
    ]);
    expect(group(NO_REFINE, 'length')).toEqual([
      ['до 1 ч 40', 1],
      ['до 2 ч 15', 3],
      ['длинные', 1],
      ['один сезон', 1],
      ['до 10 серий', 1],
    ]);
    expect(group(NO_REFINE, 'more')).toEqual([
      ['Сериал закончен', 2],
      ['С «Оскаром»', 1],
      ['Из топ-250', 2],
    ]);
    expect(group(pick({ genres: ['Sci-Fi'] }), 'length')).toEqual([
      ['длинные', 1],
    ]);
    expect(group(pick({ genres: ['Sci-Fi'] }), 'more')).toEqual([
      ['С «Оскаром»', 1],
      ['Из топ-250', 1],
    ]);
  });

  it('a chip leads to the choice with it, a chosen one to the choice without it', () => {
    const genre = chipGroups(ALL, pick({ genres: ['Comedy'], min: 7 })).find(
      (g) => g.key === 'genre',
    )!;
    expect(genre.chips[0]!.next).toEqual(pick({ min: 7 }));
    expect(genre.chips[1]!.next).toEqual(
      pick({ genres: ['Comedy', 'Drama'], min: 7 }),
    );
    const score = chipGroups(ALL, pick({ min: 7 })).find(
      (g) => g.key === 'score',
    )!;
    expect(score.chips.map((c) => c.next.min)).toEqual([null, 8]);
  });

  it('a list with nothing to choose by has no groups', () => {
    expect(chipGroups([UNKNOWN], NO_REFINE)).toEqual([]);
  });
});

describe('activeChips', () => {
  it('names every choice, each leading to the choice without it', () => {
    const r = pick({
      genres: ['Comedy'],
      decades: [0, 1990],
      min: 8,
      length: 'season',
      oscar: true,
    });
    expect(activeChips(r).map((c) => c.label)).toEqual([
      'комедия',
      'до 1980',
      '90-е',
      '8+',
      'один сезон',
      'С «Оскаром»',
    ]);
    expect(activeChips(r)[1]!.next).toEqual({ ...r, decades: [1990] });
    expect(activeChips(NO_REFINE)).toEqual([]);
  });
});

describe('the address', () => {
  it('writes only what is chosen and reads it back', () => {
    const r = pick({
      genres: ['Comedy', 'Drama'],
      decades: [0, 1990],
      min: 7,
      length: 'mid',
      ended: true,
      oscar: true,
      top: true,
    });
    expect(writeRefine(NO_REFINE, 'recent')).toEqual({});
    expect(writeRefine(r, 'score')).toEqual({
      by: 'score',
      genre: ['Comedy', 'Drama'],
      dec: [0, 1990],
      min: 7,
      len: 'mid',
      ended: true,
      oscar: true,
      best: true,
    });
    expect(readRefine({ ...writeRefine(r, 'score') })).toEqual({
      refine: r,
      order: 'score',
    });
  });

  it('drops what it does not know', () => {
    expect(
      readRefine({
        by: 'size',
        genre: ['Comedy', 'Nope', 5, 'Comedy'],
        dec: [1995, 1990, 'x'],
        min: 3,
        len: 'huge',
        ended: 'yes',
      }),
    ).toEqual({
      refine: pick({ genres: ['Comedy'], decades: [1990] }),
      order: 'recent',
    });
  });
});
