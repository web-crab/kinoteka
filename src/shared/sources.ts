import { useMemo } from 'react';
import { useCfg, useServices } from '../app/context';
import type { Services } from '../app/services';
import type { GithubClient } from './github/client';
import type { TmdbClient } from './tmdb/client';

// Откуда берутся данные: TMDB и репозиторий с памятью IMDb. Спрашивают здесь только хуки
// данных в `shared` (`useCards`, `useTitleWindow`, …), экраны — никогда (eslint.config.js).

/** Клиент TMDB по ключу из настроек; null — ключа нет. Для загрузчиков маршрутов. */
export const tmdbOf = ({ backend, config }: Services): TmdbClient | null =>
  backend.tmdb({ tmdb: config.get().tmdb, gh: '', repo: '' });

/** Клиент TMDB по нынешнему ключу; пока ключ тот же, тот же и объект. */
export function useTmdb(): TmdbClient | null {
  const { backend } = useServices();
  const key = useCfg().tmdb;
  // backend.tmdb() читает из настроек только ключ TMDB.
  return useMemo(
    () => backend.tmdb({ tmdb: key, gh: '', repo: '' }),
    [backend, key],
  );
}

/** Репозиторий с данными, где память IMDb; null — нет токена GitHub. Объект тоже один. */
export function useGithub(): GithubClient | null {
  const { backend } = useServices();
  const { gh, repo } = useCfg();
  return useMemo(
    () => backend.github({ tmdb: '', gh, repo }),
    [backend, gh, repo],
  );
}
