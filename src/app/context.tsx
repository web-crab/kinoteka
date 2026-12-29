/* eslint-disable react-refresh/only-export-components -- провайдер и его хуки — вместе */
import { createContext, use, type ReactNode } from 'react';
import type { Cfg } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
import type { Services } from './services';

const ServicesContext = createContext<Services | null>(null);
const CfgContext = createContext<Cfg | null>(null);
const CatalogContext = createContext<CatalogState | null>(null);

/**
 * Сервисы, настройки и состояние каталога. На настройки и каталог подписан сам провайдер, а не
 * каждый экран: у спрятанной страницы (`Kept`) подписок нет, а контекст до неё доходит. Правка
 * на странице фильма перерисовывает список под ней заранее, а не на «Назад», и неудачный поиск
 * спрашивает TMDB уже новым ключом.
 */
export function ServicesProvider(props: {
  services: Services;
  children: ReactNode;
}) {
  return (
    <ServicesContext value={props.services}>
      <CfgContext value={useStore(props.services.config)}>
        <CatalogContext value={useStore(props.services.catalog)}>
          {props.children}
        </CatalogContext>
      </CfgContext>
    </ServicesContext>
  );
}

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error('ServicesProvider is missing');
  return services;
}

export function useCfg(): Cfg {
  const cfg = use(CfgContext);
  if (!cfg) throw new Error('ServicesProvider is missing');
  return cfg;
}

export function useCatalog(): CatalogState {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('ServicesProvider is missing');
  return catalog;
}
