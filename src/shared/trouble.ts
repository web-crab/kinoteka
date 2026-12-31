import type { UseQueryResult } from '@tanstack/react-query';
import { TmdbError } from './tmdb/client';

/** Такого номера у TMDB нет: повторять незачем. */
export const isMissing = (trouble: Error): boolean =>
  trouble instanceof TmdbError && trouble.status === 404;

/** Был сбой, и ответ просят снова. Сам сбой Query к этому времени уже забыл. */
const ASKING = new Error('TMDB: спрашиваем ещё раз');
export const isAsking = (trouble: Error | null): boolean => trouble === ASKING;

/**
 * Почему ответа TMDB нет; null — он есть или в пути впервые. Пока просят ещё раз, сбой остаётся
 * (`isAsking`): иначе на это время со страницы пропадали списки и сама кнопка «Ещё раз».
 */
export function troubleOf(answer: UseQueryResult): Error | null {
  const { data, error, isPlaceholderData, isFetchedAfterMount } = answer;
  // Прежний сезон на месте нового — ещё не ответ.
  if (data !== undefined && !isPlaceholderData) return null;
  return error ?? (isFetchedAfterMount ? ASKING : null);
}
