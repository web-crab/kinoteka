import type { Item } from '../../shared/domain/types';

/** How many similar titles the window shows. */
const SHOWN = 10;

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
 * «Похожее»: the ten best of the pool by IMDb's score. The sort is stable: a tie keeps
 * TMDB's order; a title without a score goes last.
 */
export function similarOf(
  pool: readonly Item[],
  rating: (item: Item) => number | null,
): Item[] {
  return [...pool]
    .sort((a, b) => (rating(b) ?? -1) - (rating(a) ?? -1))
    .slice(0, SHOWN);
}
