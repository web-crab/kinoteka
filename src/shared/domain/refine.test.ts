import { describe, expect, it } from 'vitest';
import { toAward, toAwards } from './awards';
import type { Card, Facts } from './card';
import {
  ageOf,
  chipGroups,
  countKinds,
  isRefined,
  NO_REFINE,
  refineCards,
  refineFor,
  sortCards,
  toneOf,
  type Refine,
} from './refine';
import type { Item, Kind, KindFilter } from './types';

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
      age: null,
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
  {
    year: 2001,
    genres: ['Adventure', 'Animation', 'Family'],
    runtime: 125,
    age: 12,
  },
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
  { year: 2024, genres: ['Adventure', 'Animation'], runtime: 85, age: 6 },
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
  {
    year: 2022,
    genres: ['Adventure', 'Animation', 'Comedy'],
    runtime: 87,
    age: 6,
  },
  { rating: 6.5, top: 240, topKind: 'cartoon' },
);
const GRAVE = card(
  'cartoon',
  24,
  'Могила светлячков',
  { year: 1988, genres: ['Animation', 'Drama', 'War'], runtime: 89, age: 16 },
  { rating: 8.5 },
);
const SPIDER = card(
  'cartoon',
  25,
  'Через вселенные',
  {
    year: 2018,
    genres: ['Action', 'Adventure', 'Animation'],
    runtime: 117,
    age: 6,
  },
  { rating: 8.4, awards: toAwards([toAward('oscar', true, 1)]) },
);
const TOTORO = card(
  'cartoon',
  26,
  'Мой сосед Тоторо',
  {
    year: 1988,
    genres: ['Animation', 'Family', 'Fantasy'],
    runtime: 86,
    age: 0,
  },
  { rating: 8.1, top: 15, topKind: 'cartoon' },
);
const CARTOONS = [SPIRITED, FLOW, MINIONS, GRAVE, SPIDER, TOTORO];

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
    age: 16,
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
    age: 12,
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
    age: 12,
  },
  // In its top, past the first hundred.
  { rating: 8.9, top: 140, topKind: 'animseries' },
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
    age: 18,
  },
  { rating: 9.1 },
);
const ANIME = [ARCANE, NARUTO, FRIEREN, RICK];

const ALL = [...FILMS, ...SERIES, ...CARTOONS, ...ANIME];
const names = (cards: readonly Card[]) => cards.map((c) => c.item.title);
/** The titles a choice leaves of a type's list. */
const only = (cards: readonly Card[], kind: KindFilter, r: Refine) =>
  names(refineCards(cards, r, kind));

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

describe('whom a cartoon is for', () => {
  it('the little ones, six and older, grown-ups; no age, none', () => {
    expect(ageOf(0)).toBe('kids');
    expect(ageOf(6)).toBe('six');
    expect(ageOf(12)).toBe('six');
    expect(ageOf(16)).toBe('adult');
    expect(ageOf(18)).toBe('adult');
    expect(ageOf(null)).toBeNull();
  });
});

