import { describe, expect, it } from 'vitest';
import { toAward } from './awards';
import type { Card, Facts } from './card';
import {
  chipGroups,
  countKinds,
  countRefined,
  isRefined,
  moodsOf,
  NO_REFINE,
  readRefine,
  refineCards,
  refineFor,
  sortCards,
  writeRefine,
  type Refine,
} from './refine';
import type { Item, Kind } from './types';

/** The year the tests are in: «Свежее» counts from it. */
const NOW = 2026;

const card = (
  kind: Kind,
  id: number,
  title: string,
  facts: Partial<Facts> = {},
  over: Partial<Card> = {},
): Card => {
  const media = kind === 'film' || kind === 'cartoon' ? 'movie' : 'tv';
  return {
    item: { id: `${media}:${id}`, tmdb: id, media, kind, title } as Item,
    rating: null,
    top: null,
    topKind: null,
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
  } as Card;
};
const film = (
  id: number,
  title: string,
  facts?: Partial<Facts>,
  over?: Partial<Card>,
) => card('film', id, title, facts, over);
const series = (
  id: number,
  title: string,
  facts?: Partial<Facts>,
  over?: Partial<Card>,
) => card('series', id, title, facts, over);

const MATRIX = film(
  1,
  'Матрица',
  { year: 1999, genres: ['Action', 'Sci-Fi'], runtime: 136 },
  { rating: 8.7, top: 118, topKind: 'film', award: toAward('oscar', true, 4) },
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
  { rating: 7.9, award: toAward('oscar', true, 3) },
);
const LEON = film(
  4,
  'Леон',
  { year: 1994, genres: ['Action', 'Crime', 'Drama'], runtime: 100 },
  { rating: 7.9, top: 200, topKind: 'film' },
);
const TERMINAL = film(
  5,
  'Терминал',
  { year: 2004, genres: ['Comedy', 'Drama', 'Romance'], runtime: 128 },
  { rating: 7.4, award: toAward('oscar', false, 1) },
);
const PIANIST = film(
  6,
  'Пианист',
  { year: 2002, genres: ['Biography', 'Drama', 'Music'], runtime: 150 },
  { rating: 7.9 },
);
const UNKNOWN = film(7, 'Без сведений');
const FILMS = [MATRIX, AMELIE, JAWS, LEON, TERMINAL, PIANIST, UNKNOWN];

const CHERNOBYL = series(
  11,
  'Чернобыль',
  {
    year: 2019,
    genres: ['Drama', 'History', 'Thriller'],
    runtime: 65,
    seasons: 1,
    episodes: 5,
    ended: 2019,
  },
  { rating: 9.3, top: 3, topKind: 'series', award: toAward('emmy', true, 10) },
);
const OFFICE = series(
  12,
  'Офис',
  {
    year: 2005,
    genres: ['Comedy'],
    runtime: 22,
    seasons: 9,
    episodes: 188,
    ended: 2013,
  },
  { rating: 9.0 },
);
const RUNNING = series(
  13,
  'Идёт',
  { year: 2022, genres: ['Crime', 'Drama'], runtime: 55, seasons: 3 },
  { rating: 8.4, award: toAward('emmy', true, 2) },
);
const NO_MINUTES = series(
  14,
  'Без минут',
  { year: 2020, genres: ['Mystery'], seasons: 2, episodes: 16, ended: 2021 },
  { rating: 8.1, top: 240, topKind: 'series' },
);
const SERIES = [CHERNOBYL, OFFICE, RUNNING, NO_MINUTES];

const SPIRITED = card(
  'cartoon',
  21,
  'Унесённые призраками',
  { year: 2001, genres: ['Adventure', 'Animation', 'Family'], runtime: 125 },
  { rating: 8.6, top: 1, topKind: 'cartoon', award: toAward('oscar', true, 1) },
);
const FLOW = card(
  'cartoon',
  22,
  'Поток',
  { year: 2024, genres: ['Adventure', 'Animation'], runtime: 85 },
  {
    rating: 7.9,
    top: 60,
    topKind: 'cartoon',
    award: toAward('oscar', true, 1),
  },
);
const MINIONS = card(
  'cartoon',
  23,
  'Миньоны',
  { year: 2022, genres: ['Adventure', 'Animation', 'Comedy'], runtime: 87 },
  { rating: 6.5, top: 240, topKind: 'cartoon' },
);
const CARTOONS = [SPIRITED, FLOW, MINIONS];

