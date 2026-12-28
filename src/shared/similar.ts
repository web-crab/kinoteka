import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  type InfiniteData,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useServices } from '../app/context';
import { useCards } from './cards';
import { toCard, type Card } from './domain/card';
import { leadOf, similarOf, similarPool } from './domain/similar';
import type { Item, Media } from './domain/types';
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
    const pool = similarPool(data.recommendations, data.parts);
    return similarOf(
      pool.map((item) => toCard(item, memory)),
      owned,
    ).map((c) => c.item);
  });
  return useCards(five, { status: true }).cards;
}

/** Страниц TMDB в одном запросе, по двадцать записей. */
const PORTION = 5;
/**
 * Записей в порции на экране. Столбцов в сетке (`GRID`) от двух до пяти, 60 делится на все:
 * последний ряд полон при любой ширине, пока есть что добавить.
 */
const STEP = 60;
const HOUR = 60 * 60 * 1000;

interface Portion {
  /** Сколько страниц у TMDB всего. */
  pages: number;
  found: Suggestion[];
}

/** Ответы, каждая запись один раз: на соседних страницах TMDB повторяется. */
function once(data: InfiniteData<Portion>): Suggestion[][] {
  const seen = new Set<string>();
  return data.pages.map(({ found }) =>
    found.filter(({ item }) => !seen.has(item.id) && seen.add(item.id)),
  );
}

/** Запрос страницы похожего; его же начинает заранее её маршрут. */
export function similarOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'similar', media, id],
    queryFn: tmdb
      ? async ({ pageParam: { from, known } }): Promise<Portion> => {
          const ask = (page: number) => tmdb.recommendations(media, id, page);
          // Сколько страниц всего, говорит первый ответ: сначала он, потом остальные. У
          // следующих порций это уже известно, и страницы идут разом.
          const head = known ? [] : [await ask(from)];
          const pages = known || (head[0]?.total_pages ?? 1);
          const next = from + head.length;
          const last = Math.min(from + PORTION - 1, pages);
          const rest = await Promise.all(
            Array.from({ length: last - next + 1 }, (_, i) => ask(next + i)),
          );
          return {
            pages,
            found: [...head, ...rest]
              .flatMap((r) => r.results)
              .map((r) => toSuggestion(r, media)),
          };
        }
      : skipToken,
    // `known` — сколько страниц всего; 0 — ещё неизвестно.
    initialPageParam: { from: 1, known: 0 },
    getNextPageParam: (last, _all, { from }) =>
      from + PORTION <= last.pages
        ? { from: from + PORTION, known: last.pages }
        : undefined,
    // Устаревший ответ спросил бы заново все порции и переставил бы их под рукой.
    staleTime: Infinity,
    gcTime: HOUR,
    select: once,
  });
}

export interface SimilarList {
  /** Баннер над списком; null — всё похожее уже в каталоге. */
  lead: { card: Card; backdrop: string; about: string } | null;
  /** Остальное порциями по `STEP`: фильтры и порядок действуют внутри своей. */
  portions: readonly (readonly Card[])[];
  pending: boolean;
  /** Показывает следующую порцию; null — больше нет. */
  more: (() => void) | null;
  loadingMore: boolean;
  error: Error | null;
  /** Первая порция не пришла: спросить снова. */
  retry(): void;
}

/**
 * Страница похожего. В баннере — лучшее из того, чего нет в каталоге (решение пользователя
 * 28.12.2026); каким каталог был, когда страницу открыли, помнит `useOwnedAt`, поэтому
 * сохранённое отсюда с места не уходит. `hidden` — части его коллекции: о них говорит
 * страница фильма. Другому фильму и новому открытию — другая страница (`key`). `shown` —
 * сколько порций раскрыто, помнит шаг истории: «Назад» нужна прежняя высота.
 */
export function useSimilarList(
  media: Media,
  id: number,
  hidden: readonly Pick<Item, 'id'>[],
  shown: number | undefined,
  show: (portions: number) => void,
): SimilarList {
  const answer = useInfiniteQuery(similarOptions(useTmdb(), media, id));
  const opened = useOwnedAt(`${media}:${id}`);
  // Страницу открыли раньше, чем каталог пришёл с GitHub: свои — и те, что пришли.
  const { first } = useCatalog();
  const [early] = useState(!first);
  const owned = new Set(opened);
  if (early) for (const { id } of first?.items ?? []) owned.add(id);
  const found = (answer.data ?? []).flat();
  const { cards, ready } = useCards(
    similarPool(
      found.map(({ item }) => item),
      hidden,
    ),
    { status: true },
  );
  const about = new Map(found.map((s) => [s.item.id, s]));
  // Из первого ответа, чтобы «Ещё» баннер не меняла.
  const near = new Set(answer.data?.[0]?.map(({ item }) => item.id));
  const lead = leadOf(
    cards,
    ({ item }) =>
      near.has(item.id) &&
      !owned.has(item.id) &&
      !!about.get(item.id)?.backdrop,
  );
  const of = lead && about.get(lead.item.id);
  const rest = cards.filter((c) => c !== lead);
  const whole = answer.hasNextPage
    ? Math.max(1, Math.floor(rest.length / STEP))
    : Math.ceil(rest.length / STEP);
  const count = Math.min(whole, shown ?? 1);
  const more = () => {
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
    pending: answer.isPending || !ready,
    more: count < whole || answer.hasNextPage ? more : null,
    loadingMore: answer.isFetchingNextPage,
    error: answer.error,
    retry: () => void answer.refetch(),
  };
}
