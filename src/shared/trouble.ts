import type { UseQueryResult } from '@tanstack/react-query';
import { TmdbError } from './tmdb/client';

/** Ответа TMDB нет: что об этом сказать и как спросить ещё раз. */
export interface Trouble {
  /** Такого номера у TMDB нет: повторять незачем. */
  missing: boolean;
  /** Спрашиваем ещё раз. */
  busy: boolean;
  retry(): void;
}

/**
 * Почему ответа нет; null — он есть или в пути впервые. Пока просят ещё раз, сбой остаётся: иначе на
 * это время со страницы пропадали списки и сама кнопка «Ещё раз».
 */
export function troubleOf(answer: UseQueryResult): Trouble | null {
  // Прежний сезон на месте нового — ещё не ответ.
  if (answer.data !== undefined && !answer.isPlaceholderData) return null;
  const { error, isFetchedAfterMount, isFetching, refetch } = answer;
  // На повторе Query сбой забывает, но помнит, что запрос на этой странице уже кончался.
  if (!error && !isFetchedAfterMount) return null;
  return {
    missing: error instanceof TmdbError && error.status === 404,
    busy: isFetching,
    retry: () => void refetch(),
  };
}