const ARCANE = card(
  'animseries',
  31,
  'Аркейн',
  {
    year: 2021,
    genres: ['Action', 'Adventure', 'Animation'],
    seasons: 2,
    episodes: 18,
    ended: 2024,
  },
  { rating: 9.0, top: 12, topKind: 'animseries' },
);
const NARUTO = card(
  'animseries',
  32,
  'Наруто',
  {
    year: 2002,
    genres: ['Action', 'Adventure', 'Animation'],
    seasons: 1,
    episodes: 220,
    ended: 2007,
  },
  { rating: 8.4, top: 90, topKind: 'animseries' },
);
const FRIEREN = card(
  'animseries',
  33,
  'Фрирен',
  {
    year: 2023,
    genres: ['Adventure', 'Animation', 'Drama'],
    seasons: 2,
    episodes: 38,
  },
  { rating: 8.9 },
);
const ANIME = [ARCANE, NARUTO, FRIEREN];

const ALL = [...FILMS, ...SERIES, ...CARTOONS, ...ANIME];
const names = (cards: readonly Card[]) => cards.map((c) => c.item.title);
const only = (cards: readonly Card[], r: Partial<Refine>) =>
  names(refineCards(cards, { ...NO_REFINE, ...r }, NOW));

describe('the moods of genres', () => {
  it('one genre of a mood is enough', () => {
    expect(moodsOf(['Comedy'])).toEqual(['fun']);
    for (const g of ['Thriller', 'Horror', 'Mystery']) {
      expect(moodsOf([g])).toEqual(['thrill']);
    }
    for (const g of ['Action', 'Adventure', 'Sci-Fi', 'Fantasy']) {
      expect(moodsOf([g])).toEqual(['show']);
    }
    for (const g of ['Biography', 'History', 'War', 'Documentary']) {
      expect(moodsOf([g])).toEqual(['life']);
    }
  });

  it('heartfelt: a drama with a love story or a family one, not either alone', () => {
    expect(moodsOf(['Drama', 'Romance'])).toEqual(['heart']);
    expect(moodsOf(['Drama', 'Family'])).toEqual(['heart']);
    expect(moodsOf(['Drama'])).toEqual([]);
    expect(moodsOf(['Romance'])).toEqual([]);
    expect(moodsOf(['Family'])).toEqual([]);
  });

  it('a title may fit several, in the row`s order, or none', () => {
    expect(moodsOf(['Action', 'Comedy', 'Crime'])).toEqual(['fun', 'show']);
    expect(moodsOf(['Comedy', 'Drama', 'Romance'])).toEqual(['fun', 'heart']);
    expect(moodsOf(['Drama', 'History', 'Thriller'])).toEqual([
      'thrill',
      'life',
    ]);
    expect(moodsOf(['Crime', 'Drama'])).toEqual([]);
    expect(moodsOf([])).toEqual([]);
  });
});

