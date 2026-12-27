import type { Card } from './card';
import type { Item } from './types';

/** Сколько похожих в окне. */
const SHOWN = 5;

/**
 * Из чего выбирает «Похожее»: рекомендации TMDB без фильмов коллекции — по целому id
 * (фильмы и сериалы TMDB нумерует отдельно).
 */
export function similarPool(
  similar: readonly Item[],
  hidden: readonly Pick<Item, 'id'>[],
): Item[] {
  const away = new Set(hidden.map((i) => i.id));
  return similar.filter((i) => !away.has(i.id));
}

/** Лучшие по оценке IMDb в прежнем порядке; при равной — кто раньше, без оценки — последние. */
function best(cards: readonly Card[], count: number): Card[] {
  const chosen = new Set(
    [...cards]
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
      .slice(0, count),
  );
  return cards.filter((c) => chosen.has(c));
}

/**
 * «Похожее»: пять лучших рекомендаций. Оценка решает, кто войдёт, а стоят они в порядке TMDB
 * (решение пользователя 27.12.2026). Записи каталога (`owned`) — после новых и только на
 * места, которых те не заняли: видел всю двадцатку — раздел не пустеет. Порога оценки нет: у
 * фильмов он оставлял бы меньше пяти, а сериалы проходили бы почти все.
 */
export function similarOf(
  pool: readonly Card[],
  owned: ReadonlySet<string>,
): Card[] {
  const fresh = best(
    pool.filter((c) => !owned.has(c.item.id)),
    SHOWN,
  );
  const own = pool.filter((c) => owned.has(c.item.id));
  return [...fresh, ...best(own, SHOWN - fresh.length)];
}
