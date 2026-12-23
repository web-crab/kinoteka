import type { Card } from './card';
import type { CatalogPlace } from './place';
import type { Kind, View } from './types';

/** A shelf of the home page: a row of cards under a name. */
export interface Shelf {
  /** Its own on the page: `short`, `tag:вдвоём`. */
  key: string;
  /** «Давно ждут»; a tag's shelf: the tag. */
  name: string;
  /** The tag of a tag's shelf. */
  tag?: string;
  /** How many titles fit it, where its name leads to them all. */
  count?: number;
  cards: readonly Card[];
  /** The whole list, where the catalog has one that shows the same. */
  to?: CatalogPlace;
}

/** The home page: the carousel of titles at random, and the shelves under it. */
export interface HomePage {
  carousel: readonly Card[];
  shelves: Shelf[];
}

/** A row: two films, a series, a cartoon and an animated series. */
const ROW: readonly Kind[] = [
  'film',
  'film',
  'series',
  'cartoon',
  'animseries',
];
/** Whose title takes the place of a type the list has not, the first that has one. */
const INSTEAD: readonly Kind[] = ['film', 'series', 'cartoon', 'animseries'];
/** The titles of «Последнее». */
const LATEST = 5;
/** A list of fewer titles is not shown: neither a shelf nor the carousel. */
const SHELF_MIN = 3;
/** The shelves of tags at most: the fullest ones. */
const TAG_SHELVES = 3;
/** A short film, in minutes: «до 1 ч 45». */
const SHORT = 105;

/** By IMDb's score, a title without one last; equal ones stay as they came. */
const byScore = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

const later = (view: Partial<View> = {}): CatalogPlace => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q: '',
});

/**
 * The home page, in its order: the carousel, titles of «Напотом» at random (the top 250
 * where it lacks a type), then ready answers to «what to watch» from «Напотом» (`later`,
 * its cards as the list has them) and the top 250 of all without the catalog's titles
 * (`unseen`, in the top's order). The carousel and each row are `ROW` by type, the first
 * of each in the list's order; a title stands on the page once while its list has others.
 * «Последнее» alone is its list as it is: the five added last. `minutes` is a film's length, 0 unknown; `chance` a title's place in the
 * order of chance, by its id, the same while the page is open.
 */
export function shelves(from: {
  later: readonly Card[];
  unseen: readonly Card[];
  minutes(card: Card): number;
  chance(id: string): number;
}): HomePage {
  const { minutes, chance } = from;
  const shown = new Set<string>();
  const added = (c: Card) => c.item.added ?? '';
  const dated = from.later
    .filter((c) => added(c))
    .sort((a, b) => added(a).localeCompare(added(b)));

  /** A row of the list: the titles not on the page yet, then, where they end, the others. */
  const row = (all: readonly Card[]): Card[] => {
    const taken = new Set<Card>();
    const take = (pool: readonly Card[], kinds: readonly Kind[]) => {
      for (const kind of kinds) {
        const card = pool.find((c) => c.item.kind === kind && !taken.has(c));
        if (card) {
          taken.add(card);
          return card;
        }
      }
      return undefined;
    };
    const fresh = all.filter((c) => !shown.has(c.item.id));
    const cards = ROW.map((kind) => take(fresh, [kind])).map(
      (card) => card ?? take(fresh, INSTEAD) ?? take(all, INSTEAD),
    );
    return cards.filter((c) => c !== undefined);
  };
  const shelf = (
    key: string,
    name: string,
    all: readonly Card[],
    more: Pick<Shelf, 'to' | 'tag'> = {},
  ): Shelf[] => {
    if (all.length < SHELF_MIN) return [];
    const cards = row(all);
    for (const c of cards) shown.add(c.item.id);
    return [
      { key, name, cards, ...(more.to && { count: all.length }), ...more },
    ];
  };

  const best = byScore(from.later);
  const tags = new Map<string, Card[]>();
  for (const c of best) {
    for (const t of c.item.tags ?? []) {
      const of = tags.get(t);
      if (of) of.push(c);
      else tags.set(t, [c]);
    }
  }

  const byChance = (cards: readonly Card[]) =>
    [...cards].sort((a, b) => chance(a.item.id) - chance(b.item.id));
  // In the page's order: each takes its titles before the ones under it.
  const pool = [...byChance(from.later), ...byChance(from.unseen)];
  const carousel = pool.length < SHELF_MIN ? [] : row(pool);
  for (const c of carousel) shown.add(c.item.id);
  const latest = dated.length < SHELF_MIN ? [] : dated.slice(-LATEST).reverse();
  for (const c of latest) shown.add(c.item.id);
  const list = [
    ...(latest.length
      ? [{ key: 'latest', name: 'Последнее', cards: latest }]
      : []),
    ...shelf(
      'short',
      'Короткие: до 1 ч 45',
      best.filter(
        (c) =>
          c.item.media === 'movie' && minutes(c) > 0 && minutes(c) <= SHORT,
      ),
      { to: later() },
    ),
    ...shelf('waiting', 'Давно ждут', dated),
    ...[...tags]
      .filter(([, of]) => of.length >= SHELF_MIN)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, TAG_SHELVES)
      .flatMap(([tag, of]) =>
        shelf(`tag:${tag}`, tag, of, { tag, to: later({ tg: [tag] }) }),
      ),
    ...shelf('top', 'Из топ-250', from.unseen),
  ];
  return { carousel, shelves: list };
}
