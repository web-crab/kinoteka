/* eslint-disable react-refresh/only-export-components -- провайдер и его хуки — вместе */
import { createContext, use, type ReactNode } from 'react';
import type { Recent } from '../shared/domain/recent';
import type { Cfg } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
import type { Services } from './services';

const ServicesContext = createContext<Services | null>(null);
/** Без `sha`: он меняется с каждым сохранением, а экранам не нужен. */
type OnScreen = Omit<CatalogState, 'sha'>;
const CatalogContext = createContext<OnScreen | null>(null);

/**
 * Сервисы и состояние каталога. На каталог подписан сам провайдер, а не каждый экран: у
 * спрятанной страницы (`Kept`) подписок нет, а контекст до неё доходит. Правка на странице
 * фильма перерисовывает список под ней заранее, а не на «Назад».
 */
export function ServicesProvider(props: {
  services: Services;
  children: ReactNode;
}) {
  const { catalog, unsaved, firstIds } = useStore(props.services.catalog);
  return (
    <ServicesContext value={props.services}>
      <CatalogContext value={{ catalog, unsaved, firstIds }}>
        {props.children}
      </CatalogContext>
    </ServicesContext>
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

export function useCatalog(): OnScreen {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('ServicesProvider is missing');
  return catalog;
}
