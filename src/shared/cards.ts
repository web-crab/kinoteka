import { useCatalog } from '../app/context';
import { toCard, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import type { Item, KindFilter } from './domain/types';
import { useMemory } from './memory/queries';

const NO_ITEMS: readonly Item[] = [];

export interface Cards {
  cards: readonly Card[];
  /** The memory has been read, or there is none: an order by score will hold. */
  ready: boolean;
}

/**
 * Any list of titles as cards (`toCard`), at once. `status`: each card carries its list in
 * the catalog, null for a title not in it; `top`: places in that top, not in each title's type.
 */
export function useCards(
  items: readonly Item[],
  { top, status = false }: { top?: KindFilter; status?: boolean } = {},
): Cards {
  const { memory, settled } = useMemory();
  const { catalog } = useCatalog();
  const cards = items.map((item) =>
    toCard(item, memory, {
      top,
      status: status ? (itemOf(catalog, item.id)?.status ?? null) : undefined,
    }),
  );
  return { cards, ready: settled };
}

/** The card of the title a window shows; null without a record. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  return item ? toCard(item, memory) : null;
}

/**
 * The 250 best of a type or of all, from the memory, as cards numbered in this top, own
 * titles with their lists. `pending`: the memory is still being read; `missing`: there is
 * none (the monthly build has not run, or there is no GitHub token).
 */
export function useTop(kind: KindFilter): {
  cards: readonly Card[];
  pending: boolean;
  missing: boolean;
} {
  const { memory, settled } = useMemory();
  const { cards } = useCards(memory?.tops[kind] ?? NO_ITEMS, {
    top: kind,
    status: true,
  });
  return { cards, pending: !settled, missing: settled && !memory };
}
