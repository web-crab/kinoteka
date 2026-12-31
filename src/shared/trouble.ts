import type { UseQueryResult } from '@tanstack/react-query';
import { TmdbError } from './tmdb/client';

/** Такого номера у TMDB нет: повторять незачем. */
export const isMissing = (trouble: Error): boolean =>
  trouble instanceof TmdbError && trouble.status === 404;

/** Почему ответа TMDB нет и не будет; null — он есть или ещё в пути. */
export const troubleOf = (answer: UseQueryResult): Error | null =>
  answer.data === undefined ? answer.error : null;
