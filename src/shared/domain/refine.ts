import type { Card } from './card';
import { KIND_FILTERS } from './labels';
import type { Kind, KindFilter } from './types';

/**
 * The order of a list of cards. `recent` is the order the list comes in: a catalog list
 * comes the last changed first, a top by its places.
 */
export type Order = 'recent' | 'score' | 'year' | 'length';

export const ORDERS: readonly (readonly [Order, string])[] = [
  ['recent', 'Недавние'],
  ['score', 'Лучшие'],
  ['year', 'Новые'],
  ['length', 'Короткие'],
];

const has = (genres: readonly string[], ...any: string[]) =>
  any.some((g) => genres.includes(g));

/**
 * The tone of a film or a series, told by IMDb's genres (three of a title at most). Each
 * title has exactly one, so the three choices split a list between them (the user's call,
 * 24.12.2026: the five moods before it left a plain drama and a crime drama out).
 */
export type Tone = 'light' | 'tense' | 'serious';

const TONES: readonly (readonly [Tone, string])[] = [
  ['light', 'Лёгкое'],
  ['tense', 'Напряжённое'],
  ['serious', 'Серьёзное'],
];

/** The genres that keep one on edge. */
const TENSE = [
  'Thriller',
  'Horror',
  'Mystery',
  'Crime',
  'Film-Noir',
  'Action',
  'War',
  'Western',
];

/**
 * A title's tone, the first that fits:
 * - light: a comedy, whatever else it is (a crime comedy, a horror one) but a thriller; a
 *   show; a family film or a musical that is neither a drama nor a documentary;
 * - tense: a thriller, horror, a mystery, crime, action, war, a western;
 * - serious: the rest — a drama, a life, history, a documentary, a love story, and the
 *   adventures, science fiction and fantasy with none of the above.
 * No genres (the memory does not know the title), no tone.
 */
export function toneOf(genres: readonly string[]): Tone | null {
  if (!genres.length) return null;
  if (has(genres, 'Comedy') && !has(genres, 'Thriller')) return 'light';
  if (has(genres, 'Game-Show', 'Talk-Show', 'Reality-TV')) return 'light';
  if (
    has(genres, 'Family', 'Musical') &&
    !has(genres, 'Drama', 'Documentary')
  ) {
    return 'light';
  }
  return has(genres, ...TENSE) ? 'tense' : 'serious';
}

/** What a cartoon is like: the tone says little of one, nearly each is an adventure. */
export type Mood = 'fun' | 'action' | 'serious' | 'tale';

const MOODS: readonly (readonly [Mood, string])[] = [
  ['fun', 'Посмеяться'],
  ['action', 'Экшен'],
  ['serious', 'Серьёзное'],
  ['tale', 'Сказка'],
];

/** The genres a cartoon is no light watch with. */
const HEAVY = [
  'Drama',
  'War',
  'Crime',
  'Horror',
  'Thriller',
  'Mystery',
  'Biography',
  'History',
  'Documentary',
];

/**
 * A cartoon's moods by IMDb's genres (two beside «Animation» at most), in the row's order:
 * for laughs (a comedy), action, serious (a drama, war, crime and the like); several at
 * once (a comedy drama); a tale when none of them: adventures, a family one, fantasy. No
 * genres, none.
 */
export function moodsOf(genres: readonly string[]): Mood[] {
  if (!genres.length) return [];
  const moods: Mood[] = [];
  if (has(genres, 'Comedy')) moods.push('fun');
  if (has(genres, 'Action')) moods.push('action');
  if (has(genres, ...HEAVY)) moods.push('serious');
  return moods.length ? moods : ['tale'];
}

/**
 * Three ages, the marks a type's own. A film: before 1990, 1990–2014, 2015 and later. A
 * cartoon: before 2010, the 2010s, 2020 and later.
 */
export type Years = 'old' | 'mid' | 'new';

