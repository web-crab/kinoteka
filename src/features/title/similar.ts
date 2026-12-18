import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { useOmdb, useTmdb } from '../../app/context';
import type { Item } from '../../shared/domain/types';
import type { TitleWindow } from '../../shared/tmdb/window';
import { cardOptions, scoreOf, type CardData } from '../catalog/useCardInfo';

/** How many similar titles are weighed: the best by TMDB's own score. */
const POOL = 20;
/** How many the window shows. */
const SHOWN = 10;

const byScore = <T>(score: (x: T) => number | null) => {
  return (a: T, b: T) => (score(b) ?? -1) - (score(a) ?? -1);
};

/**
 * The candidates for «Похожее»: TMDB's recommendations and similar titles without the
 * films of the collection and the titles of the catalog (by the whole id: TMDB numbers
 * films and series apart), the best TMDB score first, twenty at most. Sorting is stable:
 * a tie keeps TMDB's order.
 */
export function similarPool(
  similar: readonly Item[],
  hidden: readonly Pick<Item, 'id'>[],
): Item[] {
  const away = new Set(hidden.map((i) => i.id));
  return similar
    .filter((i) => !away.has(i.id))
    .sort(byScore((i) => i.rating ?? null))
    .slice(0, POOL);
}

/** The ten shown: the best by the score their cards show (IMDb's, else TMDB's); none last. */
export function bestSimilar(
  pool: readonly Item[],
  cards: readonly (CardData | undefined)[],
): Item[] {
  const score = new Map(pool.map((item, i) => [item, scoreOf(item, cards[i])]));
  return [...pool].sort(byScore((i) => score.get(i) ?? null)).slice(0, SHOWN);
}

const sameIds = (a: readonly Item[], b: readonly Item[]) =>
  a.length === b.length && a.every((x, i) => x.id === b[i]!.id);

/**
 * «Похожее» as the window shows it: the pool's cards are asked together and ranked once
 * all have come, so the block appears whole, in its final order; empty until then. It
 * follows the catalog: a title put into a list leaves at once, the rest stay while the
 * card of the next candidate is on its way, then it takes its place.
 */
export function useSimilar(
  data: Pick<TitleWindow, 'similar' | 'parts'> | undefined,
  catalog: readonly Item[],
): readonly Item[] {
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const hidden = data ? [...data.parts, ...catalog] : [];
  const pool = data ? similarPool(data.similar, hidden) : [];
  const cards = useQueries({
    queries: pool.map((i) => cardOptions(tmdb, omdb, i.media, i.tmdb)),
  });
  const [shown, setShown] = useState<readonly Item[]>([]);
  if (cards.some((c) => c.isPending)) {
    const away = new Set(hidden.map((i) => i.id));
    return shown.filter((i) => !away.has(i.id));
  }
  const best = bestSimilar(
    pool,
    cards.map((c) => c.data),
  );
  if (!sameIds(best, shown)) setShown(best);
  return best;
}
