import { useCatalog, useServices } from '../app/context';
import { useCards, useTop } from './cards';
import { visibleItems } from './domain/filters';
import { shelves, type Shelf } from './domain/shelves';
import type { Item, View } from './domain/types';
import { useMemory } from './memory/queries';
import { useOwnedAt } from './owned';
import { useStore } from './store/store';

const LATER: View = { st: 'later', kd: 'all', tg: [], nt: false };

export interface Home {
  /** The shelves of the page, in its order; none until the memory has been read. */
  shelves: Shelf[];
  /** All of «Напотом», any type: what the home page's dice rolls. */
  later: readonly Item[];
  /** The memory has been read, or there is none: the shelves' order by score holds. */
  ready: boolean;
}

/**
 * The home page: «Напотом» as shelves (`shelves`), and the top 250 of all without the
 * catalog's titles. All from the catalog and the memory, nobody asked. A title saved from
 * the top's shelf stays on it, its card with its list, until the page is opened again.
 */
export function useHome(): Home {
  const { catalog } = useCatalog();
  const last = useStore(useServices().view);
  const { memory, settled } = useMemory();
  const later = visibleItems(catalog, LATER);
  const { cards } = useCards(later);
  const top = useTop('all');
  const owned = useOwnedAt(memory);
  if (!settled) return { shelves: [], later, ready: false };
  return {
    shelves: shelves({
      later: cards,
      unseen: top.cards.filter((c) => !owned.has(c.item.id)),
      minutes: (c) => memory?.title(c.item)?.runtime ?? 0,
      last,
    }),
    later,
    ready: true,
  };
}