const YEARS: readonly (readonly [Years, string])[] = [
  ['old', 'До 1990'],
  ['mid', '1990–2014'],
  ['new', '2015+'],
];
const CARTOON_YEARS: readonly (readonly [Years, string])[] = [
  ['old', 'До 2010'],
  ['mid', '2010-е'],
  ['new', '2020+'],
];

function yearsOf(year: number, kind: Kind): Years {
  const [a, b] = kind === 'cartoon' ? [2010, 2020] : [1990, 2015];
  return year < a ? 'old' : year < b ? 'mid' : 'new';
}

/**
 * How long: «up to» holds the shorter ones too, as its button says. A film: up to 1 h 40,
 * up to 2 h 15, longer; an episode: up to half an hour, up to an hour, longer.
 */
export type Length = 'short' | 'mid' | 'long';

const LENGTHS: readonly (readonly [Length, string])[] = [
  ['short', 'До 1 ч 40 мин'],
  ['mid', 'До 2 ч 15 мин'],
  ['long', 'Долгие'],
];
const EPISODES: readonly (readonly [Length, string])[] = [
  ['short', 'До 30 мин'],
  ['mid', 'До часа'],
  ['long', 'Больше часа'],
];

/** Minutes against the two marks of a row: up to the first, up to the second, over it. */
function within(minutes: number, length: Length, [a, b]: [number, number]) {
  if (!minutes) return false;
  if (length === 'short') return minutes <= a;
  return length === 'mid' ? minutes <= b : minutes > b;
}

/** How much of a series there is. */
export type Volume = 'mini' | 'some' | 'many';

/** A series by its seasons: one, two to four, five and more. */
const SEASONS: readonly (readonly [Volume, string])[] = [
  ['mini', 'Мини'],
  ['some', 'Несколько сезонов'],
  ['many', '5+ сезонов'],
];
/**
 * An animated series by its episodes: IMDb counts a long anime as one season (220 episodes
 * of one, on the datasets of December 2026). «Up to» holds the shorter ones too.
 */
const EPISODE_COUNTS: readonly (readonly [Volume, string])[] = [
  ['mini', 'До 26 серий'],
  ['some', 'До 100 серий'],
  ['many', 'Больше 100'],
];

function volumeMatches({ item, facts }: Card, volume: Volume): boolean {
  if (item.media !== 'tv') return false;
  if (item.kind === 'animseries') {
    if (!facts.episodes) return false;
    if (volume === 'mini') return facts.episodes <= 26;
    return volume === 'some' ? facts.episodes <= 100 : facts.episodes > 100;
  }
  const { seasons } = facts;
  if (volume === 'mini') return seasons === 1;
  return volume === 'some' ? seasons > 1 && seasons < 5 : seasons >= 5;
}

/**
 * What narrows a list of cards beyond its place. One choice of a row at most; the last five
 * are switches of their own. Each type has its own rows (`FILTERS`): a choice of a row the
 * type has not is no choice (`refineFor`).
 */
export interface Refine {
  /** A film's or a series' tone. */
  tone: Tone | null;
  /** A cartoon's mood. */
  mood: Mood | null;
  years: Years | null;
  /** A film's length. */
  length: Length | null;
  /** A series: an episode's length. */
  episode: Length | null;
  /** A series: how much of it there is. */
  volume: Volume | null;
  /** Acclaimed (`acclaimed`): «Признанное», an animated series' «Культовое». */
  best: boolean;
  /** Real events: a life or history, by IMDb's genres. */
  real: boolean;
  /** A series that has ended. */
  ended: boolean;
  /** Out in the last five years. */
  fresh: boolean;
  /** For laughs: a comedy by IMDb's genres. */
  funny: boolean;
}

export const NO_REFINE: Refine = {
  tone: null,
  mood: null,
  years: null,
  length: null,
  episode: null,
  volume: null,
  best: false,
  real: false,
  ended: false,
  fresh: false,
  funny: false,
};

