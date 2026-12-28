import type { UseQueryResult } from '@tanstack/react-query';
import { useCfg } from '../app/context';

/** Почему ответа TMDB нет и не будет: нет ключа или ошибка с её текстом. */
export type Trouble = 'noKey' | Error;

/** Что с ответом TMDB не так; null — он есть или ещё в пути. */
export function useTrouble(answer: UseQueryResult): Trouble | null {
  const noKey = !useCfg().tmdb;
  if (answer.data !== undefined) return null;
  return noKey ? 'noKey' : answer.error;
}
