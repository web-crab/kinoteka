import { useQueries } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { useCards, useTop } from './cards';
import type { Card } from './domain/card';
import { chance } from './domain/dice';
import { visibleItems } from './domain/filters';
import { shelves, type Shelf } from './domain/shelves';
import type { Item, View } from './domain/types';
import { useMemory } from './memory/queries';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import { titleOptions } from './tmdb/windowQueries';

/**
 * The seed of the order of chance: drawn as the site loads, so the carousel shows the same
 * titles each time the home page is come back to, and others after a reload.
 */
const SEED = Math.floor(Math.random() * 2 ** 32);

const LATER: View = { st: 'later', kd: 'all', tg: [], nt: false };

export interface Home {
  /** The carousel: titles at random; none until the memory has been read. */
  carousel: readonly Card[];
  /** The shelves of the page, in its order; none until the memory has been read. */
  shelves: Shelf[];
  /** All of «Напотом», any type: what the home page's dice rolls. */
  later: readonly Item[];
  /** The memory has been read, or there is none: the shelves' order by score holds. */
  ready: boolean;
}

/**
 * The home page: «Напотом» as a carousel and shelves (`shelves`), and the top 250 of all
 * without the catalog's titles. All from the catalog and the memory, nobody asked. The
 * order of chance is one until the site is loaded again (`SEED`). A title saved from a shelf of the top
 * stays where it is, its card with its list, and joins the shelves of «Напотом» when the
 * page is opened again.
 */
export function useHome(): Home {
  const { catalog } = useCatalog();
  const { memory, settled } = useMemory();
  const later = visibleItems(catalog, LATER);
  const { cards } = useCards(later);
  const top = useTop('all');
  const owned = useOwnedAt(memory);
  if (!settled) return { carousel: [], shelves: [], later, ready: false };
  return {
    ...shelves({
      later: cards.filter((c) => owned.has(c.item.id)),
      unseen: top.cards.filter((c) => !owned.has(c.item.id)),
      minutes: (c) => memory?.title(c.item)?.runtime ?? 0,
      chance: (id) => chance(SEED, id),
    }),
    later,
    ready: true,
  };
}

/** What the carousel draws a title on: its frame and its logo, either '' when TMDB has none. */
export interface Frame {
  backdrop: string;
  logo: string;
}

/**
 * The frames and logos of the carousel's titles, by id: each from its window's answer, the
 * window's own query, so a title asked here opens at once and the disk keeps the answer as
 * a window's. None for a title until TMDB answers, without a key or on an error: the
 * carousel then shows the title in words.
 */
export function useFrames(items: readonly Item[]): ReadonlyMap<string, Frame> {
  const tmdb = useTmdb();
  const answers = useQueries({
    queries: items.map((item) => titleOptions(tmdb, item.media, item.tmdb)),
  });
  const frames = new Map<string, Frame>();
  items.forEach((item, i) => {
    const data = answers[i]?.data;
    if (data) {
      frames.set(item.id, { backdrop: data.backdrop, logo: data.logo });
    }
  });
  return frames;
}