type RowKey = 'tone' | 'mood' | 'years' | 'length' | 'episode' | 'volume';
type FlagKey = 'best' | 'real' | 'ended' | 'fresh' | 'funny';

interface Row {
  key: RowKey;
  label: string;
  choices: readonly (readonly [string, string])[];
}

/**
 * The filters of each type, as the user set them (24.12.2026): the rows, one choice in
 * each, and the switches of «Ещё». A cartoon has no switches; an animated series has no
 * mood: most of them are action adventures. A cartoon's audience and style, and telling
 * an anime, wait for the memory to know them.
 */
const FILTERS: Record<
  Kind,
  { rows: readonly Row[]; flags: readonly (readonly [FlagKey, string])[] }
> = {
  film: {
    rows: [
      { key: 'tone', label: 'Тон', choices: TONES },
      { key: 'years', label: 'Эпоха', choices: YEARS },
      { key: 'length', label: 'Хронометраж', choices: LENGTHS },
    ],
    flags: [
      ['best', 'Признанное'],
      ['real', 'На реальных событиях'],
    ],
  },
  series: {
    rows: [
      { key: 'tone', label: 'Тон', choices: TONES },
      { key: 'episode', label: 'Серия', choices: EPISODES },
      { key: 'volume', label: 'Объём', choices: SEASONS },
    ],
    flags: [
      ['best', 'Признанное'],
      ['ended', 'Завершён'],
    ],
  },
  cartoon: {
    rows: [
      { key: 'mood', label: 'Настроение', choices: MOODS },
      { key: 'years', label: 'Эпоха', choices: CARTOON_YEARS },
    ],
    flags: [],
  },
  animseries: {
    rows: [{ key: 'volume', label: 'Объём', choices: EPISODE_COUNTS }],
    flags: [
      ['best', 'Культовое'],
      ['ended', 'Завершён'],
      ['funny', 'Посмеяться'],
      ['fresh', 'Свежее'],
    ],
  },
};

/**
 * The choice a type keeps: that of its own rows and switches. Every type at once («Всё»)
 * has no filters at all.
 */
export function refineFor(r: Refine, kind: KindFilter): Refine {
  if (kind === 'all') return NO_REFINE;
  const { rows, flags } = FILTERS[kind];
  const kept: Refine = { ...NO_REFINE };
  for (const { key } of rows) Object.assign(kept, { [key]: r[key] });
  for (const [flag] of flags) kept[flag] = r[flag];
  return kept;
}

/** How many choices are made. */
export function countRefined(r: Refine): number {
  return Object.values(r).filter(Boolean).length;
}

export const isRefined = (r: Refine): boolean => countRefined(r) > 0;

/**
 * The score that makes a title acclaimed by itself: series are scored higher than films. A
 * cartoon has no such switch on the page (the user took «Культовое» off it, 24.12.2026).
 */
const ACCLAIMED: Record<Kind, number> = {
  film: 8,
  cartoon: 8,
  series: 8.5,
  animseries: 8.5,
};

/**
 * Acclaimed: an Oscar won, a place in the top of films or of series, or a high score. The
 * tops of cartoons and of animated series do not count: their 250th places are 6.9 and
 * 7.8 (the memory of December 2026), nearly every known one stands there. Nor does an
 * Emmy: it is known only of the cards the screen has shown. Nor a Golden Globe: the user
 * named the Oscar.
 */
function acclaimed(card: Card): boolean {
  if ((card.rating ?? 0) >= ACCLAIMED[card.item.kind]) return true;
  if (card.awards?.list.some((a) => a.name === 'oscar' && a.won)) return true;
  return (
    card.top !== null && (card.topKind === 'film' || card.topKind === 'series')
  );
}

/** «Свежее»: the last five years, this one among them. */
const FRESH_YEARS = 5;

