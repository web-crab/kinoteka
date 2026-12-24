import { describe, expect, it } from 'vitest';
import { toAward, toAwards } from './awards';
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
  toneOf,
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
    awards: null,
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
  {
    rating: 8.7,
    top: 118,
    topKind: 'film',
    awards: toAwards([toAward('oscar', true, 4)]),
  },
);
const AMELIE = film(
  2,
  'Амели',
  { year: 2001, genres: ['Comedy', 'Romance'], runtime: 122 },
  { rating: 8.3, awards: toAwards([toAward('oscar', false, 5)]) },
);
const JAWS = film(
  3,
  'Челюсти',
  { year: 1975, genres: ['Adventure', 'Thriller'], runtime: 124 },
  {
    rating: 7.9,
    awards: toAwards([toAward('globe', true, 1), toAward('oscar', true, 3)]),
  },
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
  {
    rating: 7.4,
    awards: toAwards([toAward('globe', true, 1), toAward('oscar', false, 1)]),
  },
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
  {
    rating: 9.3,
    top: 3,
    topKind: 'series',
    awards: toAwards([toAward('emmy', true, 10)]),
  },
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
  { rating: 8.4, awards: toAwards([toAward('emmy', true, 2)]) },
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
  {
    rating: 8.6,
    top: 1,
    topKind: 'cartoon',
    awards: toAwards([toAward('oscar', true, 1)]),
  },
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
    awards: toAwards([toAward('oscar', true, 1)]),
  },
);
const MINIONS = card(
  'cartoon',
  23,
  'Миньоны',
  { year: 2022, genres: ['Adventure', 'Animation', 'Comedy'], runtime: 87 },
  { rating: 6.5, top: 240, topKind: 'cartoon' },
);
const GRAVE = card(
  'cartoon',
  24,
  'Могила светлячков',
  { year: 1988, genres: ['Animation', 'Drama', 'War'], runtime: 89 },
  { rating: 8.5 },
);
const SPIDER = card(
  'cartoon',
  25,
  'Через вселенные',
  { year: 2018, genres: ['Action', 'Adventure', 'Animation'], runtime: 117 },
  { rating: 8.4, awards: toAwards([toAward('oscar', true, 1)]) },
);
const CARTOONS = [SPIRITED, FLOW, MINIONS, GRAVE, SPIDER];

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
const RICK = card(
  'animseries',
  34,
  'Рик и Морти',
  {
    year: 2013,
    genres: ['Adventure', 'Animation', 'Comedy'],
    seasons: 8,
    episodes: 81,
  },
  { rating: 9.1 },
);
const ANIME = [ARCANE, NARUTO, FRIEREN, RICK];

const ALL = [...FILMS, ...SERIES, ...CARTOONS, ...ANIME];
const names = (cards: readonly Card[]) => cards.map((c) => c.item.title);
const only = (cards: readonly Card[], r: Partial<Refine>) =>
  names(refineCards(cards, { ...NO_REFINE, ...r }, NOW));

describe('the tone of genres', () => {
  it('a comedy is light, whatever else it is, but for a thriller', () => {
    expect(toneOf(['Comedy'])).toBe('light');
    expect(toneOf(['Action', 'Comedy', 'Crime'])).toBe('light');
    expect(toneOf(['Comedy', 'Fantasy', 'Horror'])).toBe('light');
    expect(toneOf(['Comedy', 'Drama', 'War'])).toBe('light');
    expect(toneOf(['Comedy', 'Drama', 'Thriller'])).toBe('tense');
  });

  it('a show is light; a family film and a musical too, unless a drama or a documentary', () => {
    for (const g of ['Game-Show', 'Talk-Show', 'Reality-TV']) {
      expect(toneOf([g])).toBe('light');
    }
    expect(toneOf(['Adventure', 'Family', 'Fantasy'])).toBe('light');
    expect(toneOf(['Musical', 'Romance'])).toBe('light');
    // A family film stays light with a fight in it.
    expect(toneOf(['Action', 'Adventure', 'Family'])).toBe('light');
    expect(toneOf(['Biography', 'Drama', 'Family'])).toBe('serious');
    expect(toneOf(['Drama', 'Musical', 'Romance'])).toBe('serious');
    expect(toneOf(['Documentary', 'Family'])).toBe('serious');
  });

  it('tense: a thriller, horror, a mystery, crime, action, war, a western', () => {
    for (const g of [
      'Thriller',
      'Horror',
      'Mystery',
      'Crime',
      'Film-Noir',
      'Action',
      'War',
      'Western',
    ]) {
      expect(toneOf(['Drama', g])).toBe('tense');
    }
  });

  it('everything else is serious', () => {
    for (const genres of [
      ['Drama'],
      ['Biography', 'Drama', 'History'],
      ['Documentary'],
      ['Adventure', 'Sci-Fi'],
      ['Drama', 'Fantasy', 'Romance'],
      ['Drama', 'Sport'],
      ['Drama', 'Music'],
      ['Romance'],
    ]) {
      expect(toneOf(genres)).toBe('serious');
    }
  });

  it('no genres, no tone', () => {
    expect(toneOf([])).toBeNull();
  });
});

