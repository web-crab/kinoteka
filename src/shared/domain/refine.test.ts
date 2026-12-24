import { describe, expect, it } from 'vitest';
import { toAward, toAwards } from './awards';
import type { Card, Facts } from './card';
import {
  ageOf,
  chipGroups,
  countKinds,
  countRefined,
  isRefined,
  NO_REFINE,
  readRefine,
  refineCards,
  refineFor,
  sortCards,
  toneOf,
  writeRefine,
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
const only = (cards: readonly Card[], r: Partial<Refine>) =>
  names(refineCards(cards, { ...NO_REFINE, ...r }));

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
    expect(refineCards(ALL, NO_REFINE)).toBe(ALL);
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

  it('every type at once: the tone of a cartoon and of an animated series too', () => {
    expect(only(ALL, { tone: 'serious' })).toEqual([
      'Пианист',
      'Поток',
      'Фрирен',
    ]);
  });

  it('whom a cartoon is for; an unknown age, no one', () => {
    expect(only(CARTOONS, { age: 'kids' })).toEqual(['Мой сосед Тоторо']);
    expect(only(CARTOONS, { age: 'six' })).toEqual([
      'Унесённые призраками',
      'Поток',
      'Миньоны',
      'Через вселенные',
    ]);
    expect(only(CARTOONS, { age: 'adult' })).toEqual(['Могила светлячков']);
    expect(only(ANIME, { age: 'adult' })).toEqual(['Аркейн', 'Рик и Морти']);
    expect(only(FILMS, { age: 'six' })).toEqual([]);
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

  it('a cartoon`s years are its own: before 2000, the 2000s, the 2010s, 2020 and later', () => {
    expect(only(CARTOONS, { years: 'old' })).toEqual([
      'Могила светлячков',
      'Мой сосед Тоторо',
    ]);
    expect(only(CARTOONS, { years: '00s' })).toEqual(['Унесённые призраками']);
    expect(only(CARTOONS, { years: '10s' })).toEqual(['Через вселенные']);
    expect(only(CARTOONS, { years: 'new' })).toEqual(['Поток', 'Миньоны']);
    // A film's middle years are no cartoon's.
    expect(only(CARTOONS, { years: 'mid' })).toEqual([]);
  });

  it('a short film: up to 1 h 40; unknown, not one', () => {
    expect(only(FILMS, { length: 'short' })).toEqual(['Леон']);
    // A series' minutes are an episode's: not a film's length.
    expect(only(SERIES, { length: 'short' })).toEqual([]);
  });

  it('short episodes: up to half an hour; unknown, not them', () => {
    expect(only(SERIES, { episode: 'short' })).toEqual(['Офис']);
    expect(only(FILMS, { episode: 'short' })).toEqual([]);
  });

  it('a mini series: one season', () => {
    expect(only(SERIES, { volume: 'mini' })).toEqual(['Чернобыль']);
  });

  it('an animated series by its episodes: fewer than 30, 30 and more; unknown, neither', () => {
    // IMDb counts a long anime as one season: «Наруто», 220 episodes of one.
    expect(only(ANIME, { volume: 'few' })).toEqual(['Аркейн']);
    expect(only(ANIME, { volume: 'many' })).toEqual([
      'Наруто',
      'Фрирен',
      'Рик и Морти',
    ]);
    const thirty = card('animseries', 35, 'Тридцать', { episodes: 30 });
    const none = card('animseries', 36, 'Без серий');
    expect(only([thirty, none], { volume: 'few' })).toEqual([]);
    expect(only([thirty, none], { volume: 'many' })).toEqual(['Тридцать']);
  });

  it('an acclaimed film: a place in the films` top or a prize won; a score alone is not enough', () => {
    // «Леон» by its place; «Терминал» by a Golden Globe; «Амели» has 8.3 and nominations.
    expect(only(FILMS, { best: true })).toEqual([
      'Матрица',
      'Челюсти',
      'Леон',
      'Терминал',
    ]);
  });

  it('an acclaimed series: a place in the series` top; an Emmy does not count', () => {
    // An Emmy («Идёт») is known only of the cards the screen has shown: the list would
    // change under the eyes.
    expect(only(SERIES, { best: true })).toEqual(['Чернобыль', 'Без минут']);
  });

  it('an acclaimed cartoon or animated series: the first hundred of its top, or a prize', () => {
    // Their tops go low: the 250th cartoon has 6.9 («Миньоны», the 240th, is out).
    expect(only(CARTOONS, { best: true })).toEqual([
      'Унесённые призраками',
      'Поток',
      'Через вселенные',
      'Мой сосед Тоторо',
    ]);
    expect(only(ANIME, { best: true })).toEqual(['Аркейн', 'Наруто']);
  });

  it('real events: a life or history by IMDb`s genres', () => {
    expect(only(FILMS, { real: true })).toEqual(['Пианист']);
  });

  it('a series that has ended', () => {
    expect(only(SERIES, { ended: true })).toEqual([
      'Чернобыль',
      'Офис',
      'Без минут',
    ]);
    expect(only(ANIME, { ended: true })).toEqual(['Аркейн', 'Наруто']);
    expect(only(FILMS, { ended: true })).toEqual([]);
  });
});

describe('refineFor', () => {
  const FULL: Refine = {
    tone: 'light',
    age: 'six',
    years: 'mid',
    length: 'short',
    episode: 'short',
    volume: 'mini',
    best: true,
    real: true,
    ended: true,
  };

  it('a type keeps the choices it has', () => {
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
      episode: 'short',
      volume: 'mini',
      best: true,
      ended: true,
    });
    // A film's middle years are no cartoon's; one season says nothing of an animated series.
    expect(refineFor(FULL, 'cartoon')).toEqual({
      ...NO_REFINE,
      age: 'six',
      best: true,
    });
    expect(refineFor(FULL, 'animseries')).toEqual({
      ...NO_REFINE,
      age: 'six',
      best: true,
      ended: true,
    });
  });

  it('a choice two types share goes from one to the other', () => {
    const r: Refine = { ...NO_REFINE, years: 'old', volume: 'many' };
    expect(refineFor(r, 'film')).toEqual({ ...NO_REFINE, years: 'old' });
    expect(refineFor(r, 'cartoon')).toEqual({ ...NO_REFINE, years: 'old' });
    expect(refineFor(r, 'animseries')).toEqual({
      ...NO_REFINE,
      volume: 'many',
    });
    expect(refineFor(r, 'series')).toEqual(NO_REFINE);
  });

  it('every type at once keeps the tone and «Признан»', () => {
    expect(refineFor(FULL, 'all')).toEqual({
      ...NO_REFINE,
      tone: 'light',
      best: true,
    });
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
    const r: Refine = { ...NO_REFINE, tone: 'tense', best: true };
    expect(countKinds(ALL, r)).toEqual({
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
  const labels = (cards: readonly Card[], kind: KindFilter, r?: Refine) =>
    groups(cards, kind, r).map(
      (g) =>
        `${g.label}: ${g.chips.map((c) => `${c.label} ${c.count}`).join(', ')}`,
    );

  it('the films` chips in their order: a group one is chosen of, or a switch of its own', () => {
    expect(labels(FILMS, 'film')).toEqual([
      'Тон: Лёгкий 2, Напряжённый 3, Серьёзный 1',
      'Признан: Признан 4',
      'Длина: До 1 ч 40 мин 1',
      'Эпоха: До 1990 1, 1990–2014 5, 2015+ 0',
      'На реальных событиях: На реальных событиях 1',
    ]);
  });

  it('«На реальных событиях» is the one to go where the row has no room for it', () => {
    const spare = (cards: readonly Card[], kind: KindFilter) =>
      groups(cards, kind)
        .filter((g) => g.spare)
        .map((g) => g.key);
    expect(spare(FILMS, 'film')).toEqual(['real']);
    expect(spare(SERIES, 'series')).toEqual([]);
    expect(spare(CARTOONS, 'cartoon')).toEqual([]);
    expect(spare(ANIME, 'animseries')).toEqual([]);
    expect(spare(ALL, 'all')).toEqual([]);
  });

  it('the series` chips', () => {
    expect(labels(SERIES, 'series')).toEqual([
      'Тон: Лёгкий 1, Напряжённый 3, Серьёзный 0',
      'Признан: Признан 2',
      'Объём: Мини 1',
      'Серия: Серии до 30 мин 1',
      'Завершён: Завершён 3',
    ]);
  });

  it('the cartoons` and the animated series` chips', () => {
    expect(labels(CARTOONS, 'cartoon')).toEqual([
      'Возраст: Малышам 1, 6+ 4, 18+ 1',
      'Признан: Признан 4',
      'Эпоха: До 2000 2, 2000-е 1, 2010-е 1, 2020+ 2',
    ]);
    expect(labels(ANIME, 'animseries')).toEqual([
      'Возраст: Малышам 0, 6+ 2, 18+ 2',
      'Признан: Признан 2',
      'Объём: До 30 серий 1, 30+ серий 3',
      'Завершён: Завершён 2',
    ]);
  });

  it('every type at once: the tone and «Признан», over all the cards', () => {
    expect(labels(ALL, 'all')).toEqual([
      'Тон: Лёгкий 7, Напряжённый 10, Серьёзный 3',
      'Признан: Признан 12',
    ]);
  });

  it('a group the list`s cards know nothing of is left out: the memory has no ages yet', () => {
    const ageless = CARTOONS.map((c) => ({
      ...c,
      facts: { ...c.facts, age: null },
    }));
    expect(groups(ageless, 'cartoon').map((g) => g.key)).toEqual([
      'best',
      'years',
    ]);
    // A choice of it in the address still shows, to be taken off.
    const chosen: Refine = { ...NO_REFINE, age: 'six' };
    expect(groups(ageless, 'cartoon', chosen).map((g) => g.key)).toEqual([
      'age',
      'best',
      'years',
    ]);
    // A title the memory does not hold: only that it is not acclaimed is known.
    expect(groups([UNKNOWN], 'film').map((g) => g.key)).toEqual(['best']);
    // No memory at all, or an empty list: no filters.
    expect(groups([{ ...UNKNOWN, rating: undefined }], 'film')).toEqual([]);
    expect(groups([], 'film')).toEqual([]);
  });

  it('a choice nothing in the list fits keeps its place, with nothing to count: the row is the same in every list', () => {
    expect(labels([AMELIE], 'film')).toEqual([
      'Тон: Лёгкий 1, Напряжённый 0, Серьёзный 0',
      'Признан: Признан 0',
      'Длина: До 1 ч 40 мин 0',
      'Эпоха: До 1990 0, 1990–2014 1, 2015+ 0',
      'На реальных событиях: На реальных событиях 0',
    ]);
  });

  it('a click chooses a choice alone in its group; a chosen one is taken off', () => {
    const [tone] = groups(FILMS, 'film');
    expect(tone!.key).toBe('tone');
    expect(tone!.chips[0]).toMatchObject({
      key: 'light',
      selected: false,
      next: { ...NO_REFINE, tone: 'light' },
    });
    const r: Refine = { ...NO_REFINE, tone: 'light' };
    const [chosen] = groups(FILMS, 'film', r);
    expect(chosen!.chips[0]).toMatchObject({ selected: true, next: NO_REFINE });
    expect(chosen!.chips[2]!.next).toEqual({ ...NO_REFINE, tone: 'serious' });
  });

  it('a group counts under the other groups` choices, as if its own were replaced', () => {
    const r: Refine = { ...NO_REFINE, tone: 'light', years: 'mid' };
    expect(labels(FILMS, 'film', r)).toEqual([
      'Тон: Лёгкий 2, Напряжённый 2, Серьёзный 1',
      'Признан: Признан 1',
      'Длина: До 1 ч 40 мин 0',
      'Эпоха: До 1990 0, 1990–2014 2, 2015+ 0',
      'На реальных событиях: На реальных событиях 0',
    ]);
  });

  it('a switch is turned on and off by itself', () => {
    const r: Refine = { ...NO_REFINE, best: true };
    const [, best, short, , real] = groups(FILMS, 'film', r);
    expect(best!.chips).toHaveLength(1);
    expect(best!.chips[0]).toMatchObject({
      key: 'best',
      selected: true,
      next: NO_REFINE,
    });
    expect(real!.chips[0]!.next).toEqual({ ...r, real: true });
    // A group of one choice is a switch too.
    expect(short!.chips[0]).toMatchObject({
      key: 'short',
      selected: false,
      next: { ...r, length: 'short' },
    });
  });
});

describe('the address', () => {
  it('writes only what is chosen', () => {
    expect(writeRefine(NO_REFINE, 'recent')).toEqual({});
    expect(
      writeRefine(
        {
          tone: 'serious',
          age: 'adult',
          years: '00s',
          length: 'short',
          episode: 'short',
          volume: 'mini',
          best: true,
          real: true,
          ended: true,
        },
        'score',
      ),
    ).toEqual({
      by: 'score',
      tone: 'serious',
      age: 'adult',
      year: '00s',
      len: 'short',
      ep: 'short',
      vol: 'mini',
      best: true,
      real: true,
      ended: true,
    });
  });

  it('reads it back; what it does not know is dropped', () => {
    const r: Refine = {
      ...NO_REFINE,
      tone: 'tense',
      age: 'kids',
      years: '10s',
      episode: 'short',
      volume: 'many',
      best: true,
    };
    expect(readRefine({ ...writeRefine(r, 'length') })).toEqual({
      refine: r,
      order: 'length',
    });
    expect(
      readRefine({
        by: 'name',
        tone: 'sad',
        age: 12,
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
      mood: 'fun',
      funny: true,
      fresh: true,
      award: true,
      // A film up to 2 h 15, an episode up to an hour, a series of a few seasons.
      len: 'mid',
      ep: 'mid',
      vol: 'some',
    });
    expect(isRefined(refine)).toBe(false);
    expect(refineCards(ALL, refine)).toBe(ALL);
    expect(writeRefine(refine, 'recent')).toEqual({});
  });
});