function matches(card: Card, r: Refine, now: number): boolean {
  const { item, facts } = card;
  if (r.tone && toneOf(facts.genres) !== r.tone) return false;
  if (r.mood && !moodsOf(facts.genres).includes(r.mood)) return false;
  if (
    r.years &&
    (facts.year === null || yearsOf(facts.year, item.kind) !== r.years)
  ) {
    return false;
  }
  if (
    r.length &&
    !(item.media === 'movie' && within(facts.runtime, r.length, [100, 135]))
  ) {
    return false;
  }
  if (
    r.episode &&
    !(item.media === 'tv' && within(facts.runtime, r.episode, [30, 60]))
  ) {
    return false;
  }
  if (r.volume && !volumeMatches(card, r.volume)) return false;
  if (r.best && !acclaimed(card)) return false;
  if (r.real && !has(facts.genres, 'History', 'Biography')) return false;
  if (r.ended && !(item.media === 'tv' && typeof facts.ended === 'number')) {
    return false;
  }
  if (r.fresh && !(facts.year !== null && facts.year > now - FRESH_YEARS)) {
    return false;
  }
  if (r.funny && !has(facts.genres, 'Comedy')) return false;
  return true;
}

/** The year «Свежее» counts from: one for the session. */
const THIS_YEAR = new Date().getFullYear();

/** The cards a choice leaves, in their order; the same list when nothing is chosen. */
export function refineCards(
  cards: readonly Card[],
  r: Refine,
  now = THIS_YEAR,
): readonly Card[] {
  return isRefined(r) ? cards.filter((c) => matches(c, r, now)) : cards;
}

/**
 * How many cards each type would show: its own under the choices it keeps (`refineFor`),
 * «Всё» the whole list. The counts of a type's tabs.
 */
export function countKinds(
  cards: readonly Card[],
  r: Refine = NO_REFINE,
  now = THIS_YEAR,
): Record<KindFilter, number> {
  const counts = Object.fromEntries(
    KIND_FILTERS.map(([kd]) => [kd, 0]),
  ) as Record<KindFilter, number>;
  counts.all = cards.length;
  for (const [kind] of KIND_FILTERS) {
    if (kind === 'all') continue;
    const kept = refineFor(r, kind);
    for (const card of cards) {
      if (card.item.kind === kind && matches(card, kept, now)) counts[kind]++;
    }
  }
  return counts;
}

/** A film's minutes; a series after every film, by its episodes; unknown last. */
function lengthKey({ item, facts }: Card): number {
  if (item.media === 'tv') {
    return facts.episodes || facts.seasons
      ? 1e6 + facts.episodes + facts.seasons * 1e3
      : Infinity;
  }
  return facts.runtime || Infinity;
}

const COMPARE: Record<
  Exclude<Order, 'recent'>,
  (a: Card, b: Card) => number
> = {
  score: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  year: (a, b) => (b.facts.year ?? -1) - (a.facts.year ?? -1),
  length: (a, b) => {
    const [x, y] = [lengthKey(a), lengthKey(b)];
    return x === y ? 0 : x - y;
  },
};

/** The cards in an order; equal ones stay as they came. */
export function sortCards(
  cards: readonly Card[],
  order: Order,
): readonly Card[] {
  return order === 'recent' ? cards : [...cards].sort(COMPARE[order]);
}

/** A choice as a button: what it would leave, and the choice a click makes. */
export interface Chip {
  key: string;
  label: string;
  /** How many cards the list shows with it chosen, in place of its row's choice. */
  count: number;
  selected: boolean;
  /** The choice with it, or without it when it is chosen. */
  next: Refine;
}

export interface ChipGroup {
  key: RowKey | 'more';
  label: string;
  chips: Chip[];
}

/**
 * The rows of choices of a type over its cards: every choice of a row, with how many cards
 * it would leave under the other rows. A row no card has a choice of is left out (the
 * memory may not know an episode's minutes yet), unless a choice of it is made: that one
 * must be there to take off. Every type at once has no rows.
 */
