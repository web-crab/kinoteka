import type { Card } from './card';
import { KIND_FILTERS } from './labels';
import { genreName } from './titleMeta';
import type { KindFilter } from './types';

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

/** Something easy to watch, or something serious: told by the genres. */
export type Mood = 'light' | 'heavy';

const MOODS: readonly (readonly [Mood, string])[] = [
  ['light', 'Полегче'],
  ['heavy', 'Посерьёзнее'],
];

const LIGHT = new Set([
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Family',
  'Fantasy',
  'Music',
  'Musical',
  'Romance',
  'Sci-Fi',
  'Sport',
]);
const HEAVY = new Set([
  'Biography',
  'Crime',
  'Documentary',
  'Drama',
  'Film-Noir',
  'History',
  'Horror',
  'Mystery',
  'Thriller',
  'War',
  'Western',
]);

/**
 * The mood of IMDb's genres: heavy when the heavy ones are no fewer than the light ones
 * (a comedy counts as two light ones), else light; null when none of them is known.
 */
export function moodOf(genres: readonly string[]): Mood | null {
  let light = 0;
  let heavy = 0;
  for (const g of genres) {
    if (LIGHT.has(g)) light += g === 'Comedy' ? 2 : 1;
    else if (HEAVY.has(g)) heavy++;
  }
  if (heavy && heavy >= light) return 'heavy';
  return light ? 'light' : null;
}

/** Before 1990, 1990–2014, 2015 and later. */
export type Years = 'old' | 'mid' | 'new';

const YEARS: readonly (readonly [Years, string])[] = [
  ['old', 'До 1990'],
  ['mid', '1990–2014'],
  ['new', '2015 и новее'],
];

const yearsOf = (year: number): Years =>
  year < 1990 ? 'old' : year < 2015 ? 'mid' : 'new';

/** A film up to 1 h 45, up to 2 h 15, longer; a series of one season. */
export type Length = 'short' | 'mid' | 'long' | 'season';

const LENGTHS: readonly (readonly [Length, string])[] = [
  ['short', 'До 1 ч 45 мин'],
  ['mid', 'До 2 ч 15 мин'],
  ['long', 'Длинные'],
  ['season', '1 сезон'],
];

type Flag = 'award' | 'top' | 'ended';

const FLAGS: readonly (readonly [Flag, string])[] = [
  ['award', 'С наградами'],
  ['top', 'Из топ-250'],
  ['ended', 'Сериал закончен'],
];

/**
 * What narrows a list of cards beyond its place: any list, the catalog's or not. One
 * choice of a row at most; the last three are switches of their own.
 */
export interface Refine {
  mood: Mood | null;
  /** One of IMDb's genres («Comedy»). */
  genre: string | null;
  years: Years | null;
  length: Length | null;
  /** An award won: an Oscar, a series' Emmy once it is known. */
  award: boolean;
  /** A place in the top 250 of its type. */
  top: boolean;
  /** A series that has ended. */
  ended: boolean;
}

export const NO_REFINE: Refine = {
  mood: null,
  genre: null,
  years: null,
  length: null,
  award: false,
  top: false,
  ended: false,
};

/** How many choices are made. */
export function countRefined(r: Refine): number {
  return [r.mood, r.genre, r.years, r.length, r.award, r.top, r.ended].filter(
    Boolean,
  ).length;
}

export const isRefined = (r: Refine): boolean => countRefined(r) > 0;

function lengthMatches({ item, facts }: Card, length: Length): boolean {
  if (item.media === 'tv') return length === 'season' && facts.seasons === 1;
  if (!facts.runtime) return false;
  if (length === 'short') return facts.runtime <= 105;
  if (length === 'mid') return facts.runtime <= 135;
  return length === 'long' && facts.runtime > 135;
}

function matches(card: Card, r: Refine): boolean {
  const { facts } = card;
  if (r.mood && moodOf(facts.genres) !== r.mood) return false;
  if (r.genre && !facts.genres.includes(r.genre)) return false;
  if (r.years && (facts.year === null || yearsOf(facts.year) !== r.years)) {
    return false;
  }
  if (r.length && !lengthMatches(card, r.length)) return false;
  if (r.award && !card.award?.won) return false;
  if (r.top && card.top === null) return false;
  if (
    r.ended &&
    !(card.item.media === 'tv' && typeof facts.ended === 'number')
  ) {
    return false;
  }
  return true;
}

