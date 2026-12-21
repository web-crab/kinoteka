import type { Card } from './card';
import { pickTop, type CatalogPlace } from './place';
import type { View } from './types';

/** A shelf of the home page: a row of cards under a name. */
export interface Shelf {
  /** Its own on the page: `best`, `tag:вдвоём`. */
  key: string;
  /** «Лучшее в Напотом»; a tag's shelf: the tag. */
  name: string;
  /** The tag of a tag's shelf. */
  tag?: string;
  /** How many titles fit it; the row shows `SHELF_LIMIT` at most. */
  count: number;
  cards: readonly Card[];
  /** The whole list, where the catalog has one that shows the same. */
  to?: CatalogPlace;
}

/** The cards a shelf's row shows at most. */
export const SHELF_LIMIT = 20;
/** A shelf of fewer titles is not shown; the best and the top's are, from one. */
const SHELF_MIN = 3;
/** A short film, in minutes: the same as the lists' «до 1 ч 40». */
export const SHORT = 100;

/** By IMDb's score, a title without one last; equal ones stay as they came. */
const byScore = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

const later = (view: Partial<View> = {}): CatalogPlace => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q: '',
});

/**
 * The shelves of the home page, in its order: ready answers to «what to watch» from
 * «Напотом» (`later`, its cards as the list has them), and the top 250 of all without the
 * catalog's titles (`unseen`, in the top's order). `minutes` is a film's length, 0 unknown;
 * `last` the list under the home page, which a top keeps.
 */
export function shelves(from: {
  later: readonly Card[];
  unseen: readonly Card[];
  minutes(card: Card): number;
  last: View;
}): Shelf[] {
  const { minutes } = from;
  const best = byScore(from.later);
  const shelf = (
    key: string,
    name: string,
    all: readonly Card[],
    more: Pick<Shelf, 'to' | 'tag'> = {},
    min = SHELF_MIN,
  ): Shelf[] =>
    all.length < min
      ? []
      : [
          {
            key,
            name,
            count: all.length,
            cards: all.slice(0, SHELF_LIMIT),
            ...more,
          },
        ];

  const added = (c: Card) => c.item.added ?? '';
  const tags = new Map<string, Card[]>();
  for (const c of best) {
    for (const t of c.item.tags ?? []) {
      const of = tags.get(t);
      if (of) of.push(c);
      else tags.set(t, [c]);
    }
  }

  return [
    ...shelf('best', 'Лучшее в Напотом', best, { to: later() }, 1),
    ...shelf(
      'short',
      'Короткие: до 1 ч 40',
      best.filter(
        (c) =>
          c.item.media === 'movie' && minutes(c) > 0 && minutes(c) <= SHORT,
      ),
      { to: later() },
    ),
    ...shelf(
      'waiting',
      'Давно ждут',
      from.later
        .filter((c) => added(c))
        .sort((a, b) => added(a).localeCompare(added(b))),
    ),
    ...shelf(
      'series',
      'Сериалы',
      best.filter((c) => c.item.kind === 'series'),
      { to: later({ kd: 'series' }) },
    ),
    ...shelf(
      'top',
      'Из топ-250',
      best.filter((c) => c.top !== null),
      { to: later() },
    ),
    ...[...tags]
      .sort((a, b) => b[1].length - a[1].length)
      .flatMap(([tag, of]) =>
        shelf(`tag:${tag}`, tag, of, { tag, to: later({ tg: [tag] }) }),
      ),
    ...shelf(
      'unseen',
      'Топ-250: ещё не в кинотеке',
      from.unseen,
      { to: pickTop(later(from.last), 'all') },
      1,
    ),
  ];
}
