// @vitest-environment jsdom
import { QueryObserver } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import { createRealBackend } from '../backend/real';
import fixture from '../backend/fixtures/catalog.json';
import type { Cfg } from '../shared/domain/types';
import { MemoryStorage } from '../shared/storage/memory';
import { createServices, TOAST_MS } from './services';

const cfg: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
};

function fakeServices() {
  const storage = new MemoryStorage();
  storage.setItem('kt-dev.cfg', JSON.stringify(cfg));
  storage.setItem('kt-dev.data', JSON.stringify(fixture));
  const backend = createFakeBackend({ storage, images: 'local' });
  return {
    storage,
    services: createServices(backend, { storage, persist: false }),
  };
}

describe('createServices', () => {
  it('reads old kt.* values without touching the network', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'kt.cfg',
      '{"tmdb":"k","gh":"t","repo":"web-crab/kinoteka-data"}',
    );
    const fetch = vi.fn<typeof globalThis.fetch>();
    const services = createServices(createRealBackend({ fetch }), {
      storage,
      persist: false,
    });
    expect(services.config.get()).toEqual({
      tmdb: 'k',
      gh: 't',
      repo: 'web-crab/kinoteka-data',
    });
    expect(services.catalog.get().catalog).toEqual({ items: [], tags: [] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('starts with an empty config and the default data repo', () => {
    const services = createServices(
      createRealBackend({ fetch: vi.fn<typeof globalThis.fetch>() }),
      { storage: new MemoryStorage(), persist: false },
    );
    expect(services.config.get()).toEqual({
      tmdb: '',
      gh: '',
      repo: 'web-crab/kinoteka-data',
    });
  });

  it('a new TMDB key drops what failed with the old one, and only that: it is asked anew', async () => {
    const { services } = fakeServices();
    const { queryClient } = services;
    const fail = () => Promise.reject(new Error('TMDB не принял ключ'));
    for (const key of [
      ['tmdb', 'person', 1],
      ['tmdb', 'title', 'movie', 1],
    ]) {
      await queryClient
        .fetchQuery({ queryKey: key, queryFn: fail, retry: false })
        .catch(() => {});
    }
    await queryClient.fetchQuery({
      queryKey: ['tmdb', 'title', 'movie', 2],
      queryFn: () => Promise.resolve('ok'),
    });
    services.config.set((c) => ({ ...c, tmdb: 'another-tmdb' }));
    expect(queryClient.getQueryState(['tmdb', 'person', 1])).toBeUndefined();
    expect(
      queryClient.getQueryState(['tmdb', 'title', 'movie', 1]),
    ).toBeUndefined();
    expect(queryClient.getQueryData(['tmdb', 'title', 'movie', 2])).toBe('ok');
  });

  it("a card's data stays in memory when the card is gone: the cache keeps it a week", async () => {
    const { services } = fakeServices();
    const { queryClient } = services;
    const observer = new QueryObserver(queryClient, {
      queryKey: ['card', 'movie', 1],
      queryFn: async () => 'ok',
    });
    const stop = observer.subscribe(() => {});
    await waitFor(() =>
      expect(queryClient.getQueryData(['card', 'movie', 1])).toBe('ok'),
    );
    stop();
    await new Promise((r) => setTimeout(r, 20));
    expect(queryClient.getQueryData(['card', 'movie', 1])).toBe('ok');
  });

  it('persists config', () => {
    const { services, storage } = fakeServices();
    services.config.set((c) => ({ ...c, tmdb: 'new' }));
    expect(JSON.parse(storage.getItem('kt-dev.cfg')!)).toMatchObject({
      tmdb: 'new',
    });
  });

  it('switching config switches the catalog remote', async () => {
    const { services } = fakeServices();
    const old = services.backend.github(services.config.get());
    const next = { ...old, pull: vi.fn(old.pull) };
    vi.spyOn(services.backend, 'github').mockReturnValue(next);
    services.config.set((c) => ({ ...c, gh: 'new' }));
    await services.catalog.idle();
    expect(next.pull).toHaveBeenCalled();
  });

  it('after a logout the catalog is not asked for; the same keys bring it back', async () => {
    const { services } = fakeServices();
    const pull = vi.spyOn(services.backend.github(cfg), 'pull');
    await services.catalog.idle();
    pull.mockClear();
    services.config.set((c) => ({ ...c, tmdb: '', gh: '' }));
    services.catalog.reset();
    await services.catalog.refresh();
    expect(pull).not.toHaveBeenCalled();
    services.config.set(cfg);
    await services.catalog.idle();
    expect(pull).toHaveBeenCalled();
  });

  it('a long toast stays longer: there is more to read', () => {
    vi.useFakeTimers();
    const { services } = fakeServices();
    const shown = (text: string) => {
      services.notify(text);
      let ms = 0;
      for (; !services.toasts.get()?.done; ms += 100) {
        vi.advanceTimersByTime(100);
      }
      return ms;
    };
    expect(shown('Готово')).toBe(TOAST_MS);
    expect(shown('Кинотека не пускает. Загляните в настройки')).toBeGreaterThan(
      3500,
    );
    vi.useRealTimers();
  });

  it('notify bumps the toast id', () => {
    const { services } = fakeServices();
    services.notify('Готово');
    const first = services.toasts.get()!;
    services.notify('Готово');
    const second = services.toasts.get()!;
    expect(first.text).toBe('Готово');
    expect(second.text).toBe('Готово');
    expect(second.id).toBeGreaterThan(first.id);
  });
});

describe('the copy of the query cache on the disk', () => {
  /** Вместо IndexedDB: только считает, сколько раз её открыли. */
  function indexedDbOpens() {
    const open = vi.fn(() => {
      throw new Error('no disk here');
    });
    vi.stubGlobal('indexedDB', { open });
    return open;
  }

  async function startIn(mode: string) {
    vi.stubEnv('MODE', mode);
    const storage = new MemoryStorage();
    const backend = createFakeBackend({ storage, images: 'local' });
    await createServices(backend, { storage }).restored;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('the built site reads and keeps it', async () => {
    const open = indexedDbOpens();
    await startIn('production');
    expect(open).toHaveBeenCalled();
  });

  it('`npm run dev` keeps the cache in memory: a reload shows what the code maps now', async () => {
    const open = indexedDbOpens();
    await startIn('development');
    expect(open).not.toHaveBeenCalled();
  });
});