export function chipGroups(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
  now = THIS_YEAR,
): ChipGroup[] {
  if (kind === 'all') return [];
  const { rows, flags } = FILTERS[kind];
  const count = (next: Refine) =>
    cards.reduce((n, c) => n + (matches(c, next, now) ? 1 : 0), 0);
  /** A choice by itself fits some card of the list. */
  const alive = (alone: Partial<Refine>) =>
    cards.some((c) => matches(c, { ...NO_REFINE, ...alone }, now));

  const groups: (ChipGroup & { live: boolean })[] = rows.map((row) => ({
    key: row.key,
    label: row.label,
    live: row.choices.some(
      ([value]) => r[row.key] === value || alive({ [row.key]: value }),
    ),
    chips: row.choices.map(([value, label]) => ({
      key: value,
      label,
      selected: r[row.key] === value,
      count: count({ ...r, [row.key]: value }),
      next: { ...r, [row.key]: r[row.key] === value ? null : value },
    })),
  }));
  groups.push({
    key: 'more',
    label: 'Ещё',
    live: flags.some(([flag]) => r[flag] || alive({ [flag]: true })),
    chips: flags.map(([flag, label]) => ({
      key: flag,
      label,
      selected: r[flag],
      count: count({ ...r, [flag]: true }),
      next: { ...r, [flag]: !r[flag] },
    })),
  });
  return groups
    .filter((g) => g.live)
    .map(({ key, label, chips }) => ({ key, label, chips }));
}

/** A choice and an order in an address: only what is chosen. */
export interface RefineSearch {
  by?: Exclude<Order, 'recent'>;
  tone?: Tone;
  mood?: Mood;
  year?: Years;
  len?: Length;
  /** An episode's length. */
  ep?: Length;
  vol?: Volume;
  /** Acclaimed (`top` is the catalog's place). */
  best?: true;
  real?: true;
  ended?: true;
  fresh?: true;
  funny?: true;
}

export const REFINE_KEYS = [
  'by',
  'tone',
  'mood',
  'year',
  'len',
  'ep',
  'vol',
  'best',
  'real',
  'ended',
  'fresh',
  'funny',
] as const satisfies readonly (keyof RefineSearch)[];

export function writeRefine(r: Refine, order: Order): RefineSearch {
  const s: RefineSearch = {};
  if (order !== 'recent') s.by = order;
  if (r.tone) s.tone = r.tone;
  if (r.mood) s.mood = r.mood;
  if (r.years) s.year = r.years;
  if (r.length) s.len = r.length;
  if (r.episode) s.ep = r.episode;
  if (r.volume) s.vol = r.volume;
  if (r.best) s.best = true;
  if (r.real) s.real = true;
  if (r.ended) s.ended = true;
  if (r.fresh) s.fresh = true;
  if (r.funny) s.funny = true;
  return s;
}

const oneOf = <T extends string>(
  choices: readonly (readonly [T, string])[],
  raw: unknown,
): T | null => choices.find(([c]) => c === raw)?.[0] ?? null;

/**
 * The choice and the order of a parsed address; what it does not know is dropped, the
 * choices of the filters before these among it (the five moods of a film, a series of one
 * season).
 */
export function readRefine(raw: Record<string, unknown>): {
  refine: Refine;
  order: Order;
} {
  return {
    order: oneOf(ORDERS, raw.by) ?? 'recent',
    refine: {
      tone: oneOf(TONES, raw.tone),
      mood: oneOf(MOODS, raw.mood),
      years: oneOf(YEARS, raw.year),
      length: oneOf(LENGTHS, raw.len),
      episode: oneOf(EPISODES, raw.ep),
      volume: oneOf(SEASONS, raw.vol),
      best: raw.best === true,
      real: raw.real === true,
      ended: raw.ended === true,
      fresh: raw.fresh === true,
      funny: raw.funny === true,
    },
  };
}
