import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '../app/context';
import { useCards } from './cards';
import { toCard, type Card } from './domain/card';
import { leadOf, similarOf, similarPool } from './domain/similar';
import type { Media } from './domain/types';
import { useMemory } from './memory/queries';
import { useHeldAt, useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { toSuggestion, type Suggestion } from './tmdb/map';
import type { TitleWindow } from './tmdb/window';

/**
 * «Похожие» окна карточками. Пятёрка выбирается один раз, когда раздел появился, и до
 * следующего открытия не меняется: каталог для выбора читается без подписки, живой на
 * карточках только статус. Память пришла позже раздела — по её оценкам выбирают заново. У
 * каждого фильма раздел свой (`key`).
 */
export function useSimilar(data: TitleWindow): readonly Card[] {
  const { catalog } = useServices();
  const { memory } = useMemory();
  const five = useHeldAt(!memory, () => {
    const owned = new Set(catalog.get().catalog.items.map((i) => i.id));
    const pool = similarPool(
      data.recommendations.map(({ item }) => item),
      data.parts.map((p) => p.item),
    );
    return similarOf(
      pool.map((item) => toCard(item, memory)),
      owned,
    ).map((c) => c.item);
  });
  return useCards(five, { status: true });
}

/**
 * Записей в сетке, больше не показываем (решение пользователя 28.12.2026). Столбцов в ней
 * (`GRID`) от двух до пяти, 60 делится на все: последний ряд полон при любой ширине.
 */
const SHOWN = 60;
/**
 * Сколько страниц TMDB спрашиваем, по двадцать записей: на одну больше, чем нужно, потому что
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
  const last = Math.min(PAGES, pages);
  return queryOptions({
    queryKey: ['tmdb', 'similar', media, id, last],
    queryFn: tmdb
      ? async () => {
          const answers = await Promise.all(
            Array.from({ length: last - 1 }, (_, i) =>
              tmdb.recommendations(media, id, i + 2),
            ),
          );
          return answers
            .flatMap((r) => r.results)
            .map((r) => toSuggestion(r, media));
        }
      : skipToken,
    enabled: last > 1,
    // Новый ответ переставил бы карточки под рукой.
    staleTime: Infinity,
  });
}

export interface SimilarList {
  /** Баннер над списком; null — всё похожее уже в каталоге. */
  lead: { card: Card; backdrop: string } | null;
  /** Остальное, до `SHOWN`, в порядке TMDB. */
  cards: readonly Card[];
  /**
   * Показывать рано: читается память IMDb, без оценок лучшего не выбрать, или в первой
   * двадцатке нет ничего для баннера, а остальное в пути. Встав позже, он сдвинул бы карточки.
   */
  pending: boolean;
  /** Остальное не пришло; пока спрашиваем ещё раз (`busy`) — тоже. */
  failed: boolean;
  busy: boolean;
  retry(): void;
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
  const owned = useOwnedAt();
  const { settled } = useMemory();
  // Повтор начинается с чистого листа; что запрос падал, помнит счёт ошибок.
  const failed = !answer.data && answer.errorUpdateCount > 0;
  const { refetch } = answer;
  const later = answer.data ?? [];
  // Каждая запись один раз: на соседних страницах TMDB повторяется.
  const suggested = new Map([...near, ...later].map((s) => [s.item.id, s]));
  const cards = useCards(
    similarPool(
      [...suggested.values()].map((s) => s.item),
      data.parts.map((p) => p.item),
    ),
    { status: true },
  );
  const leadAmong = (from: readonly Suggestion[]) => {
    const ids = new Set(from.map((s) => s.item.id));
    return leadOf(
      cards.filter((c) => ids.has(c.item.id)),
      (c) => !owned.has(c.item.id) && !!suggested.get(c.item.id)?.backdrop,
    );
  };
  // Сначала среди пришедших с фильмом, потом среди остальных: второй ответ баннер не меняет.
  const lead = leadAmong(near) ?? leadAmong(later);
  const of = lead && suggested.get(lead.item.id);
  const rest = cards.filter((c) => c !== lead).slice(0, SHOWN);
  return {
    lead: lead && of ? { card: lead, backdrop: of.backdrop } : null,
    cards: rest,
    pending: !settled || (!lead && answer.isLoading && !failed),
    failed,
    busy: answer.isFetching,
    retry: () => void refetch(),
  };
}
