/* eslint-disable react-refresh/only-export-components -- the provider and its hooks belong together */
import { rootRouteId, useSearch } from '@tanstack/react-router';
import { createContext, use, type ReactNode } from 'react';
import { allTags } from '../shared/domain/catalog';
import {
  pickList,
  readCatalogSearch,
  toPlace,
  type CatalogPlace,
} from '../shared/domain/place';
import type { Recent } from '../shared/domain/recent';
import type { Cfg } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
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
 * Where the catalog is, by the address: a list, a tag's list or the search, the type and
 * the query. A bare address shows the home page. A tag the catalog no longer has (deleted
 * or renamed under its open list) is no list: the last one shows. Only the catalog's own
 * part of the address counts: a window's (the person's order) leaves the catalog under it
 * as it was.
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
  return place.tag === undefined || allTags(catalog).includes(place.tag)
    ? place
    : pickList(place, place.view.st);
}

export function useCatalog(): CatalogState {
  return useStore(useServices().catalog);
}
