/* eslint-disable react-refresh/only-export-components -- провайдер и его хуки — вместе */
import {
  createContext,
  use,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { dayOf } from '../shared/domain/schedule';
import type { Cfg } from '../shared/domain/types';
import { useStore } from '../shared/store/store';
import type { CatalogState } from '../shared/sync/catalogStore';
import type { Services } from './services';

const ServicesContext = createContext<Services | null>(null);
const CfgContext = createContext<Cfg | null>(null);
const CatalogContext = createContext<CatalogState | null>(null);
const TodayContext = createContext<string | null>(null);

const today = () => dayOf(new Date());

/** Раз в минуту и при возвращении во вкладку: в фоне и во сне таймеры стоят. */
function watchDay(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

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
          <TodayContext value={useSyncExternalStore(watchDay, today)}>
            {props.children}
          </TodayContext>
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

/**
 * Сегодняшний день, «2026-12-28». Страница открыта с вечера — в полночь «завтра» на ней станет
 * «сегодня», и на спрятанной тоже. `new Date()` прямо в компоненте так не может: его нечему
 * перерисовать, а React Compiler запомнил бы первый день.
 */
export function useToday(): string {
  const day = use(TodayContext);
  if (!day) throw new Error('ServicesProvider is missing');
  return day;
}
