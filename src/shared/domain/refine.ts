import type { Card } from './card';
import { kindMatches } from './filters';
import { KIND_FILTERS } from './labels';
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

const has = (genres: readonly string[], ...any: string[]) =>
  any.some((g) => genres.includes(g));

/**
 * The tone of a title, told by IMDb's genres (three of a title at most). Each title has
 * exactly one, so the three choices split a list between them.
 */
type Tone = 'light' | 'tense' | 'serious';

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
type Age = 'kids' | 'six' | 'adult';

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

/** The filters' names, in the address too. */
const FILTER_KEYS = [
  'tone',
  'age',
  'year',
  'len',
  'ep',
  'vol',
  'best',
  'real',
  'ended',
] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

/**
 * What narrows a list of cards beyond its place, as the address spells it: the choice made
 * of a filter, `true` of a switch. Only what is chosen is there, and only of the filters
 * the list's type has (`refineFor`).
 */
export type Refine = Partial<Record<FilterKey, string | true>>;

export const NO_REFINE: Refine = {};

export const isRefined = (r: Refine): boolean => Object.keys(r).length > 0;

/**
 * A filter: a chip of the row or a few joined ones, of which one is chosen. A filter of one
 * choice is a switch.
 */
interface Filter {
  key: FilterKey;
  /** What it chooses, for a screen reader. */
  label: string;
  /** Its choices in the row's order: the value in the address and the chip's words. */
  choices: readonly (readonly [value: string | true, label: string])[];
  /** Which of the choices a card is; null: none of them. */
  which: (card: Card) => string | true | null;
  /**
   * Whether a card carries what the filter reads. A filter none of a list's cards knows of
   * is left out of the row (the memory has no ages yet, or no minutes of an episode); one
   * they know of stays, its choices that fit nothing among them.
   */
  known: (card: Card) => boolean;
  /** Shown only where the row has room for it: the user's «если влезет». */
  spare?: true;
}

const hasGenres = ({ facts }: Card) => facts.genres.length > 0;
const hasYear = ({ facts }: Card) => facts.year !== null;
/** A film's minutes, a series' minutes of an episode. */
const hasMinutes = ({ facts }: Card) => facts.runtime > 0;
/** Known minutes up to a mark. */
const upTo = (minutes: number, mark: number) => minutes > 0 && minutes <= mark;

const TONE: Filter = {
  key: 'tone',
  label: 'Тон',
  choices: [
    ['light', 'Лёгкий'],
    ['tense', 'Напряжённый'],
    ['serious', 'Серьёзный'],
  ],
  which: ({ facts }) => toneOf(facts.genres),
  known: hasGenres,
};

const AGE: Filter = {
  key: 'age',
  label: 'Возраст',
  choices: [
    ['kids', 'Малышам'],
    ['six', '6+'],
    ['adult', '18+'],
  ],
  which: ({ facts }) => ageOf(facts.age),
  known: ({ facts }) => facts.age !== null,
};

const BEST: Filter = {
  key: 'best',
  label: 'Признан',
  choices: [[true, 'Признан']],
  which: (card) => acclaimed(card) || null,
  // A place in a top and the prizes are the memory's: without it nothing is known.
  known: ({ rating }) => rating !== undefined,
};

const SHORT_FILM: Filter = {
  key: 'len',
  label: 'Длина',
  choices: [['short', 'До 1 ч 40 мин']],
  which: ({ facts }) => (upTo(facts.runtime, 100) ? 'short' : null),
  known: hasMinutes,
};

const SHORT_EPISODES: Filter = {
  key: 'ep',
  label: 'Серия',
  choices: [['short', 'Серии до 30 мин']],
  which: ({ facts }) => (upTo(facts.runtime, 30) ? 'short' : null),
  known: hasMinutes,
};

/** The years of a film. */
const FILM_YEARS: Filter = {
  key: 'year',
  label: 'Эпоха',
  choices: [
    ['old', 'До 1990'],
    ['mid', '1990–2014'],
    ['new', '2015+'],
  ],
  which: ({ facts: { year } }) => {
    if (year === null) return null;
    return year < 1990 ? 'old' : year < 2015 ? 'mid' : 'new';
  },
  known: hasYear,
};

/** The years of a cartoon: marks of its own under the same name. */
const CARTOON_YEARS: Filter = {
  key: 'year',
  label: 'Эпоха',
  choices: [
    ['old', 'До 2000'],
    ['00s', '2000-е'],
    ['10s', '2010-е'],
    ['new', '2020+'],
  ],
  which: ({ facts: { year } }) => {
    if (year === null) return null;
    if (year < 2000) return 'old';
    return year < 2010 ? '00s' : year < 2020 ? '10s' : 'new';
  },
  known: hasYear,
};

/** Real events: a life or history, by IMDb's genres. */
const REAL: Filter = {
  key: 'real',
  label: 'На реальных событиях',
  choices: [[true, 'На реальных событиях']],
  which: ({ facts }) => has(facts.genres, 'History', 'Biography') || null,
  known: hasGenres,
  spare: true,
};

