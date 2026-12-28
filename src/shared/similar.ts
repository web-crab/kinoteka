import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useServices } from '../app/context';
import { useCards } from './cards';
import { toCard, type Card } from './domain/card';
import { leadOf, NEAR, similarOf, similarPool } from './domain/similar';
import type { Media } from './domain/types';
import { useMemory } from './memory/queries';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { toSuggestion, type Suggestion } from './tmdb/map';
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
    const pool = similarPool(
      data.recommendations.map(({ item }) => item),
      data.parts,
    );
    return similarOf(
      pool.map((item) => toCard(item, memory)),
      owned,
    ).map((c) => c.item);
  });
  return useCards(five, { status: true }).cards;
}

/**
 * Записей в сетке, больше не показываем (решение пользователя 28.12.2026). Столбцов в ней
 * (`GRID`) от двух до пяти, 60 делится на все: последний ряд полон при любой ширине.
 */
const SHOWN = 60;
/**
 * Сколько страниц TMDB спрашиваем, по `NEAR` записей: на одну больше, чем нужно, потому что
 * часть уйдёт на баннер, повторы и части коллекции. Первая приходит с самим фильмом.
 */
const PAGES = 5;

/**
 * Рекомендации после первой страницы, `pages` — сколько их всего (`recommendationPages`);
 * одна — спрашивать нечего. Этот же запрос начинает заранее маршрут страницы похожего.
 */
export function similarOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
  pages: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'similar', media, id],
    queryFn: tmdb
      ? async () => {
          const answers = await Promise.all(
            Array.from({ length: Math.min(PAGES, pages) - 1 }, (_, i) =>
              tmdb.recommendations(media, id, i + 2),
            ),
          );
          return answers
            .flatMap((r) => r.results)
            .map((r) => toSuggestion(r, media));
        }
      : skipToken,
    enabled: pages > 1,
    // Новый ответ переставил бы карточки под рукой.
    staleTime: Infinity,
  });
}

export interface SimilarList {
  /** Баннер над списком; null — всё похожее уже в каталоге. */
  lead: { card: Card; backdrop: string; about: string } | null;
  /** Остальное, до `SHOWN`, в порядке TMDB. */
  cards: readonly Card[];
  /** Сколько карточек ещё в пути: на их месте заглушки. */
  ghosts: number;
  /** Память IMDb ещё читается: без оценок лучшего не выбрать. */
  pending: boolean;
  error: Error | null;
}

/**
 * Страница похожего. Первая двадцатка и баннер стоят сразу, из ответа самого фильма, остальное
 * встаёт следом. В баннере — лучшее из того, чего нет в каталоге (решение пользователя
 * 28.12.2026); каталог для этого — каким он был, когда страницу открыли, поэтому
 * сохранённое отсюда с места не уходит. Частей коллекции здесь нет: о них говорит страница
 * фильма. Другому фильму и новому открытию — другая страница (`key`).
 */
export function useSimilarList(data: TitleWindow): SimilarList {
  // Ответ фильма могут обновить, пока страница открыта: карточки переставились бы под рукой.
  const [{ item, recommendations: near, recommendationPages: pages }] =
    useState(data);
  const answer = useQuery(
    similarOptions(useTmdb(), item.media, item.tmdb, pages),
  );
  // Страницу открыли раньше, чем каталог пришёл с GitHub: свои — и те, что пришли.
  const now = useCatalog();
  const [opened] = useState(() => ({
    ids: now.catalog.items.map((i) => i.id),
    pulled: !!now.firstIds,
  }));
  const came = opened.pulled ? [] : (now.firstIds ?? []);
  const owned = new Set([...opened.ids, ...came]);
  const later = answer.data ?? [];
  // Каждая запись один раз: на соседних страницах TMDB повторяется.
  const about = new Map([...near, ...later].map((s) => [s.item.id, s]));
  const { cards, ready } = useCards(
    similarPool(
      [...about.values()].map((s) => s.item),
      data.parts,
    ),
    { status: true },
  );
  const leadAmong = (from: readonly Suggestion[]) => {
    const ids = new Set(from.map((s) => s.item.id));
    return leadOf(
      cards.filter((c) => ids.has(c.item.id)),
      (c) => !owned.has(c.item.id) && !!about.get(c.item.id)?.backdrop,
    );
  };
  // Сначала среди пришедших с фильмом, потом среди остальных: второй ответ баннер не меняет.
  const lead = leadAmong(near) ?? leadAmong(later);
  const of = lead && about.get(lead.item.id);
  const rest = cards.filter((c) => c !== lead).slice(0, SHOWN);
  const filling = pages > 1 && answer.isPending;
  return {
    lead:
      lead && of
        ? { card: lead, backdrop: of.backdrop, about: of.about }
        : null,
    cards: rest,
    ghosts: filling ? Math.min(SHOWN, pages * NEAR - 1) - rest.length : 0,
    pending: !ready,
    error: answer.error,
  };
}
