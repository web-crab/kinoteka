import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  type InfiniteData,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '../app/context';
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
      ? async ({ pageParam }): Promise<Portion> => {
          const ask = (page: number) => tmdb.recommendations(media, id, page);
          // Сколько страниц всего, говорит только ответ: остальные — после первой.
          const from = pageParam * PORTION + 1;
          const first = await ask(from);
          const pages = first.total_pages ?? 1;
          const count = Math.min(PORTION, pages - from + 1);
          const rest = await Promise.all(
            Array.from({ length: Math.max(0, count - 1) }, (_, i) =>
              ask(from + 1 + i),
            ),
          );
          return {
            pages,
            found: [first, ...rest]
              .flatMap((r) => r.results)
              .map((r) => toSuggestion(r, media)),
          };
        }
      : skipToken,
    initialPageParam: 0,
    getNextPageParam: (last, _all, portion) =>
      (portion + 1) * PORTION < last.pages ? portion + 1 : undefined,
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
 * страница фильма.
 */
export function useSimilarList(
  media: Media,
  id: number,
  hidden: readonly Pick<Item, 'id'>[],
): SimilarList {
  const answer = useInfiniteQuery(similarOptions(useTmdb(), media, id));
  const key = `${media}:${id}`;
  const owned = useOwnedAt(key);
  const [asked, setAsked] = useState({ key, count: 0 });
  const away = new Set(hidden.map((i) => i.id));
  const found = (answer.data ?? [])
    .flat()
    .filter(({ item }) => !away.has(item.id));
  const { cards, ready } = useCards(
    found.map(({ item }) => item),
    { status: true },
  );
  const about = new Map(found.map((s) => [s.item.id, s]));
  // Из первого ответа, чтобы «Ещё» баннер не меняла.
  const near = new Set(answer.data?.[0]?.map(({ item }) => item.id));
  const lead = leadOf(
    cards.filter((c) => near.has(c.item.id)),
    ({ item }) => !owned.has(item.id) && !!about.get(item.id)?.backdrop,
  );
  const of = lead && about.get(lead.item.id);
  const rest = cards.filter((c) => c !== lead);
  const whole = answer.hasNextPage
    ? Math.max(1, Math.floor(rest.length / STEP))
    : Math.ceil(rest.length / STEP);
  // Страницу открыли заново, а ответов в кэше несколько: «Ещё» здесь уже жали, и «Назад»
  // нужна прежняя высота.
  const again = (answer.data?.length ?? 0) > 1 ? whole : 1;
  const count = Math.min(
    whole,
    asked.key === key && asked.count ? asked.count : again,
  );
  const more = () => {
    setAsked({ key, count: count + 1 });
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
