import type { Card } from './card';
import { sortCards } from './refine';
import type { Item } from './types';

/** Сколько похожих в окне. */
const SHOWN = 5;

/**
 * Из чего выбирает «Похожие»: рекомендации TMDB без фильмов коллекции — по целому id
 * (фильмы и сериалы TMDB нумерует отдельно).
 */
export function similarPool(
  similar: readonly Item[],
  hidden: readonly Pick<Item, 'id'>[],
): Item[] {
  const away = new Set(hidden.map((i) => i.id));
  return similar.filter((i) => !away.has(i.id));
}

/** Столько советов TMDB отдаёт за раз, самые близкие первыми. */
export const NEAR = 20;

/**
 * Лучший из похожих, для баннера над ними: наибольшая оценка IMDb среди двадцати самых
 * близких, которые подходят (`fits`: нет в каталоге, есть кадр). Не подходит ни один — ищет
 * в следующей двадцатке: оценка по всему списку привела бы к известному, но далёкому.
 */
export function leadOf(
  cards: readonly Card[],
  fits: (card: Card) => boolean,
): Card | undefined {
  for (let i = 0; i < cards.length; i += NEAR) {
    const near = cards.slice(i, i + NEAR).filter(fits);
    if (near.length) return sortCards(near, 'score')[0];
  }
  return undefined;
}

/** Лучшие по оценке IMDb в прежнем порядке; при равной — кто раньше, без оценки — последние. */
function best(cards: readonly Card[], count: number): Card[] {
  const chosen = new Set(sortCards(cards, 'score').slice(0, count));
  return cards.filter((c) => chosen.has(c));
}

/**
 * «Похожие»: пять лучших рекомендаций. Оценка решает, кто войдёт, а стоят они в порядке TMDB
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
