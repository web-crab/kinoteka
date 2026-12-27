/* eslint-disable react-refresh/only-export-components -- провайдер и его хуки — вместе */
import { rootRouteId, useSearch } from '@tanstack/react-router';
import { createContext, use, type ReactNode } from 'react';
import {
  readCatalogSearch,
  shownPlace,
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
 * Где каталог, по адресу: список, список тега или поиск, тип и запрос. Пустой адрес —
 * главная. Тег, которого в каталоге больше нет (удалён или переименован под открытым
 * списком), — не список: на его месте последний (`shownPlace`). Считается только своя часть
 * адреса: часть окна (порядок у человека) оставляет каталог под ним как был.
 */
export function useCatalogPlace(): CatalogPlace {
  const search = useSearch({
    from: rootRouteId,
    select: readCatalogSearch,
    structuralSharing: true,
  });
  const last = useStore(useServices().view);
  const { catalog } = useCatalog();
  return shownPlace(search, last, catalog);
}

export function useCatalog(): CatalogState {
  return useStore(useServices().catalog);
}
