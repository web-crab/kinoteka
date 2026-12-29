import type { UseQueryResult } from '@tanstack/react-query';
import { useCfg } from '../app/context';
import { TmdbError } from './tmdb/client';

/** Почему ответа TMDB нет и не будет: нет ключа или ошибка с её текстом. */
export type Trouble = 'noKey' | Error;

/** У TMDB такого нет: повторять незачем. */
export const isMissing = (trouble: Trouble | null): boolean =>
  trouble instanceof TmdbError && trouble.status === 404;

/** TMDB нужен ключ: его нет или он не подошёл. */
export const needsKey = (trouble: Trouble): boolean =>
  trouble === 'noKey' ||
  (trouble instanceof TmdbError && trouble.status === 401);

/** Что с ответом TMDB не так; null — он есть или ещё в пути. */
export function useTrouble(answer: UseQueryResult): Trouble | null {
  const noKey = !useCfg().tmdb;
  if (answer.data !== undefined) return null;
  return noKey ? 'noKey' : answer.error;
}
