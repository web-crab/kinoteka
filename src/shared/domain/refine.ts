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
 * The tone of a title, told by IMDb's genres (three of a title at most). Each title has
 * exactly one, so the three choices split a list between them (the user's call,
 * 24.12.2026: the five moods before it left a plain drama and a crime drama out).
 */
export type Tone = 'light' | 'tense' | 'serious';

const TONES: readonly (readonly [Tone, string])[] = [
  ['light', 'Лёгкий'],
  ['tense', 'Напряжённый'],
  ['serious', 'Серьёзный'],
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

/** Whom a cartoon or an animated series is for. */
export type Age = 'kids' | 'six' | 'adult';

const AGES: readonly (readonly [Age, string])[] = [
  ['kids', 'Малышам'],
  ['six', '6+'],
  ['adult', '18+'],
];

/**
 * Whom a title is for by its age mark (`Facts.age`): the little ones (0+), six and older
 * (6+ and 12+), grown-ups (16+ and 18+). No mark, no one.
 */
export function ageOf(age: number | null): Age | null {
  if (age === null) return null;
  if (age < 6) return 'kids';
  return age < 16 ? 'six' : 'adult';
}

/**
 * The years, the marks a type's own. A film: before 1990, 1990–2014, 2015 and later. A
 * cartoon: before 2000, the 2000s, the 2010s, 2020 and later.
 */
export type Years = 'old' | 'mid' | 'new' | '00s' | '10s';

const YEARS: readonly (readonly [Years, string])[] = [
  ['old', 'До 1990'],
  ['mid', '1990–2014'],
  ['new', '2015+'],
];
const CARTOON_YEARS: readonly (readonly [Years, string])[] = [
  ['old', 'До 2000'],
  ['00s', '2000-е'],
  ['10s', '2010-е'],
  ['new', '2020+'],
];

function yearsOf(year: number, kind: Kind): Years {
  if (kind !== 'cartoon')
    return year < 1990 ? 'old' : year < 2015 ? 'mid' : 'new';
  if (year < 2000) return 'old';
  return year < 2010 ? '00s' : year < 2020 ? '10s' : 'new';
}

/** Short: a film up to 1 h 40, a series of episodes up to half an hour. */
export type Length = 'short';

const LENGTHS: readonly (readonly [Length, string])[] = [
  ['short', 'До 1 ч 40 мин'],
];
const EPISODES: readonly (readonly [Length, string])[] = [
  ['short', 'Серии до 30 мин'],
];

/** Known minutes up to a mark. */
const upTo = (minutes: number, mark: number) => minutes > 0 && minutes <= mark;

/**
 * How much of a series there is. A series: one season («Мини»). An animated series by its
 * episodes, fewer than 30 or 30 and more: IMDb counts a long anime as one season (220
 * episodes of one, on the datasets of December 2026).
 */
export type Volume = 'mini' | 'few' | 'many';

const SEASONS: readonly (readonly [Volume, string])[] = [['mini', 'Мини']];
const EPISODE_COUNTS: readonly (readonly [Volume, string])[] = [
  ['few', 'До 30 серий'],
  ['many', '30+ серий'],
];

function volumeMatches({ item, facts }: Card, volume: Volume): boolean {
  if (item.media !== 'tv') return false;
  if (volume === 'mini') return facts.seasons === 1;
  if (!facts.episodes) return false;
  return volume === 'few' ? facts.episodes < 30 : facts.episodes >= 30;
}

/**
 * What narrows a list of cards beyond its place: one choice of a group at most, and the
 * switches. Each type has its own (`FILTERS`): a choice the type has not is no choice
 * (`refineFor`).
 */
export interface Refine {
  tone: Tone | null;
  /** Whom a cartoon or an animated series is for. */
  age: Age | null;
  years: Years | null;
  /** A film: a short one. */
  length: Length | null;
  /** A series: of short episodes. */
  episode: Length | null;
  /** A series: how much of it there is. */
  volume: Volume | null;
  /** Acclaimed (`acclaimed`): «Признан». */
  best: boolean;
  /** Real events: a life or history, by IMDb's genres. */
  real: boolean;
  /** A series that has ended. */
  ended: boolean;
}

export const NO_REFINE: Refine = {
  tone: null,
  age: null,
  years: null,
  length: null,
  episode: null,
  volume: null,
  best: false,
  real: false,
  ended: false,
};

type ChoiceKey = 'tone' | 'age' | 'years' | 'length' | 'episode' | 'volume';
type FlagKey = 'best' | 'real' | 'ended';

/**
 * A chip or a few joined ones of the filters' row: a group one choice is made of (a group
 * of one choice is a switch), or a switch of its own (`flag`).
 */
interface Part {
  key: ChoiceKey | FlagKey;
  /** What the group chooses, for a screen reader. */
  label: string;
  choices: readonly (readonly [string, string])[];
  flag: boolean;
  /** Shown only where the row has room for it: the user's «если влезет». */
  spare?: boolean;
}

const group = (
  key: ChoiceKey,
  label: string,
  choices: Part['choices'],
): Part => ({ key, label, choices, flag: false });
const flag = (key: FlagKey, label: string, spare = false): Part => ({
  key,
  label,
  choices: [[key, label]],
  flag: true,
  spare,
});

const TONE = group('tone', 'Тон', TONES);
const AGE = group('age', 'Возраст', AGES);
const BEST = flag('best', 'Признан');
const ENDED = flag('ended', 'Завершён');

/**
 * The filters of each type in the order of their row, as the user set them (24.12.2026):
 * what tells the titles apart most comes first, «Признан» second in every type. Every type
 * at once has the two that fit any title.
 */
const FILTERS: Record<KindFilter, readonly Part[]> = {
  all: [TONE, BEST],
  film: [
    TONE,
    BEST,
    group('length', 'Длина', LENGTHS),
    group('years', 'Эпоха', YEARS),
    flag('real', 'На реальных событиях', true),
  ],
  series: [
    TONE,
    BEST,
    group('volume', 'Объём', SEASONS),
    group('episode', 'Серия', EPISODES),
    ENDED,
  ],
  cartoon: [AGE, BEST, group('years', 'Эпоха', CARTOON_YEARS)],
  animseries: [AGE, BEST, group('volume', 'Объём', EPISODE_COUNTS), ENDED],
};

/**
 * Whether a card carries what a filter reads. A group none of the list's cards knows of is
 * left out of the row (the memory has no ages yet, or no minutes of an episode); one they
 * know of stays, its choices that fit nothing among them.
 */
const KNOWN: Record<ChoiceKey | FlagKey, (card: Card) => boolean> = {
  tone: ({ facts }) => facts.genres.length > 0,
  age: ({ facts }) => facts.age !== null,
  years: ({ facts }) => facts.year !== null,
  length: ({ item, facts }) => item.media === 'movie' && facts.runtime > 0,
  episode: ({ item, facts }) => item.media === 'tv' && facts.runtime > 0,
  volume: ({ item, facts }) =>
    item.media === 'tv' && (facts.seasons > 0 || facts.episodes > 0),
  // A place in a top and the prizes are the memory's: without it nothing is known.
  best: ({ rating }) => rating !== undefined,
  real: ({ facts }) => facts.genres.length > 0,
  ended: ({ item, facts }) => item.media === 'tv' && facts.ended !== undefined,
};

/** A choice of a part made, the group's other one replaced; and taken off. */
const put = (r: Refine, part: Part, value: string): Refine =>
  ({ ...r, [part.key]: part.flag ? true : value }) as Refine;
const off = (r: Refine, part: Part): Refine =>
  ({ ...r, [part.key]: NO_REFINE[part.key] }) as Refine;
const chosen = (r: Refine, part: Part, value: string): boolean =>
  part.flag ? r[part.key] === true : r[part.key] === value;

/** The choice a type keeps: that of its own groups and switches. */
export function refineFor(r: Refine, kind: KindFilter): Refine {
  let kept = NO_REFINE;
  for (const part of FILTERS[kind]) {
    for (const [value] of part.choices) {
      if (chosen(r, part, value)) kept = put(kept, part, value);
    }
  }
  return kept;
}

/** How many choices are made. */
export function countRefined(r: Refine): number {
  return Object.values(r).filter(Boolean).length;
}

export const isRefined = (r: Refine): boolean => countRefined(r) > 0;

/**
 * How far down a top a place still tells: the tops of cartoons and of animated series go
 * low (their 250th places are 6.9 and 7.8, the memory of December 2026: nearly every known
 * one stands there), so only their first hundred counts.
 */
const TOP_PLACES: Record<KindFilter, number> = {
  all: 250,
  film: 250,
  series: 250,
  cartoon: 100,
  animseries: 100,
};

/**
 * Acclaimed, the user's rule (24.12.2026): a place in a top or a prize won; a score alone
 * says nothing. A prize is an Oscar or a Golden Globe, which the memory knows of every
 * title; an Emmy is known only of the cards the screen has shown, and a list must not
 * change under the eyes.
 */
function acclaimed(card: Card): boolean {
  if (card.awards?.list.some((a) => a.won && a.name !== 'emmy')) return true;
  return (
    card.top !== null &&
    card.topKind !== null &&
    card.top <= TOP_PLACES[card.topKind]
  );
}

function matches(card: Card, r: Refine): boolean {
  const { item, facts } = card;
  if (r.tone && toneOf(facts.genres) !== r.tone) return false;
  if (r.age && ageOf(facts.age) !== r.age) return false;
  if (
    r.years &&
    (facts.year === null || yearsOf(facts.year, item.kind) !== r.years)
  ) {
    return false;
  }
  if (r.length && !(item.media === 'movie' && upTo(facts.runtime, 100))) {
    return false;
  }
  if (r.episode && !(item.media === 'tv' && upTo(facts.runtime, 30))) {
    return false;
  }
  if (r.volume && !volumeMatches(card, r.volume)) return false;
  if (r.best && !acclaimed(card)) return false;
  if (r.real && !has(facts.genres, 'History', 'Biography')) return false;
  if (r.ended && !(item.media === 'tv' && typeof facts.ended === 'number')) {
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

/**
 * How many cards each type would show: its own, and «Всё» all of them, under the choices
 * the type keeps (`refineFor`). The counts of a type's tabs.
 */
export function countKinds(
  cards: readonly Card[],
  r: Refine = NO_REFINE,
): Record<KindFilter, number> {
  const counts = Object.fromEntries(
    KIND_FILTERS.map(([kd]) => [kd, 0]),
  ) as Record<KindFilter, number>;
  for (const [kind] of KIND_FILTERS) {
    const kept = refineFor(r, kind);
    for (const card of cards) {
      if ((kind === 'all' || card.item.kind === kind) && matches(card, kept)) {
        counts[kind]++;
      }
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
  /** How many cards the list shows with it chosen, in place of its group's choice. */
  count: number;
  selected: boolean;
  /** The choice with it, or without it when it is chosen. */
  next: Refine;
}

/** A group of the row: a few chips one is chosen of, or one chip, a switch. */
export interface ChipGroup {
  key: ChoiceKey | FlagKey;
  /** What it chooses, for a screen reader: «Тон»; a switch's own words. */
  label: string;
  /** The row goes without it where it has no room for it. */
  spare: boolean;
  chips: Chip[];
}

/**
 * The filters' row of a type over its cards, in the row's order: every choice with how
 * many cards it would leave under the other groups' choices; one that would leave none
 * keeps its place, so the row is the same in every list. A group the cards know nothing of
 * (`KNOWN`) is left out, unless a choice of it is made: that one must be there to take off.
 */
export function chipGroups(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
): ChipGroup[] {
  const count = (next: Refine) =>
    cards.reduce((n, c) => n + (matches(c, next) ? 1 : 0), 0);
  return FILTERS[kind]
    .filter(
      (part) =>
        cards.some(KNOWN[part.key]) ||
        part.choices.some(([value]) => chosen(r, part, value)),
    )
    .map((part) => ({
      key: part.key,
      label: part.label,
      spare: part.spare === true,
      chips: part.choices.map(([value, label]) => {
        const selected = chosen(r, part, value);
        return {
          key: value,
          label,
          selected,
          count: count(put(r, part, value)),
          next: selected ? off(r, part) : put(r, part, value),
        };
      }),
    }));
}

/** A choice and an order in an address: only what is chosen. */
export interface RefineSearch {
  by?: Exclude<Order, 'recent'>;
  tone?: Tone;
  age?: Age;
  year?: Years;
  /** A short film. */
  len?: Length;
  /** Short episodes. */
  ep?: Length;
  vol?: Volume;
  /** Acclaimed (`top` is the catalog's place). */
  best?: true;
  real?: true;
  ended?: true;
}

export const REFINE_KEYS = [
  'by',
  'tone',
  'age',
  'year',
  'len',
  'ep',
  'vol',
  'best',
  'real',
  'ended',
] as const satisfies readonly (keyof RefineSearch)[];

export function writeRefine(r: Refine, order: Order): RefineSearch {
  const s: RefineSearch = {};
  if (order !== 'recent') s.by = order;
  if (r.tone) s.tone = r.tone;
  if (r.age) s.age = r.age;
  if (r.years) s.year = r.years;
  if (r.length) s.len = r.length;
  if (r.episode) s.ep = r.episode;
  if (r.volume) s.vol = r.volume;
  if (r.best) s.best = true;
  if (r.real) s.real = true;
  if (r.ended) s.ended = true;
  return s;
}

const oneOf = <T extends string>(
  choices: readonly (readonly [T, string])[],
  raw: unknown,
): T | null => choices.find(([c]) => c === raw)?.[0] ?? null;

/**
 * The choice and the order of a parsed address; what it does not know is dropped, the
 * choices of the filters before these among it (a cartoon's mood, a film up to 2 h 15).
 */
export function readRefine(raw: Record<string, unknown>): {
  refine: Refine;
  order: Order;
} {
  return {
    order: oneOf(ORDERS, raw.by) ?? 'recent',
    refine: {
      tone: oneOf(TONES, raw.tone),
      age: oneOf(AGES, raw.age),
      years: oneOf([...YEARS, ...CARTOON_YEARS], raw.year),
      length: oneOf(LENGTHS, raw.len),
      episode: oneOf(EPISODES, raw.ep),
      volume: oneOf([...SEASONS, ...EPISODE_COUNTS], raw.vol),
      best: raw.best === true,
      real: raw.real === true,
      ended: raw.ended === true,
    },
  };
}