describe('refineCards', () => {
  it('nothing chosen: the same list', () => {
    expect(refineCards(ALL, NO_REFINE, NOW)).toBe(ALL);
    expect(isRefined(NO_REFINE)).toBe(false);
    expect(countRefined(NO_REFINE)).toBe(0);
    expect(countRefined({ ...NO_REFINE, mood: 'fun', best: true })).toBe(2);
  });

  it('a mood: every title with a genre of it', () => {
    expect(only(FILMS, { mood: 'fun' })).toEqual(['Амели', 'Терминал']);
    expect(only(FILMS, { mood: 'thrill' })).toEqual(['Челюсти']);
    expect(only(FILMS, { mood: 'show' })).toEqual([
      'Матрица',
      'Челюсти',
      'Леон',
    ]);
    expect(only(FILMS, { mood: 'heart' })).toEqual(['Терминал']);
    expect(only(FILMS, { mood: 'life' })).toEqual(['Пианист']);
    expect(only(SERIES, { mood: 'thrill' })).toEqual([
      'Чернобыль',
      'Без минут',
    ]);
  });

  it('years: before 1990, 1990–2014, 2015 and later; no year, none of them', () => {
    expect(only(FILMS, { years: 'old' })).toEqual(['Челюсти']);
    expect(only(FILMS, { years: 'mid' })).toEqual([
      'Матрица',
      'Амели',
      'Леон',
      'Терминал',
      'Пианист',
    ]);
    expect(only(ALL, { years: 'new' })).toEqual([
      'Чернобыль',
      'Идёт',
      'Без минут',
      'Поток',
      'Миньоны',
      'Аркейн',
      'Фрирен',
    ]);
  });

  it('a film`s length: up to 1 h 40, up to 2 h 15 (the shorter ones too), longer; unknown, none', () => {
    expect(only(FILMS, { length: 'short' })).toEqual(['Леон']);
    expect(only(FILMS, { length: 'mid' })).toEqual([
      'Амели',
      'Челюсти',
      'Леон',
      'Терминал',
    ]);
    expect(only(FILMS, { length: 'long' })).toEqual(['Матрица', 'Пианист']);
    // A series' minutes are an episode's: not a film's length.
    expect(only(SERIES, { length: 'short' })).toEqual([]);
  });

  it('an episode`s length: up to half an hour, up to an hour (the shorter ones too), longer; unknown, none', () => {
    expect(only(SERIES, { episode: 'short' })).toEqual(['Офис']);
    expect(only(SERIES, { episode: 'mid' })).toEqual(['Офис', 'Идёт']);
    expect(only(SERIES, { episode: 'long' })).toEqual(['Чернобыль']);
    expect(only(FILMS, { episode: 'long' })).toEqual([]);
  });

  it('a series` volume by its seasons: one, two to four, five and more', () => {
    expect(only(SERIES, { volume: 'mini' })).toEqual(['Чернобыль']);
    expect(only(SERIES, { volume: 'some' })).toEqual(['Идёт', 'Без минут']);
    expect(only(SERIES, { volume: 'many' })).toEqual(['Офис']);
  });

  it('an animated series` volume by its episodes: IMDb counts a long anime as one season', () => {
    expect(only(ANIME, { volume: 'mini' })).toEqual(['Аркейн']);
    // «До 100 серий» holds the shorter ones too.
    expect(only(ANIME, { volume: 'some' })).toEqual(['Аркейн', 'Фрирен']);
    expect(only(ANIME, { volume: 'many' })).toEqual(['Наруто']);
  });

  it('an acclaimed film: an Oscar won, a place in the films` top, or 8.0', () => {
    // «Амели» by its score, «Челюсти» by the Oscar, «Леон» by the place; a nomination
    // alone («Терминал») is not enough.
    expect(only(FILMS, { best: true })).toEqual([
      'Матрица',
      'Амели',
      'Челюсти',
      'Леон',
    ]);
  });

  it('an acclaimed series: a place in the series` top, or 8.5; an Emmy does not count', () => {
    // «Офис» by its score, «Без минут» by its place; an Emmy («Идёт») is known only of
    // the cards the screen has shown.
    expect(only(SERIES, { best: true })).toEqual([
      'Чернобыль',
      'Офис',
      'Без минут',
    ]);
  });

  it('a cult cartoon: an Oscar or 8.0; a cult animated series: 8.5; their tops do not count', () => {
    expect(only(CARTOONS, { best: true })).toEqual([
      'Унесённые призраками',
      'Поток',
    ]);
    expect(only(ANIME, { best: true })).toEqual(['Аркейн', 'Фрирен']);
  });

  it('real events: a life or history by IMDb`s genres', () => {
    expect(only(FILMS, { real: true })).toEqual(['Пианист']);
    expect(only(SERIES, { real: true })).toEqual(['Чернобыль']);
  });

  it('a series that has ended', () => {
    expect(only(SERIES, { ended: true })).toEqual([
      'Чернобыль',
      'Офис',
      'Без минут',
    ]);
    expect(only(FILMS, { ended: true })).toEqual([]);
  });

  it('fresh: out in the last five years, this one among them', () => {
    expect(only(CARTOONS, { fresh: true })).toEqual(['Поток', 'Миньоны']);
    expect(
      names(refineCards(CARTOONS, { ...NO_REFINE, fresh: true }, 2027)),
    ).toEqual(['Поток']);
  });
});

