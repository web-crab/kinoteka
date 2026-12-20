import { useMemo } from 'react';
import { useCfg, useServices } from '../app/context';
import type { Services } from '../app/services';
import type { GithubClient } from './github/client';
import type { OmdbClient } from './omdb/client';
import type { TmdbClient } from './tmdb/client';
import type { WikidataClient } from './wikidata/client';

// Where the data comes from: TMDB, OMDb, Wikidata. Only the data hooks in `shared` ask
// here (`useCards`, `useTitleWindow`, …); screens never do (eslint.config.js).

/** The TMDB client for the key in the settings; null without one. For the router's loaders. */
export const tmdbOf = ({ backend, config }: Services): TmdbClient | null =>
  backend.tmdb({ tmdb: config.get().tmdb, gh: '', repo: '' });

/** The TMDB client for the current key; the same object while the key stays. */
export function useTmdb(): TmdbClient | null {
  const { backend } = useServices();
  const key = useCfg().tmdb;
  // backend.tmdb() reads only the TMDB key of the config.
  return useMemo(
    () => backend.tmdb({ tmdb: key, gh: '', repo: '' }),
    [backend, key],
  );
}

/** The OMDb client for the current key; null without one. */
export function useOmdb(): OmdbClient | null {
  const { backend } = useServices();
  const key = useCfg().omdb ?? '';
  return useMemo(
    () => backend.omdb({ tmdb: '', gh: '', repo: '', omdb: key }),
    [backend, key],
  );
}

/** The data repo for the IMDb memory; null without a GitHub token. The same object while they stay. */
export function useGithub(): GithubClient | null {
  const { backend } = useServices();
  const { gh, repo } = useCfg();
  return useMemo(
    () => backend.github({ tmdb: '', gh, repo }),
    [backend, gh, repo],
  );
}

/** Wikidata for the Oscars and Emmys: no key, the same client always. */
export function useWikidata(): WikidataClient {
  return useServices().backend.wikidata();
}
