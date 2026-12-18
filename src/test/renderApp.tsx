import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { bootstrapHistory, type SheetState } from '../app/nav';
import { createAppRouter } from '../app/router';
import { createServices, type Services } from '../app/services';
import { preloadWindows } from '../app/windows';
import { createFakeBackend, seedFakeRemote } from '../backend/fake';
import fixture from '../backend/fixtures/catalog.json';
import { fix } from '../shared/domain/catalog';
import type { Catalog, Cfg, View } from '../shared/domain/types';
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

/** The app over the given services at `path`, once the router has the address loaded. */
export async function renderAppWith(
  services: Services,
  opts: { path?: string; state?: SheetState } = {},
) {
  const base = import.meta.env.BASE_URL;
  // The router first: its history marks the entry it finds as its own.
  const router = createAppRouter(services);
  history.replaceState(
    opts.state ?? null,
    '',
    base.replace(/\/$/, '') + (opts.path ?? '/'),
  );
  bootstrapHistory(base);
  await router.load();
  return {
    ...render(<App services={services} router={router} />),
    router,
  };
}

/** The app on the fake backend, logged in, with the fixture catalog. */
export async function renderApp(
  opts: Seed & { path?: string; state?: SheetState } = {},
) {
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
