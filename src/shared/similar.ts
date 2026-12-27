import { useState } from 'react';
import { useServices } from '../app/context';
import { useCards } from './cards';
import { toCard, type Card } from './domain/card';
import { similarOf, similarPool } from './domain/similar';
import { useMemory } from './memory/queries';
import type { TitleWindow } from './tmdb/window';

/**
 * «Похожее» окна карточками. Пятёрка выбирается один раз, когда раздел появился, и до
 * следующего открытия не меняется: каталог для выбора читается без подписки, живой на
 * карточках только статус. Поэтому раздел ставят, когда память уже прочитана (`ready` у
 * `useTitle`), и у каждого фильма свой (`key`).
 */
export function useSimilar(data: TitleWindow): readonly Card[] {
  const { catalog } = useServices();
  const { memory } = useMemory();
  const [five] = useState(() => {
    const owned = new Set(catalog.get().catalog.items.map((i) => i.id));
    const pool = similarPool(data.recommendations, data.parts);
    return similarOf(
      pool.map((item) => toCard(item, memory)),
      owned,
    ).map((c) => c.item);
  });
  return useCards(five, { status: true }).cards;
}
