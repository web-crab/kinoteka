import type { Catalog } from '../shared/domain/types';
import { createTmdbClient, type TmdbClient } from '../shared/tmdb/client';

/**
 * Настоящие данные dev-сервера: каталог, память IMDb и ответы TMDB, сохранённые заранее
 * (`npm run dev:data`). Отдаёт их сам dev-сервер (vite-plugins/devData.ts), наружу ничего
 * не уходит.
 */
export interface Snapshot {
  /** Когда снят: новый снимок заменяет каталог, оставшийся в браузере. */
  date: string;
  catalog: Catalog;
  imdb(): Promise<string>;
  tmdb: TmdbClient;
}

/** null — снимка на этом компьютере нет. */
export async function loadSnapshot(): Promise<Snapshot | null> {
  const base = `${import.meta.env.BASE_URL}dev-data`;
  try {
    const r = await fetch(`${base}/catalog.json`);
    if (!r.ok) return null;
    const { date, catalog } = (await r.json()) as Pick<
      Snapshot,
      'date' | 'catalog'
    >;
    return {
      date,
      catalog,
      imdb: async () => (await fetch(`${base}/imdb.json`)).text(),
      tmdb: createTmdbClient({
        key: 'snapshot',
        fetch: (input) => {
          const url = new URL(String(input));
          url.searchParams.delete('api_key');
          return fetch(`${base}/tmdb${url.pathname.slice(2)}${url.search}`);
        },
      }),
    };
  } catch {
    return null;
  }
}
