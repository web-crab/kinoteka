/* eslint-disable react-refresh/only-export-components -- the provider and its hooks belong together */
import { rootRouteId, useSearch } from '@tanstack/react-router';
import { createContext, use, useMemo, type ReactNode } from 'react';
import { pruneView } from '../shared/domain/filters';
import {
  readCatalogSearch,
  toPlace,
  type CatalogPlace,
} from '../shared/domain/place';
import type { Recent } from '../shared/domain/recent';
import type { Cfg } from '../shared/domain/types';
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

export function useRecent(): [
  Recent,
  (next: Recent | ((prev: Recent) => Recent)) => void,
] {
  const { recent } = useServices();
  return [useStore(recent), recent.set];
}

/**
 * Where the catalog is, by the address: the list or the search, the type, the tags and the
 * query. A bare address shows the last list. Tags the catalog no longer has are left out.
 * Only the catalog's own part of the address counts: a window's (the person's order) leaves
 * the catalog under it as it was.
 */
export function useCatalogPlace(): CatalogPlace {
  const search = useSearch({
    from: rootRouteId,
    select: readCatalogSearch,
    structuralSharing: true,
  });
  const last = useStore(useServices().view);
  const { catalog } = useCatalog();
  const place = toPlace(search, last);
  const view = pruneView(place.view, catalog);
  return view === place.view ? place : { ...place, view };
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