describe('the moods of a cartoon', () => {
  it('for laughs, action, serious; a tale when none of them', () => {
    expect(moodsOf(['Adventure', 'Animation', 'Comedy'])).toEqual(['fun']);
    expect(moodsOf(['Action', 'Adventure', 'Animation'])).toEqual(['action']);
    for (const g of [
      'Drama',
      'War',
      'Crime',
      'Horror',
      'Thriller',
      'Mystery',
    ]) {
      expect(moodsOf(['Animation', g])).toEqual(['serious']);
    }
    for (const g of ['Biography', 'History', 'Documentary']) {
      expect(moodsOf(['Animation', g])).toEqual(['serious']);
    }
    expect(moodsOf(['Adventure', 'Animation', 'Family'])).toEqual(['tale']);
    expect(moodsOf(['Animation', 'Fantasy'])).toEqual(['tale']);
    expect(moodsOf(['Animation'])).toEqual(['tale']);
  });

  it('a cartoon may fit several, in the row`s order; no genres, none', () => {
    expect(moodsOf(['Animation', 'Comedy', 'Drama'])).toEqual([
      'fun',
      'serious',
    ]);
    expect(moodsOf(['Action', 'Animation', 'Comedy'])).toEqual([
      'fun',
      'action',
    ]);
    expect(moodsOf([])).toEqual([]);
  });
});