describe('refineCards', () => {
  it('nothing chosen: the same list', () => {
    expect(refineCards(ALL, NO_REFINE, 'all')).toBe(ALL);
    expect(isRefined(NO_REFINE)).toBe(false);
    expect(isRefined({ best: true })).toBe(true);
  });

  it('a tone: each title has one; a title of no genres has none', () => {
    expect(only(FILMS, 'film', { tone: 'light' })).toEqual([
      'Амели',
      'Терминал',
    ]);
    expect(only(FILMS, 'film', { tone: 'tense' })).toEqual([
      'Матрица',
      'Челюсти',
      'Леон',
    ]);
    expect(only(FILMS, 'film', { tone: 'serious' })).toEqual(['Пианист']);
    expect(only(SERIES, 'series', { tone: 'tense' })).toEqual([
      'Чернобыль',
      'Идёт',
      'Без минут',
    ]);
    expect(only(SERIES, 'series', { tone: 'light' })).toEqual(['Офис']);
  });

  it('every type at once: the tone of a cartoon and of an animated series too', () => {
    expect(only(ALL, 'all', { tone: 'serious' })).toEqual([
      'Пианист',
      'Поток',
      'Фрирен',
    ]);
  });

  it('whom a cartoon is for; an unknown age, no one', () => {
    expect(only(CARTOONS, 'cartoon', { age: 'kids' })).toEqual([
      'Мой сосед Тоторо',
    ]);
    expect(only(CARTOONS, 'cartoon', { age: 'six' })).toEqual([
      'Унесённые призраками',
      'Поток',
      'Миньоны',
      'Через вселенные',
    ]);
    expect(only(CARTOONS, 'cartoon', { age: 'adult' })).toEqual([
      'Могила светлячков',
    ]);
    expect(only(ANIME, 'animseries', { age: 'adult' })).toEqual([
      'Аркейн',
      'Рик и Морти',
    ]);
    const ageless = card('cartoon', 27, 'Без метки');
    expect(only([ageless], 'cartoon', { age: 'kids' })).toEqual([]);
  });

  it('a film`s years: before 1990, 1990–2014, 2015 and later; no year, none of them', () => {
    expect(only(FILMS, 'film', { year: 'old' })).toEqual(['Челюсти']);
    expect(only(FILMS, 'film', { year: 'mid' })).toEqual([
      'Матрица',
      'Амели',
      'Леон',
      'Терминал',
      'Пианист',
    ]);
    expect(only(FILMS, 'film', { year: 'new' })).toEqual([]);
  });

  it('a cartoon`s years are its own: before 2000, the 2000s, the 2010s, 2020 and later', () => {
    expect(only(CARTOONS, 'cartoon', { year: 'old' })).toEqual([
      'Могила светлячков',
      'Мой сосед Тоторо',
    ]);
    expect(only(CARTOONS, 'cartoon', { year: '00s' })).toEqual([
      'Унесённые призраками',
    ]);
    expect(only(CARTOONS, 'cartoon', { year: '10s' })).toEqual([
      'Через вселенные',
    ]);
    expect(only(CARTOONS, 'cartoon', { year: 'new' })).toEqual([
      'Поток',
      'Миньоны',
    ]);
  });

  it('a short film: up to 1 h 40; unknown, not one', () => {
    expect(only(FILMS, 'film', { len: 'short' })).toEqual(['Леон']);
  });

  it('short episodes: up to half an hour; unknown, not them', () => {
    expect(only(SERIES, 'series', { ep: 'short' })).toEqual(['Офис']);
  });

  it('a mini series: one season', () => {
    expect(only(SERIES, 'series', { vol: 'mini' })).toEqual(['Чернобыль']);
  });

  it('an animated series by its episodes: fewer than 30, 30 and more; unknown, neither', () => {
    // IMDb counts a long anime as one season: «Наруто», 220 episodes of one.
    expect(only(ANIME, 'animseries', { vol: 'few' })).toEqual(['Аркейн']);
    expect(only(ANIME, 'animseries', { vol: 'many' })).toEqual([
      'Наруто',
      'Фрирен',
      'Рик и Морти',
    ]);
    const thirty = card('animseries', 35, 'Тридцать', { episodes: 30 });
    const none = card('animseries', 36, 'Без серий');
    expect(only([thirty, none], 'animseries', { vol: 'few' })).toEqual([]);
    expect(only([thirty, none], 'animseries', { vol: 'many' })).toEqual([
      'Тридцать',
    ]);
  });

  it('an acclaimed film: a place in the films` top or a prize won; a score alone is not enough', () => {
    // «Леон» by its place; «Терминал» by a Golden Globe; «Амели» has 8.3 and nominations.
    expect(only(FILMS, 'film', { best: true })).toEqual([
      'Матрица',
      'Челюсти',
      'Леон',
      'Терминал',
    ]);
  });

  it('an acclaimed series: a place in the series` top; an Emmy does not count', () => {
    // An Emmy («Идёт») is known only of the cards the screen has shown: the list would
    // change under the eyes.
    expect(only(SERIES, 'series', { best: true })).toEqual([
      'Чернобыль',
      'Без минут',
    ]);
  });

  it('an acclaimed cartoon or animated series: the first hundred of its top, or a prize', () => {
    // Their tops go low: the 250th cartoon has 6.9 («Миньоны», the 240th, is out).
    expect(only(CARTOONS, 'cartoon', { best: true })).toEqual([
      'Унесённые призраками',
      'Поток',
      'Через вселенные',
      'Мой сосед Тоторо',
    ]);
    expect(only(ANIME, 'animseries', { best: true })).toEqual([
      'Аркейн',
      'Наруто',
    ]);
  });

  it('real events: a life or history by IMDb`s genres', () => {
    expect(only(FILMS, 'film', { real: true })).toEqual(['Пианист']);
  });

  it('a series that has ended', () => {
    expect(only(SERIES, 'series', { ended: true })).toEqual([
      'Чернобыль',
      'Офис',
      'Без минут',
    ]);
    expect(only(ANIME, 'animseries', { ended: true })).toEqual([
      'Аркейн',
      'Наруто',
    ]);
  });

  it('several choices at once: a title must fit each', () => {
    expect(
      only(FILMS, 'film', { tone: 'tense', best: true, year: 'mid' }),
    ).toEqual(['Матрица', 'Леон']);
  });
});