/** How much of a series there is: one season. */
const MINI: Filter = {
  key: 'vol',
  label: 'Объём',
  choices: [['mini', 'Мини']],
  which: ({ facts }) => (facts.seasons === 1 ? 'mini' : null),
  known: ({ facts }) => facts.seasons > 0,
};

/**
 * How much of an animated series there is, by its episodes: IMDb counts a long anime as one
 * season (220 episodes of one, on the datasets of December 2026).
 */
const EPISODES: Filter = {
  key: 'vol',
  label: 'Объём',
  choices: [
    ['few', 'До 30 серий'],
    ['many', '30+ серий'],
  ],
  which: ({ facts: { episodes } }) => {
    if (!episodes) return null;
    return episodes < 30 ? 'few' : 'many';
  },
  known: ({ facts }) => facts.episodes > 0,
};

/** A series that has ended. */
const ENDED: Filter = {
  key: 'ended',
  label: 'Завершён',
  choices: [[true, 'Завершён']],
  which: ({ facts }) => typeof facts.ended === 'number' || null,
  known: ({ facts }) => facts.ended !== undefined,
};

/**
 * The filters of each type in the order of their row, as the user set them (24.12.2026):
 * what tells the titles apart most comes first, «Признан» second in every type. Every type
 * at once has the two that fit any title.
 */
const FILTERS: Record<KindFilter, readonly Filter[]> = {
  all: [TONE, BEST],
  film: [TONE, BEST, SHORT_FILM, FILM_YEARS, REAL],
  series: [TONE, BEST, MINI, SHORT_EPISODES, ENDED],
  cartoon: [AGE, BEST, CARTOON_YEARS],
  animseries: [AGE, BEST, EPISODES, ENDED],
};

/**
 * The choice a type keeps: of each of its filters, the one that is its own. It reads a
 * parsed address as well: what no filter of the type knows is no choice.
 */
export function refineFor(
  r: Partial<Record<FilterKey, unknown>>,
  kind: KindFilter,
): Refine {
  const kept: Refine = {};
  for (const f of FILTERS[kind]) {
    const choice = f.choices.find(([value]) => value === r[f.key]);
    if (choice) kept[f.key] = choice[0];
  }
  return kept;
}

/** Whether a card fits every choice made of a type's filters. */
const matches = (card: Card, r: Refine, kind: KindFilter): boolean =>
  FILTERS[kind].every(
    (f) => r[f.key] === undefined || f.which(card) === r[f.key],
  );

/**
 * The cards of a type's list a choice leaves, in their order; the same list when nothing
 * is chosen.
 */
export function refineCards(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
): readonly Card[] {
  return isRefined(r) ? cards.filter((c) => matches(c, r, kind)) : cards;
}

/**
 * How many cards each type would show: its own, and «Всё» all of them, under the choices
 * the type keeps (`refineFor`). The counts of a type's tabs.
 */
export function countKinds(
  cards: readonly Card[],
  r: Refine = NO_REFINE,
): Record<KindFilter, number> {
  return Object.fromEntries(
    KIND_FILTERS.map(([kind]) => {
      const kept = refineFor(r, kind);
      const shown = cards.filter(
        (c) => kindMatches(c.item, kind) && matches(c, kept, kind),
      );
      return [kind, shown.length];
    }),
  ) as Record<KindFilter, number>;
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
  /** Its value in the address. */
  key: string;
  label: string;
  /** How many cards the list shows with it chosen, in place of its filter's choice. */
  count: number;
  selected: boolean;
  /** The choice with it, or without it when it is chosen. */
  next: Refine;
}

/** A filter in the row: a few chips one is chosen of, or one chip, a switch. */
export interface ChipGroup {
  key: FilterKey;
  /** What it chooses, for a screen reader: «Тон»; a switch's own words. */
  label: string;
  /** The row goes without it where it has no room for it. */
  spare: boolean;
  chips: Chip[];
}

/**
 * The filters' row of a type over its cards, in the row's order: every choice with how
 * many cards it would leave under the other filters' choices; one that would leave none
 * keeps its place, so the row is the same in every list. A filter the cards know nothing of
 * is left out, unless a choice of it is made: that one must be there to take off.
 */
export function chipGroups(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
): ChipGroup[] {
  return FILTERS[kind]
    .filter((f) => r[f.key] !== undefined || cards.some(f.known))
    .map((f) => {
      // What the other filters leave: each chip counts its own cards among those.
      const others = refineFor({ ...r, [f.key]: undefined }, kind);
      const left = cards.filter((c) => matches(c, others, kind));
      return {
        key: f.key,
        label: f.label,
        spare: f.spare === true,
        chips: f.choices.map(([value, label]) => {
          const selected = r[f.key] === value;
          return {
            key: String(value),
            label,
            selected,
            count: left.filter((c) => f.which(c) === value).length,
            next: selected ? others : { ...others, [f.key]: value },
          };
        }),
      };
    });
}

/** A choice and an order in an address: only what is chosen. */
export interface RefineSearch extends Refine {
  by?: Exclude<Order, 'recent'>;
}

/** The address's names of a choice and an order. */
export const REFINE_KEYS = ['by', ...FILTER_KEYS] as const;