describe('refineCards', () => {
  it('nothing chosen: the same list', () => {
    expect(refineCards(ALL, NO_REFINE, NOW)).toBe(ALL);
    expect(isRefined(NO_REFINE)).toBe(false);
    expect(countRefined(NO_REFINE)).toBe(0);
    expect(countRefined({ ...NO_REFINE, tone: 'light', best: true })).toBe(2);
  });

  it('a tone: each title has one; a title of no genres has none', () => {
    expect(only(FILMS, { tone: 'light' })).toEqual(['Амели', 'Терминал']);
    expect(only(FILMS, { tone: 'tense' })).toEqual([
      'Матрица',
      'Челюсти',
      'Леон',
    ]);
    expect(only(FILMS, { tone: 'serious' })).toEqual(['Пианист']);
    expect(only(SERIES, { tone: 'tense' })).toEqual([
      'Чернобыль',
      'Идёт',
      'Без минут',
    ]);
    expect(only(SERIES, { tone: 'light' })).toEqual(['Офис']);
  });

  it('a cartoon`s mood: every cartoon it fits', () => {
    expect(only(CARTOONS, { mood: 'fun' })).toEqual(['Миньоны']);
    expect(only(CARTOONS, { mood: 'action' })).toEqual(['Через вселенные']);
    expect(only(CARTOONS, { mood: 'serious' })).toEqual(['Могила светлячков']);
    expect(only(CARTOONS, { mood: 'tale' })).toEqual([
      'Унесённые призраками',
      'Поток',
    ]);
  });

  it('a film`s years: before 1990, 1990–2014, 2015 and later; no year, none of them', () => {
    expect(only(FILMS, { years: 'old' })).toEqual(['Челюсти']);
    expect(only(FILMS, { years: 'mid' })).toEqual([
      'Матрица',
      'Амели',
      'Леон',
      'Терминал',
      'Пианист',
    ]);
    expect(only(FILMS, { years: 'new' })).toEqual([]);
  });

  it('a cartoon`s years are its own: before 2010, the 2010s, 2020 and later', () => {
    expect(only(CARTOONS, { years: 'old' })).toEqual([
      'Унесённые призраками',
      'Могила светлячков',
    ]);
    expect(only(CARTOONS, { years: 'mid' })).toEqual(['Через вселенные']);
    expect(only(CARTOONS, { years: 'new' })).toEqual(['Поток', 'Миньоны']);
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
    expect(only(ANIME, { volume: 'some' })).toEqual([
      'Аркейн',
      'Фрирен',
      'Рик и Морти',
    ]);
    expect(only(ANIME, { volume: 'many' })).toEqual(['Наруто']);
  });

  it('an acclaimed film: an Oscar won, a place in the films` top, or 8.0', () => {
    // «Амели» by its score, «Челюсти» by the Oscar among its prizes, «Леон» by the place;
    // a nomination is not enough, nor is a Golden Globe won beside it («Терминал»).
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

  it('a cult animated series: 8.5; its top does not count', () => {
    expect(only(ANIME, { best: true })).toEqual([
      'Аркейн',
      'Фрирен',
      'Рик и Морти',
    ]);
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
    expect(only(ANIME, { fresh: true })).toEqual(['Фрирен']);
    expect(
      names(refineCards(ANIME, { ...NO_REFINE, fresh: true }, 2029)),
    ).toEqual([]);
  });

  it('an animated series for laughs: a comedy by IMDb`s genres', () => {
    expect(only(ANIME, { funny: true })).toEqual(['Рик и Морти']);
  });
});

describe('refineFor', () => {
  const FULL: Refine = {
    tone: 'light',
    mood: 'fun',
    years: 'mid',
    length: 'short',
    episode: 'mid',
    volume: 'many',
    best: true,
    real: true,
    ended: true,
    fresh: true,
    funny: true,
  };

  it('a type keeps the choices of its own rows', () => {
    expect(refineFor(FULL, 'film')).toEqual({
      ...NO_REFINE,
      tone: 'light',
      years: 'mid',
      length: 'short',
      best: true,
      real: true,
    });
    expect(refineFor(FULL, 'series')).toEqual({
      ...NO_REFINE,
      tone: 'light',
      episode: 'mid',
      volume: 'many',
      best: true,
      ended: true,
    });
    expect(refineFor(FULL, 'cartoon')).toEqual({
      ...NO_REFINE,
      mood: 'fun',
      years: 'mid',
    });
    expect(refineFor(FULL, 'animseries')).toEqual({
      ...NO_REFINE,
      volume: 'many',
      best: true,
      ended: true,
      fresh: true,
      funny: true,
    });
  });

  it('every type at once has no filters', () => {
    expect(refineFor(FULL, 'all')).toEqual(NO_REFINE);
  });
});

describe('countKinds', () => {
  it('nothing chosen: every type and all of them', () => {
    expect(countKinds(ALL, NO_REFINE, NOW)).toEqual({
      all: 20,
      film: 7,
      series: 4,
      cartoon: 5,
      animseries: 4,
    });
  });

  it('each type under the choices it keeps; «Всё» is the whole list', () => {
    // The tone stays for the films and the series; the cartoons have neither it nor
    // «Признанное», the animated series only the latter.
    const r: Refine = { ...NO_REFINE, tone: 'tense', best: true };
    expect(countKinds(ALL, r, NOW)).toEqual({
      all: 20,
      film: 3,
      series: 2,
      cartoon: 5,
      animseries: 3,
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
      'Тон: Лёгкое 2, Напряжённое 3, Серьёзное 1',
      'Эпоха: До 1990 1, 1990–2014 5, 2015+ 0',
      'Хронометраж: До 1 ч 40 мин 1, До 2 ч 15 мин 4, Долгие 2',
      'Ещё: Признанное 4, На реальных событиях 1',
    ]);
  });

  it('the series` rows', () => {
    expect(labels(SERIES, 'series')).toEqual([
      'Тон: Лёгкое 1, Напряжённое 3, Серьёзное 0',
      'Серия: До 30 мин 1, До часа 2, Больше часа 1',
      'Объём: Мини 1, Несколько сезонов 2, 5+ сезонов 1',
      'Ещё: Признанное 3, Завершён 3',
    ]);
  });

  it('the cartoons` and the animated series` rows', () => {
    // A cartoon has no switches: no «Ещё».
    expect(labels(CARTOONS, 'cartoon')).toEqual([
      'Настроение: Посмеяться 1, Экшен 1, Серьёзное 1, Сказка 2',
      'Эпоха: До 2010 2, 2010-е 1, 2020+ 2',
    ]);
    expect(labels(ANIME, 'animseries')).toEqual([
      'Объём: До 26 серий 1, До 100 серий 3, Больше 100 1',
      'Ещё: Культовое 3, Завершён 2, Посмеяться 1, Свежее 1',
    ]);
  });

  it('a row no card of the list has a choice of is left out: the memory knows no minutes yet', () => {
    const bare = [
      NO_MINUTES,
      { ...RUNNING, facts: { ...RUNNING.facts, runtime: 0 } },
    ];
    expect(rows(bare, 'series').map((g) => g.label)).toEqual([
      'Тон',
      'Объём',
      'Ещё',
    ]);
    // A choice of it in the address still shows, to be taken off.
    const chosen = { ...NO_REFINE, episode: 'mid' as const };
    expect(rows(bare, 'series', chosen).map((g) => g.label)).toEqual([
      'Тон',
      'Серия',
      'Объём',
      'Ещё',
    ]);
  });

  it('a click chooses a choice alone in its row; a chosen one is taken off', () => {
    const [tone] = rows(FILMS, 'film');
    expect(tone!.key).toBe('tone');
    expect(tone!.chips[0]).toMatchObject({
      key: 'light',
      selected: false,
      next: { ...NO_REFINE, tone: 'light' },
    });
    const r: Refine = { ...NO_REFINE, tone: 'light' };
    const [chosen] = rows(FILMS, 'film', r);
    expect(chosen!.chips[0]).toMatchObject({ selected: true, next: NO_REFINE });
    expect(chosen!.chips[2]!.next).toEqual({ ...NO_REFINE, tone: 'serious' });
  });

  it('a row counts under the other rows` choices, as if its own were replaced', () => {
    const r: Refine = { ...NO_REFINE, tone: 'light', years: 'mid' };
    expect(labels(FILMS, 'film', r)).toEqual([
      'Тон: Лёгкое 2, Напряжённое 2, Серьёзное 1',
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
          tone: 'serious',
          mood: 'tale',
          years: 'mid',
          length: 'long',
          episode: 'short',
          volume: 'mini',
          best: true,
          real: true,
          ended: true,
          fresh: true,
          funny: true,
        },
        'score',
      ),
    ).toEqual({
      by: 'score',
      tone: 'serious',
      mood: 'tale',
      year: 'mid',
      len: 'long',
      ep: 'short',
      vol: 'mini',
      best: true,
      real: true,
      ended: true,
      fresh: true,
      funny: true,
    });
  });

  it('reads it back; what it does not know is dropped', () => {
    const r: Refine = {
      ...NO_REFINE,
      tone: 'tense',
      mood: 'action',
      episode: 'long',
      volume: 'some',
      best: true,
      funny: true,
    };
    expect(readRefine({ ...writeRefine(r, 'length') })).toEqual({
      refine: r,
      order: 'length',
    });
    expect(
      readRefine({
        by: 'name',
        tone: 'sad',
        mood: 'sad',
        funny: 'yes',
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
    // The five moods the films had before the tone.
    for (const mood of ['thrill', 'show', 'heart', 'life']) {
      expect(isRefined(readRefine({ mood }).refine)).toBe(false);
    }
    expect(refineCards(ALL, refine, NOW)).toBe(ALL);
    expect(writeRefine(refine, 'recent')).toEqual({});
  });
});
