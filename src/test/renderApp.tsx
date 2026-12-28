import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { createAppRouter } from '../app/router';
import { createServices, type Services } from '../app/services';
import { createFakeBackend, seedFakeRemote } from '../backend/fake';
import fixture from '../backend/fixtures/catalog.json';
import { fix } from '../shared/domain/catalog';
import type { Catalog, Cfg, Item } from '../shared/domain/types';
import { MemoryStorage } from '../shared/storage/memory';

/** Карточки записей на странице: ссылки на них, а не типы и фильтры над ними. */
export const cards = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('link')
    .filter((a) => /\/(movie|tv)\/\d+/.test(a.getAttribute('href') ?? ''));

/** Ключи внутри тестового файла входа. */
export const TEST_CFG: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
};

interface Seed {
  catalog?: Catalog;
  cfg?: Partial<Cfg>;
  /** Недавнее в поиске, как лежит под kt-dev.recent. */
  recent?: unknown;
  /** 'cdn' — тестам, которые читают адреса картинок; jsdom их не грузит. */
  images?: 'cdn' | 'local';
  /** Кэш запросов и память на диске (idb-keyval, его подменяет тест). */
  persist?: boolean;
}

/** Сервисы на фейковом бэкенде: вход выполнен, каталог из фикстуры здесь и на сервере. */
export function createTestServices(seed: Seed = {}) {
  const storage = new MemoryStorage();
  const catalog = seed.catalog ?? fix(structuredClone(fixture));
  storage.setItem('kt-dev.cfg', JSON.stringify({ ...TEST_CFG, ...seed.cfg }));
  storage.setItem('kt-dev.data', JSON.stringify(catalog));
  storage.setItem('kt-dev.sha', JSON.stringify('fake-1'));
  seedFakeRemote(storage, catalog);
  if (seed.recent !== undefined) {
    storage.setItem('kt-dev.recent', JSON.stringify(seed.recent));
  }
  const backend = createFakeBackend({
    storage,
    images: seed.images ?? 'local',
  });
  const services = createServices(backend, {
    storage,
    persist: seed.persist ?? false,
  });
  return { storage, backend, services };
}

/** Где открывается сайт: адрес, шаги истории под ним, запись от карточки. */
export interface At {
  /** Без базового пути: `/movie/603`. Не назван — список «Напотом»; главная — `/`. */
  path?: string;
  /** Прежние шаги истории, старый первым; их нет — прямая ссылка. */
  beneath?: string[];
  /** Запись, которую карточка передаёт с адресом страницы. */
  item?: Item;
}

/** Сайт на данных сервисах, со своей историей, когда роутер загрузился. */
export async function renderAppWith(services: Services, at: At = {}) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const href = base + (at.path ?? '/later');
  const beneath = (at.beneath ?? []).map((p) => base + p);
  const history = createMemoryHistory({ initialEntries: [...beneath, href] });
  if (at.item) history.replace(href, { item: at.item });
  const router = createAppRouter(services, history);
  await router.load();
  return {
    ...render(<App services={services} router={router} />),
    router,
  };
}

/** Сайт на фейковом бэкенде: вход выполнен, каталог из фикстуры. */
export async function renderApp(opts: Seed & At = {}) {
  const { storage, backend, services } = createTestServices(opts);
  const user = userEvent.setup();
  return {
    ...(await renderAppWith(services, opts)),
    services,
    backend,
    storage,
    user,
  };
}
