import type { Card } from './card';
import type { Item } from './types';

/** How many similar titles the window shows, and how many more «Ещё» adds. */
export const SIMILAR_STEP = 10;

/**
 * What «Похожее» chooses from: TMDB's one answer (recommendations and similar titles)
 * without the films of the collection and the titles of the catalog, by the whole id
 * (TMDB numbers films and series apart).
 */
export function similarPool(
  similar: readonly Item[],
  hidden: readonly Pick<Item, 'id'>[],
): Item[] {
  const away = new Set(hidden.map((i) => i.id));
  return similar.filter((i) => !away.has(i.id));
}

/**
 * «Похожее»: the whole pool's cards (`useCards`) by IMDb's score, the best first; the
 * window shows ten, and ten more with each «Ещё». The sort is stable: a tie keeps TMDB's
 * order; a title without a score goes last.
 */
export function similarOf(pool: readonly Card[]): Card[] {
  return [...pool].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
}

/**
 * «Уже в кинотеке»: the similar titles the catalog had when TMDB answered (`owned`, whole
 * ids), in TMDB's order; the films of the collection are in «Все части».
 */
export function similarOwned(
  similar: readonly Item[],
  parts: readonly Pick<Item, 'id'>[],
  owned: ReadonlySet<string>,
): Item[] {
  const away = new Set(parts.map((i) => i.id));
  return similar.filter((i) => owned.has(i.id) && !away.has(i.id));
}