describe('refineFor', () => {
  // Every filter's choice at once, as an address may spell them.
  const FULL = {
    tone: 'light',
    age: 'six',
    year: 'mid',
    len: 'short',
    ep: 'short',
    vol: 'mini',
    best: true,
    real: true,
    ended: true,
  };

  it('a type keeps the choices it has', () => {
    expect(refineFor(FULL, 'film')).toStrictEqual({
      tone: 'light',
      best: true,
      len: 'short',
      year: 'mid',
      real: true,
    });
    expect(refineFor(FULL, 'series')).toStrictEqual({
      tone: 'light',
      best: true,
      vol: 'mini',
      ep: 'short',
      ended: true,
    });
    // A film's middle years are no cartoon's; one season says nothing of an animated series.
    expect(refineFor(FULL, 'cartoon')).toStrictEqual({
      age: 'six',
      best: true,
    });
    expect(refineFor(FULL, 'animseries')).toStrictEqual({
      age: 'six',
      best: true,
      ended: true,
    });
  });

  it('a choice two types share goes from one to the other', () => {
    const r: Refine = { year: 'old', vol: 'many' };
    expect(refineFor(r, 'film')).toStrictEqual({ year: 'old' });
    expect(refineFor(r, 'cartoon')).toStrictEqual({ year: 'old' });
    expect(refineFor(r, 'animseries')).toStrictEqual({ vol: 'many' });
    expect(refineFor(r, 'series')).toStrictEqual({});
  });

  it('every type at once keeps the tone and «Признан»', () => {
    expect(refineFor(FULL, 'all')).toStrictEqual({ tone: 'light', best: true });
  });

  it('what an address spells and no filter knows is no choice: nothing is chosen', () => {
    // The values of the filters before these among them: a film up to 2 h 15, a genre.
    const raw = {
      tone: 'sad',
      age: 12,
      year: 1990,
      len: 'mid',
      ep: 45,
      vol: 'huge',
      best: 'yes',
      real: 1,
      ended: undefined,
      genre: 'Comedy',
    };
    for (const kind of [
      'all',
      'film',
      'series',
      'cartoon',
      'animseries',
    ] as const) {
      expect(refineFor(raw, kind)).toStrictEqual({});
    }
    expect(isRefined(refineFor(raw, 'film'))).toBe(false);
  });
});

