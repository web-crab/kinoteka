import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useServices } from '../app/context';
import { useCards } from './cards';
import { toCard, type Card } from './domain/card';
import { leadOf, similarOf, similarPool } from './domain/similar';
import type { Media } from './domain/types';
import { useMemory } from './memory/queries';
import { useOwnedAt } from './owned';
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

/** Страниц TMDB в одном запросе, по двадцать записей; первая приходит с самим фильмом. */
const PORTION = 5;
const PAGE = 20;
/**
 * Записей в порции на экране. Столбцов в сетке (`GRID`) от двух до пяти, 60 делится на все:
 * последний ряд полон при любой ширине, пока есть что добавить.
 */
const STEP = 60;
const HOUR = 60 * 60 * 1000;

/** Каждая запись один раз: на соседних страницах TMDB повторяется. */
function once(found: readonly Suggestion[]): Suggestion[] {
  const seen = new Set<string>();
  return found.filter(({ item }) => !seen.has(item.id) && seen.add(item.id));
}

/**
 * Рекомендации после первой страницы, `pages` — сколько их всего (`recommendationPages`);
 * одна — спрашивать нечего. Дальше число страниц говорит последний ответ: ответ фильма лежит
 * на диске до месяца. Этот же запрос начинает заранее маршрут страницы похожего.
 */
export function similarOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
  pages: number,
) {
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'similar', media, id],
    queryFn: tmdb
      ? async ({ pageParam: { from, to } }) => {
          const answers = await Promise.all(
            Array.from({ length: to - from + 1 }, (_, i) =>
              tmdb.recommendations(media, id, from + i),
            ),
          );
          return {
            found: answers
              .flatMap((r) => r.results)
              .map((r) => toSuggestion(r, media)),
            pages: answers.at(-1)?.total_pages ?? 1,
          };
        }
      : skipToken,
    initialPageParam: { from: 2, to: Math.min(PORTION, pages) },
    getNextPageParam: (last, _all, { to }) =>
      to < last.pages
        ? { from: to + 1, to: Math.min(to + PORTION, last.pages) }
        : undefined,
    enabled: pages > 1,
    // Устаревший ответ спросил бы заново все порции и переставил бы их под рукой.
    staleTime: Infinity,
    gcTime: HOUR,
  });
}

export interface SimilarList {
  /** Баннер над списком; null — всё похожее уже в каталоге. */
  lead: { card: Card; backdrop: string; about: string } | null;
  /** Остальное порциями по `STEP`: фильтры и порядок действуют внутри своей. */
  portions: readonly (readonly Card[])[];
  /** Сколько карточек первой порции ещё в пути: на их месте заглушки. */
  ghosts: number;
  /** Память IMDb ещё читается: без оценок лучшего не выбрать. */
  pending: boolean;
  /** Показывает следующую порцию; null — больше нет. */
  more: (() => void) | null;
  loadingMore: boolean;
  error: Error | null;
}

/**
 * Страница похожего. Первая двадцатка и баннер стоят сразу, из ответа самого фильма, остальное
 * встаёт следом. В баннере — лучшее из того, чего нет в каталоге (решение пользователя
 * 28.12.2026); каким каталог был, когда страницу открыли, помнит `useOwnedAt`, поэтому
 * сохранённое отсюда с места не уходит. Частей коллекции здесь нет: о них говорит страница
 * фильма. Другому фильму и новому открытию — другая страница (`key`). `shown` — сколько порций
 * раскрыто, помнит шаг истории: «Назад» нужна прежняя высота.
 */
export function useSimilarList(
  data: TitleWindow,
  shown: number | undefined,
  show: (portions: number) => void,
): SimilarList {
  // Ответ фильма могут обновить, пока страница открыта: карточки переставились бы под рукой.
  const [{ item, recommendations: near, recommendationPages: pages }] =
    useState(data);
  const answer = useInfiniteQuery(
    similarOptions(useTmdb(), item.media, item.tmdb, pages),
  );
  const opened = useOwnedAt(item.id);
  // Страницу открыли раньше, чем каталог пришёл с GitHub: свои — и те, что пришли.
  const { first } = useCatalog();
  const [early] = useState(!first);
  const owned = new Set(opened);
  if (early) for (const { id } of first?.items ?? []) owned.add(id);
  const later = answer.data?.pages.map((p) => p.found) ?? [];
  const found = once([...near, ...later.flat()]);
  const { cards, ready } = useCards(
    similarPool(
      found.map((s) => s.item),
      data.parts,
    ),
    { status: true },
  );
  const about = new Map(found.map((s) => [s.item.id, s]));
  const leadAmong = (from: readonly Suggestion[]) => {
    const ids = new Set(from.map((s) => s.item.id));
    return leadOf(
      cards.filter((c) => ids.has(c.item.id)),
      (c) => !owned.has(c.item.id) && !!about.get(c.item.id)?.backdrop,
    );
  };
  // Сначала среди пришедших с фильмом, потом в первом ответе: ни он, ни «Ещё» баннер не меняют.
  const lead = leadAmong(near) ?? leadAmong(later[0] ?? []);
  const of = lead && about.get(lead.item.id);
  const rest = cards.filter((c) => c !== lead);
  const filling = pages > 1 && answer.isPending;
  const failed = answer.isError && !answer.data;
  const whole =
    filling || failed || answer.hasNextPage
      ? Math.max(1, Math.floor(rest.length / STEP))
      : Math.ceil(rest.length / STEP);
  const count = Math.min(whole, shown ?? 1);
  const more = () => {
    if (failed) return void answer.refetch();
    show(count + 1);
    if (count >= whole) void answer.fetchNextPage();
  };
  return {
    lead:
      lead && of
        ? { card: lead, backdrop: of.backdrop, about: of.about }
        : null,
    portions: Array.from({ length: count }, (_, i) =>
      rest.slice(i * STEP, (i + 1) * STEP),
    ),
    ghosts: filling
      ? Math.max(0, Math.min(STEP, pages * PAGE - 1) - rest.length)
      : 0,
    pending: !ready,
    more:
      !filling && (failed || count < whole || answer.hasNextPage) ? more : null,
    loadingMore: answer.isFetchingNextPage,
    error: answer.error,
  };
}
