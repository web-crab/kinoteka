import type { Card } from './card';
import { KIND_FILTERS } from './labels';
import { genreName } from './titleMeta';
import type { KindFilter } from './types';

/**
 * The order of a list of cards. `recent` is the order the list comes in: a catalog list
 * comes the last changed first, a top by its places.
 */
export type Order = 'recent' | 'score' | 'year' | 'length' | 'name';

export const ORDERS: readonly (readonly [Order, string])[] = [
  ['recent', 'Недавние'],
  ['score', 'По оценке'],
  ['year', 'По году'],
  ['length', 'По длительности'],
  ['name', 'По названию'],
];

/** A film up to 1 h 40, up to 2 h 15, longer; a series of one season, of ten episodes at most. */
export type Length = 'short' | 'mid' | 'long' | 'season' | 'ep10';

const LENGTHS: readonly (readonly [Length, string])[] = [
  ['short', 'до 1 ч 40'],
  ['mid', 'до 2 ч 15'],
  ['long', 'длинные'],
  ['season', 'один сезон'],
  ['ep10', 'до 10 серий'],
];

const SCORES = [7, 8] as const;

/** What narrows a list of cards beyond its place: any list, the catalog's or not. */
export interface Refine {
  /** IMDb's genres («Comedy»); a card has every one of them. */
  genres: string[];
  /** The first years of decades, 0 for everything before 1980; a card is of any of them. */
  decades: number[];
  /** IMDb's score from; null any. */
  min: number | null;
  length: Length | null;
  /** A series that has ended. */
  ended: boolean;
  /** A film that won an Oscar. */
  oscar: boolean;
  /** A place in the top 250 of its type. */
  top: boolean;
}

export const NO_REFINE: Refine = {
  genres: [],
  decades: [],
  min: null,
  length: null,
  ended: false,
  oscar: false,
  top: false,
};

export function isRefined(r: Refine): boolean {
  return (
    r.genres.length > 0 ||
    r.decades.length > 0 ||
    r.min !== null ||
    r.length !== null ||
    r.ended ||
    r.oscar ||
    r.top
  );
}

const FIRST_DECADE = 1980;

const decadeOf = (year: number): number =>
  year < FIRST_DECADE ? 0 : Math.floor(year / 10) * 10;

function decadeLabel(decade: number): string {
  if (!decade) return `до ${FIRST_DECADE}`;
  return decade < 2000 ? `${decade % 100}-е` : `${decade}-е`;
}

function lengthMatches({ item, facts }: Card, length: Length): boolean {
  if (item.media === 'tv') {
    if (length === 'season') return facts.seasons === 1;
    return length === 'ep10' && facts.episodes > 0 && facts.episodes <= 10;
  }
  if (!facts.runtime) return false;
  if (length === 'short') return facts.runtime <= 100;
  if (length === 'mid') return facts.runtime <= 135;
  return length === 'long' && facts.runtime > 135;
}

function matches(card: Card, r: Refine): boolean {
  const { facts } = card;
  if (!r.genres.every((g) => facts.genres.includes(g))) return false;
  if (
    r.decades.length &&
    (facts.year === null || !r.decades.includes(decadeOf(facts.year)))
  ) {
    return false;
  }
  if (
    r.min !== null &&
    !(typeof card.rating === 'number' && card.rating >= r.min)
  ) {
    return false;
  }
  if (r.length && !lengthMatches(card, r.length)) return false;
  if (
    r.ended &&
    !(card.item.media === 'tv' && typeof facts.ended === 'number')
  ) {
    return false;
  }
  if (r.oscar && !(card.award?.name === 'oscar' && card.award.won))
    return false;
  if (r.top && card.top === null) return false;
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
  name: (a, b) => collator.compare(a.item.title, b.item.title),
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
  /** How many cards the list shows with it chosen. */
  count: number;
  selected: boolean;
  /** The choice with it, or without it when it is chosen. */
  next: Refine;
}

export interface ChipGroup {
  key: 'genre' | 'decade' | 'score' | 'length' | 'more';
  label: string;
  chips: Chip[];
}

const toggled = <T>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/**
 * What a list of cards can be narrowed by, with counts: only what leaves something, and
 * what is chosen. A genre counts the cards one more genre leaves; a decade, a score and a
 * length count as the only one of their group, under the other choices.
 */