describe('refineFor', () => {
  const FULL: Refine = {
    mood: 'fun',
    years: 'mid',
    length: 'short',
    episode: 'mid',
    volume: 'many',
    best: true,
    real: true,
    ended: true,
    fresh: true,
  };

  it('a type keeps the choices of its own rows', () => {
    expect(refineFor(FULL, 'film')).toEqual({
      ...NO_REFINE,
      mood: 'fun',
      years: 'mid',
      length: 'short',
      best: true,
      real: true,
    });
    expect(refineFor(FULL, 'series')).toEqual({
      ...NO_REFINE,
      mood: 'fun',
      episode: 'mid',
      volume: 'many',
      best: true,
      ended: true,
    });
    expect(refineFor(FULL, 'cartoon')).toEqual({
      ...NO_REFINE,
      best: true,
      fresh: true,
    });
    expect(refineFor(FULL, 'animseries')).toEqual({
      ...NO_REFINE,
      volume: 'many',
      best: true,
      ended: true,
    });
  });

  it('every type at once has no filters', () => {
    expect(refineFor(FULL, 'all')).toEqual(NO_REFINE);
  });
});

describe('countKinds', () => {
  it('nothing chosen: every type and all of them', () => {
    expect(countKinds(ALL, NO_REFINE, NOW)).toEqual({
      all: 17,
      film: 7,
      series: 4,
      cartoon: 3,
      animseries: 3,
    });
  });

  it('each type under the choices it keeps; «Всё» is the whole list', () => {
    // The mood stays for the films and the series, the cartoons have no such row.
    const r: Refine = { ...NO_REFINE, mood: 'thrill', best: true };
    expect(countKinds(ALL, r, NOW)).toEqual({
      all: 17,
      film: 1,
      series: 2,
      cartoon: 2,
      animseries: 2,
    });
  });
});

