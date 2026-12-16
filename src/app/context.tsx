/* eslint-disable react-refresh/only-export-components -- the provider and its hooks belong together */
import { createContext, use, useMemo, type ReactNode } from 'react';
import type { Recent } from '../shared/domain/recent';
import type { Cfg, View } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
import type { TmdbClient } from '../shared/tmdb/client';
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