export function chipGroups(cards: readonly Card[], r: Refine): ChipGroup[] {
  const count = (next: Refine) => refineCards(cards, next).length;
  const kept = (chips: Chip[]) => chips.filter((c) => c.count || c.selected);

  const genreKeys = [...new Set(cards.flatMap((c) => c.facts.genres))].filter(
    genreName,
  );
  const genres = kept(
    genreKeys.map((g) => {
      const selected = r.genres.includes(g);
      return {
        key: g,
        label: genreName(g)!,
        selected,
        count: selected ? count(r) : count({ ...r, genres: [...r.genres, g] }),
        next: { ...r, genres: toggled(r.genres, g) },
      };
    }),
  ).sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));

  const decadeKeys = [
    ...new Set([
      ...cards.flatMap((c) =>
        c.facts.year === null ? [] : decadeOf(c.facts.year),
      ),
      ...r.decades,
    ]),
  ].sort((a, b) => a - b);
  const decades = kept(
    decadeKeys.map((d) => ({
      key: String(d),
      label: decadeLabel(d),
      selected: r.decades.includes(d),
      count: count({ ...r, decades: [d] }),
      next: { ...r, decades: toggled(r.decades, d).sort((a, b) => a - b) },
    })),
  );

  const scores = kept(
    SCORES.map((min) => ({
      key: String(min),
      label: `${min}+`,
      selected: r.min === min,
      count: count({ ...r, min }),
      next: { ...r, min: r.min === min ? null : min },
    })),
  );

  const lengths = kept(
    LENGTHS.map(([length, label]) => ({
      key: length,
      label,
      selected: r.length === length,
      count: count({ ...r, length }),
      next: { ...r, length: r.length === length ? null : length },
    })),
  );

  const more = kept(
    FLAGS.map(([flag, label]) => ({
      key: flag,
      label,
      selected: r[flag],
      count: count({ ...r, [flag]: true }),
      next: { ...r, [flag]: !r[flag] },
    })),
  );

  const groups: ChipGroup[] = [
    { key: 'genre', label: 'Жанр', chips: genres },
    { key: 'decade', label: 'Годы', chips: decades },
    { key: 'score', label: 'Оценка', chips: scores },
    { key: 'length', label: 'Длительность', chips: lengths },
    { key: 'more', label: 'Ещё', chips: more },
  ];
  return groups.filter((g) => g.chips.length);
}

const FLAGS: readonly (readonly ['ended' | 'oscar' | 'top', string])[] = [
  ['ended', 'Сериал закончен'],
  ['oscar', 'С «Оскаром»'],
  ['top', 'Из топ-250'],
];

/** Every choice made, by name, each leading to the choice without it: the line over a list. */
export function activeChips(r: Refine): Pick<Chip, 'key' | 'label' | 'next'>[] {
  return [
    ...r.genres.map((g) => ({
      key: `genre:${g}`,
      label: genreName(g) ?? g,
      next: { ...r, genres: r.genres.filter((x) => x !== g) },
    })),
    ...r.decades.map((d) => ({
      key: `decade:${d}`,
      label: decadeLabel(d),
      next: { ...r, decades: r.decades.filter((x) => x !== d) },
    })),
    ...(r.min === null
      ? []
      : [{ key: 'score', label: `${r.min}+`, next: { ...r, min: null } }]),
    ...LENGTHS.filter(([length]) => length === r.length).map(([, label]) => ({
      key: 'length',
      label,
      next: { ...r, length: null },
    })),
    ...FLAGS.filter(([flag]) => r[flag]).map(([flag, label]) => ({
      key: flag,
      label,
      next: { ...r, [flag]: false },
    })),
  ];
}

/** A choice and an order in an address: only what is chosen. */
export interface RefineSearch {
  by?: Exclude<Order, 'recent'>;
  genre?: string[];
  dec?: number[];
  min?: number;
  len?: Length;
  ended?: true;
  oscar?: true;
  /** A place in a top 250 (`top` is the catalog's place). */
  best?: true;
}

export const REFINE_KEYS = [
  'by',
  'genre',
  'dec',
  'min',
  'len',
  'ended',
  'oscar',
  'best',
] as const satisfies readonly (keyof RefineSearch)[];

export function writeRefine(r: Refine, order: Order): RefineSearch {
  const s: RefineSearch = {};
  if (order !== 'recent') s.by = order;
  if (r.genres.length) s.genre = r.genres;
  if (r.decades.length) s.dec = r.decades;
  if (r.min !== null) s.min = r.min;
  if (r.length) s.len = r.length;
  if (r.ended) s.ended = true;
  if (r.oscar) s.oscar = true;
  if (r.top) s.best = true;
  return s;
}

const list = (raw: unknown): unknown[] =>
  Array.isArray(raw) ? [...new Set(raw as unknown[])] : [];

/** The choice and the order of a parsed address; what it does not know is dropped. */
export function readRefine(raw: Record<string, unknown>): {
  refine: Refine;
  order: Order;
} {
  const order = ORDERS.find(([o]) => o === raw.by)?.[0] ?? 'recent';
  return {
    order,
    refine: {
      genres: list(raw.genre).filter(
        (g): g is string => typeof g === 'string' && genreName(g) !== undefined,
      ),
      decades: list(raw.dec).filter(
        (d): d is number =>
          typeof d === 'number' &&
          (d === 0 || (d >= FIRST_DECADE && d < 2100 && d % 10 === 0)),
      ),
      min: SCORES.find((s) => s === raw.min) ?? null,
      length: LENGTHS.find(([l]) => l === raw.len)?.[0] ?? null,
      ended: raw.ended === true,
      oscar: raw.oscar === true,
      top: raw.best === true,
    },
  };
}