describe('sortCards', () => {
  const LIST = [MATRIX, AMELIE, JAWS, UNKNOWN, ARCANE, CHERNOBYL, RUNNING];

  it('recent is the order they came in', () => {
    expect(sortCards(LIST, 'recent')).toBe(LIST);
  });

  it('the best first; no score last', () => {
    expect(names(sortCards(LIST, 'score'))).toEqual([
      'Чернобыль',
      'Аркейн',
      'Матрица',
      'Идёт',
      'Амели',
      'Челюсти',
      'Без сведений',
    ]);
  });

  it('the new first; no year last', () => {
    expect(names(sortCards(LIST, 'year'))).toEqual([
      'Идёт',
      'Аркейн',
      'Чернобыль',
      'Амели',
      'Матрица',
      'Челюсти',
      'Без сведений',
    ]);
  });

  it('the short first: films by minutes, then series by episodes, whatever an episode`s minutes; unknown last', () => {
    expect(names(sortCards(LIST, 'length'))).toEqual([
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
  const rows = (cards: readonly Card[], kind: Kind, r: Refine = NO_REFINE) =>
    chipGroups(cards, r, kind, NOW);
  const labels = (cards: readonly Card[], kind: Kind, r?: Refine) =>
    rows(cards, kind, r).map(
      (g) =>
        `${g.label}: ${g.chips.map((c) => `${c.label} ${c.count}`).join(', ')}`,
    );

  it('every type at once has no rows', () => {
    expect(chipGroups(ALL, NO_REFINE, 'all', NOW)).toEqual([]);
  });

  it('the films` rows, each choice with how many it leaves', () => {
    expect(labels(FILMS, 'film')).toEqual([
      'Настроение: Посмеяться 2, Пощекотать нервы 1, Зрелище 3, Душевное 1, Про жизнь 1',
      'Эпоха: До 1990 1, 1990–2014 5, 2015+ 0',
      'Хронометраж: До 1 ч 40 мин 1, До 2 ч 15 мин 4, Долгие 2',
      'Ещё: Признанное 4, На реальных событиях 1',
    ]);
  });

  it('the series` rows', () => {
    expect(labels(SERIES, 'series')).toEqual([
      'Настроение: Посмеяться 1, Пощекотать нервы 2, Зрелище 0, Душевное 0, Про жизнь 1',
      'Серия: До 30 мин 1, До часа 2, Больше часа 1',
      'Объём: Мини 1, Несколько сезонов 2, 5+ сезонов 1',
      'Ещё: Признанное 3, Завершён 3',
    ]);
  });

  it('the cartoons` and the animated series` rows', () => {
    expect(labels(CARTOONS, 'cartoon')).toEqual(['Ещё: Культовое 2, Свежее 2']);
    expect(labels(ANIME, 'animseries')).toEqual([
      'Объём: До 26 серий 1, До 100 серий 2, Больше 100 1',
      'Ещё: Культовое 2, Завершён 2',
    ]);
  });

  it('a row no card of the list has a choice of is left out: the memory knows no minutes yet', () => {
    const bare = [
      NO_MINUTES,
      { ...RUNNING, facts: { ...RUNNING.facts, runtime: 0 } },
    ];
    expect(rows(bare, 'series').map((g) => g.label)).toEqual([
      'Настроение',
      'Объём',
      'Ещё',
    ]);
    // A choice of it in the address still shows, to be taken off.
    const chosen = { ...NO_REFINE, episode: 'mid' as const };
    expect(rows(bare, 'series', chosen).map((g) => g.label)).toEqual([
      'Настроение',
      'Серия',
      'Объём',
      'Ещё',
    ]);
  });

  it('a click chooses a choice alone in its row; a chosen one is taken off', () => {
    const [mood] = rows(FILMS, 'film');
    expect(mood!.key).toBe('mood');
    expect(mood!.chips[0]).toMatchObject({
      key: 'fun',
      selected: false,
      next: { ...NO_REFINE, mood: 'fun' },
    });
    const r: Refine = { ...NO_REFINE, mood: 'fun' };
    const [chosen] = rows(FILMS, 'film', r);
    expect(chosen!.chips[0]).toMatchObject({ selected: true, next: NO_REFINE });
    expect(chosen!.chips[2]!.next).toEqual({ ...NO_REFINE, mood: 'show' });
  });

  it('a row counts under the other rows` choices, as if its own were replaced', () => {
    const r: Refine = { ...NO_REFINE, mood: 'fun', years: 'mid' };
    expect(labels(FILMS, 'film', r)).toEqual([
      'Настроение: Посмеяться 2, Пощекотать нервы 0, Зрелище 2, Душевное 1, Про жизнь 1',
      'Эпоха: До 1990 0, 1990–2014 2, 2015+ 0',
      'Хронометраж: До 1 ч 40 мин 0, До 2 ч 15 мин 2, Долгие 0',
      'Ещё: Признанное 1, На реальных событиях 0',
    ]);
  });

  it('a switch of «Ещё» is turned on and off by itself', () => {
    const r: Refine = { ...NO_REFINE, best: true };
    const more = rows(FILMS, 'film', r).at(-1)!;
    expect(more.key).toBe('more');
    expect(more.chips[0]).toMatchObject({
      key: 'best',
      selected: true,
      next: NO_REFINE,
    });
    expect(more.chips[1]!.next).toEqual({ ...r, real: true });
  });
});

describe('the address', () => {
  it('writes only what is chosen', () => {
    expect(writeRefine(NO_REFINE, 'recent')).toEqual({});
    expect(
      writeRefine(
        {
          mood: 'heart',
          years: 'mid',
          length: 'long',
          episode: 'short',
          volume: 'mini',
          best: true,
          real: true,
          ended: true,
          fresh: true,
        },
        'score',
      ),
    ).toEqual({
      by: 'score',
      mood: 'heart',
      year: 'mid',
      len: 'long',
      ep: 'short',
      vol: 'mini',
      best: true,
      real: true,
      ended: true,
      fresh: true,
    });
  });

  it('reads it back; what it does not know is dropped', () => {
    const r: Refine = {
      ...NO_REFINE,
      mood: 'life',
      episode: 'long',
      volume: 'some',
      best: true,
    };
    expect(readRefine({ ...writeRefine(r, 'length') })).toEqual({
      refine: r,
      order: 'length',
    });
    expect(
      readRefine({
        by: 'name',
        mood: 'sad',
        year: 1990,
        len: 'ep10',
        ep: 45,
        vol: 'huge',
        best: 'yes',
      }),
    ).toEqual({ refine: NO_REFINE, order: 'recent' });
  });

  it('the choices of the old filters narrow nothing: no button would clear them', () => {
    const { refine } = readRefine({
      genre: 'Comedy',
      mood: 'light',
      len: 'season',
      award: true,
    });
    expect(isRefined(refine)).toBe(false);
    expect(refineCards(ALL, refine, NOW)).toBe(ALL);
    expect(writeRefine(refine, 'recent')).toEqual({});
  });
});