/** The cards a choice leaves, in their order; the same list when nothing is chosen. */
export function refineCards(
  cards: readonly Card[],
  r: Refine,
): readonly Card[] {
  return isRefined(r) ? cards.filter((c) => matches(c, r)) : cards;
}

/** How many of the cards each type would show: the counts of a type's choice. */
export function countKinds(cards: readonly Card[]): Record<KindFilter, number> {
  const counts = Object.fromEntries(
    KIND_FILTERS.map(([kd]) => [kd, 0]),
  ) as Record<KindFilter, number>;
  for (const { item } of cards) {
    counts.all++;
    counts[item.kind]++;
  }
  return counts;
}

const collator = new Intl.Collator('ru');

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
  key: 'mood' | 'genre' | 'years' | 'length' | 'more';
  label: string;
  chips: Chip[];
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The rows of choices over a list of cards. Every choice of a row is there, with how many
 * cards it would leave under the other rows; of the genres, only those that leave
 * something, the frequent first, and the chosen one.
 */
export function chipGroups(cards: readonly Card[], r: Refine): ChipGroup[] {
  const count = (next: Refine) => refineCards(cards, next).length;
  const row = <K extends 'mood' | 'years' | 'length'>(
    key: K,
    choices: readonly (readonly [NonNullable<Refine[K]>, string])[],
  ): Chip[] =>
    choices.map(([value, label]) => ({
      key: value,
      label,
      selected: r[key] === value,
      count: count({ ...r, [key]: value }),
      next: { ...r, [key]: r[key] === value ? null : value },
    }));

  const genreKeys = new Set(cards.flatMap((c) => c.facts.genres));
  if (r.genre) genreKeys.add(r.genre);
  const genres = [...genreKeys]
    .filter(genreName)
    .map((g) => ({
      key: g,
      label: capital(genreName(g)!),
      selected: r.genre === g,
      count: count({ ...r, genre: g }),
      next: { ...r, genre: r.genre === g ? null : g },
    }))
    .filter((c) => c.count || c.selected)
    .sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));

  return [
    { key: 'mood', label: 'Настроение', chips: row('mood', MOODS) },
    { key: 'genre', label: 'Жанр', chips: genres },
    { key: 'years', label: 'Год', chips: row('years', YEARS) },
    { key: 'length', label: 'Длительность', chips: row('length', LENGTHS) },
    {
      key: 'more',
      label: 'Ещё',
      chips: FLAGS.map(([flag, label]) => ({
        key: flag,
        label,
        selected: r[flag],
        count: count({ ...r, [flag]: true }),
        next: { ...r, [flag]: !r[flag] },
      })),
    },
  ];
}

/** A choice and an order in an address: only what is chosen. */
export interface RefineSearch {
  by?: Exclude<Order, 'recent'>;
  mood?: Mood;
  genre?: string;
  year?: Years;
  len?: Length;
  award?: true;
  /** A place in a top 250 (`top` is the catalog's place). */
  best?: true;
  ended?: true;
}

export const REFINE_KEYS = [
  'by',
  'mood',
  'genre',
  'year',
  'len',
  'award',
  'best',
  'ended',
] as const satisfies readonly (keyof RefineSearch)[];

export function writeRefine(r: Refine, order: Order): RefineSearch {
  const s: RefineSearch = {};
  if (order !== 'recent') s.by = order;
  if (r.mood) s.mood = r.mood;
  if (r.genre) s.genre = r.genre;
  if (r.years) s.year = r.years;
  if (r.length) s.len = r.length;
  if (r.award) s.award = true;
  if (r.top) s.best = true;
  if (r.ended) s.ended = true;
  return s;
}

const oneOf = <T extends string>(
  choices: readonly (readonly [T, string])[],
  raw: unknown,
): T | null => choices.find(([c]) => c === raw)?.[0] ?? null;

/** The choice and the order of a parsed address; what it does not know is dropped. */
export function readRefine(raw: Record<string, unknown>): {
  refine: Refine;
  order: Order;
} {
  return {
    order: oneOf(ORDERS, raw.by) ?? 'recent',
    refine: {
      mood: oneOf(MOODS, raw.mood),
      genre:
        typeof raw.genre === 'string' && genreName(raw.genre) !== undefined
          ? raw.genre
          : null,
      years: oneOf(YEARS, raw.year),
      length: oneOf(LENGTHS, raw.len),
      award: raw.award === true,
      top: raw.best === true,
      ended: raw.ended === true,
    },
  };
}