describe('countKinds', () => {
  it('nothing chosen: every type and all of them', () => {
    expect(countKinds(ALL, NO_REFINE)).toEqual({
      all: 21,
      film: 7,
      series: 4,
      cartoon: 6,
      animseries: 4,
    });
  });

  it('each type under the choices it keeps, every type at once among them', () => {
    // The tone stays for the films, the series and «Всё»; the cartoons and the animated
    // series keep «Признан» alone.
    expect(countKinds(ALL, { tone: 'tense', best: true })).toEqual({
      all: 8,
      film: 3,
      series: 2,
      cartoon: 4,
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
  const groups = (
    cards: readonly Card[],
    kind: KindFilter,
    r: Refine = NO_REFINE,
  ) => chipGroups(cards, r, kind);
  /** The row as the address names it: each filter with its choices and their counts. */
  const row = (cards: readonly Card[], kind: KindFilter, r?: Refine) =>
    groups(cards, kind, r).map(
      (g) =>
        `${g.key}: ${g.chips.map((c) => `${c.key} ${c.count}`).join(', ')}`,
    );
  const keys = (cards: readonly Card[], kind: KindFilter, r?: Refine) =>
    groups(cards, kind, r).map((g) => g.key);

  it('the films` chips in their order: a group one is chosen of, or a switch of its own', () => {
    expect(row(FILMS, 'film')).toEqual([
      'tone: light 2, tense 3, serious 1',
      'best: true 4',
      'len: short 1',
      'year: old 1, mid 5, new 0',
      'real: true 1',
    ]);
  });

  it('«На реальных событиях» is the one to go where the row has no room for it', () => {
    const spare = (cards: readonly Card[], kind: KindFilter) =>
      groups(cards, kind)
        .filter((g) => g.spare)
        .map((g) => g.key);
    expect(spare(FILMS, 'film')).toEqual(['real']);
    expect(spare(SERIES, 'series')).toEqual([]);
  });

  it('the series` chips', () => {
    expect(row(SERIES, 'series')).toEqual([
      'tone: light 1, tense 3, serious 0',
      'best: true 2',
      'vol: mini 1',
      'ep: short 1',
      'ended: true 3',
    ]);
  });

  it('the cartoons` and the animated series` chips', () => {
    expect(row(CARTOONS, 'cartoon')).toEqual([
      'age: kids 1, six 4, adult 1',
      'best: true 4',
      'year: old 2, 00s 1, 10s 1, new 2',
    ]);
    expect(row(ANIME, 'animseries')).toEqual([
      'age: kids 0, six 2, adult 2',
      'best: true 2',
      'vol: few 1, many 3',
      'ended: true 2',
    ]);
  });

  it('every type at once: the tone and «Признан», over all the cards', () => {
    expect(row(ALL, 'all')).toEqual([
      'tone: light 7, tense 10, serious 3',
      'best: true 12',
    ]);
  });

  it('a group the list`s cards know nothing of is left out: the memory has no ages yet', () => {
    const ageless = CARTOONS.map((c) => ({
      ...c,
      facts: { ...c.facts, age: null },
    }));
    expect(keys(ageless, 'cartoon')).toEqual(['best', 'year']);
    // A choice of it in the address still shows, to be taken off.
    expect(keys(ageless, 'cartoon', { age: 'six' })).toEqual([
      'age',
      'best',
      'year',
    ]);
    // A title the memory does not hold: only that it is not acclaimed is known.
    expect(keys([UNKNOWN], 'film')).toEqual(['best']);
    // No memory at all, or an empty list: no filters.
    expect(keys([{ ...UNKNOWN, rating: undefined }], 'film')).toEqual([]);
    expect(keys([], 'film')).toEqual([]);
  });

  it('a choice nothing in the list fits keeps its place, with nothing to count: the row is the same in every list', () => {
    expect(row([AMELIE], 'film')).toEqual([
      'tone: light 1, tense 0, serious 0',
      'best: true 0',
      'len: short 0',
      'year: old 0, mid 1, new 0',
      'real: true 0',
    ]);
  });

  it('a click chooses a choice alone in its group; a chosen one is taken off', () => {
    const [tone] = groups(FILMS, 'film');
    expect(tone!.chips[0]).toMatchObject({ key: 'light', selected: false });
    expect(tone!.chips[0]!.next).toStrictEqual({ tone: 'light' });
    const [chosen] = groups(FILMS, 'film', { tone: 'light' });
    expect(chosen!.chips[0]!.selected).toBe(true);
    expect(chosen!.chips[0]!.next).toStrictEqual({});
    expect(chosen!.chips[2]!.next).toStrictEqual({ tone: 'serious' });
  });

  it('a group counts under the other groups` choices, as if its own were replaced', () => {
    expect(row(FILMS, 'film', { tone: 'light', year: 'mid' })).toEqual([
      'tone: light 2, tense 2, serious 1',
      'best: true 1',
      'len: short 0',
      'year: old 0, mid 2, new 0',
      'real: true 0',
    ]);
  });

  it('a switch is turned on and off by itself', () => {
    const r: Refine = { best: true };
    const [, best, short, , real] = groups(FILMS, 'film', r);
    expect(best!.chips).toHaveLength(1);
    expect(best!.chips[0]!.selected).toBe(true);
    expect(best!.chips[0]!.next).toStrictEqual({});
    expect(real!.chips[0]!.next).toStrictEqual({ best: true, real: true });
    // A group of one choice is a switch too.
    expect(short!.chips[0]!.selected).toBe(false);
    expect(short!.chips[0]!.next).toStrictEqual({ best: true, len: 'short' });
  });
});
