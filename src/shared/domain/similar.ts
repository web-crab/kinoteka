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

/**
 * «Похожее»: пять лучших рекомендаций по оценке IMDb. Записи каталога (`owned`) — только на
 * места, которых не заняли новые: видел всю двадцатку — раздел не пустеет. Сортировка
 * устойчивая: при равной оценке — порядок TMDB; без оценки — в конце. Порога нет: у фильмов
 * он оставлял бы меньше пяти, а сериалы проходили бы почти все.
 */
export function similarOf(
  pool: readonly Card[],
  owned: ReadonlySet<string>,
): Card[] {
  const isOwn = (c: Card) => Number(owned.has(c.item.id));
  return [...pool]
    .sort((a, b) => isOwn(a) - isOwn(b) || (b.rating ?? -1) - (a.rating ?? -1))
    .slice(0, SHOWN);
}
