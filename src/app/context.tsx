/* eslint-disable react-refresh/only-export-components -- the provider and its hooks belong together */
import { createContext, use, useMemo, type ReactNode } from 'react';
import type { Recent } from '../shared/domain/recent';
import type { Cfg, View } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
import type { OmdbClient } from '../shared/omdb/client';
import type { TmdbClient } from '../shared/tmdb/client';
import type { WikidataClient } from '../shared/wikidata/client';
import type { Services } from './services';

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider(props: {
  services: Services;
  children: ReactNode;
}) {
  return (
    <ServicesContext value={props.services}>{props.children}</ServicesContext>
  );
}

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error('ServicesProvider is missing');
  return services;
}

export function useCfg(): Cfg {
  return useStore(useServices().config);
}

export function useViewState(): [
  View,
  (next: View | ((prev: View) => View)) => void,
] {
  const { view } = useServices();
  return [useStore(view), view.set];
}

export function useRecent(): [
  Recent,
  (next: Recent | ((prev: Recent) => Recent)) => void,
] {
  const { recent } = useServices();
  return [useStore(recent), recent.set];
}

/**
 * Whether the search is the place, and the ways in and out. It is no step of the browser
 * history: «Назад» does not lead out of it, and its query waits while a list is shown.
 */
export function useSearchPlace() {
  const { searching } = useServices();
  return {
    searching: useStore(searching),
    enter: () => searching.set(true),
    leave: () => searching.set(false),
  };
}

export function useCatalog(): CatalogState {
  return useStore(useServices().catalog);
}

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

/** Wikidata for the Oscars and Emmys: no key, the same client always. */
export function useWikidata(): WikidataClient {
  return useServices().backend.wikidata();
}
