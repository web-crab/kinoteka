import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { createAppRouter } from '../app/router';
import { createServices, type Services } from '../app/services';
import { preloadWindows } from '../app/windows';
import { createFakeBackend, seedFakeRemote } from '../backend/fake';
import fixture from '../backend/fixtures/catalog.json';
import { fix } from '../shared/domain/catalog';
import type { Catalog, Cfg, Item, View } from '../shared/domain/types';
import { MemoryStorage } from '../shared/storage/memory';

// The app preloads the window code once the catalog is up; a test opens a window at once.
await preloadWindows();

/** The keys inside the fake login file. */
export const TEST_CFG: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
  omdb: 'fake-omdb-key',
};

interface Seed {
  catalog?: Catalog;
  cfg?: Partial<Cfg>;
  view?: Partial<View>;
  /** The search history, stored as is under kt-dev.recent. */
  recent?: unknown;
  /** 'cdn' for tests that read picture addresses; jsdom loads no pictures. */
  images?: 'cdn' | 'local';
}

/** Services on the fake backend over MemoryStorage: logged in, fixture catalog locally and remotely. */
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
  if (seed.view) {
    storage.setItem(
      'kt-dev.view',
      JSON.stringify({
        st: 'later',
        kd: 'all',
        tg: [],
        nt: false,
        ...seed.view,
      }),
    );
  }
  const backend = createFakeBackend({
    storage,
    images: seed.images ?? 'local',
  });
  const services = createServices(backend, { storage, persist: false });
  return { storage, backend, services };
}

/** Where the app opens: an address, the steps of history beneath it, a card's record. */
export interface At {
  /** Without the base, as a link of the app has it: `/movie/603?st=liked`. */
  path?: string;
  /** Earlier steps of history, the oldest first; none: a direct link. */
  beneath?: string[];
  /** The record a card passes with its window's address. */
  item?: Item;
}

/** The app over the given services, on a history of its own, once the router has loaded. */
export async function renderAppWith(services: Services, at: At = {}) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const href = base + (at.path ?? '/');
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

/** The app on the fake backend, logged in, with the fixture catalog. */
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
