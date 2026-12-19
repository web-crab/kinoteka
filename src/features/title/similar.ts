import type { Item } from '../../shared/domain/types';

/** How many similar titles the window shows. */
const SHOWN = 10;

/**
 * «Похожее» from TMDB's one answer (recommendations and similar titles): without the films
 * of the collection and the titles of the catalog (by the whole id: TMDB numbers films and
 * series apart), in TMDB's order, ten at most.
 */
export function similarOf(
  similar: readonly Item[],
  hidden: readonly Pick<Item, 'id'>[],
): Item[] {
  const away = new Set(hidden.map((i) => i.id));
  return similar.filter((i) => !away.has(i.id)).slice(0, SHOWN);
}
