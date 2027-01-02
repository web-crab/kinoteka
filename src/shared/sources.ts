import { useMemo } from 'react';
import { useCatalog, useCfg, useServices } from '../app/context';
import { kinopoiskKeyOf } from './domain/kinopoisk';
import type { GithubClient } from './github/client';
import type { KinopoiskClient } from './kinopoisk/client';
import type { TmdbClient } from './tmdb/client';

// Откуда берутся данные: TMDB, репозиторий с памятью IMDb и Кинопоиск. Спрашивают здесь только хуки
// данных в `shared` (`useCards`, `useTitleWindow`, …), экраны — никогда (eslint.config.js).

/** Клиент TMDB по нынешнему ключу; пока ключ тот же, тот же и объект. */
export function useTmdb(): TmdbClient {
  const { backend } = useServices();
  const { tmdb } = useCfg();
  return useMemo(() => backend.tmdb({ tmdb }), [backend, tmdb]);
}

/** Репозиторий с данными, где память IMDb. Объект тоже один. */
export function useGithub(): GithubClient {
  const { backend } = useServices();
  const { gh, repo } = useCfg();
  return useMemo(() => backend.github({ gh, repo }), [backend, gh, repo]);
}

/** Клиент Кинопоиска по ключу из каталога; null — ключа нет. Объект тоже один. */
export function useKinopoisk(): KinopoiskClient | null {
  const { backend } = useServices();
  const key = kinopoiskKeyOf(useCatalog().catalog);
  return useMemo(() => backend.kinopoisk(key), [backend, key]);
}
