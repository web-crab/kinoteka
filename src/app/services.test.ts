import { QueryObserver } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import { createRealBackend } from '../backend/real';
import fixture from '../backend/fixtures/catalog.json';
import { deleteTag, toggleTag } from '../shared/domain/catalog';
import { addQuery } from '../shared/domain/recent';
import type { Cfg } from '../shared/domain/types';
import { MemoryStorage } from '../shared/storage/memory';
import { createServices } from './services';

const cfg: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
};

function fakeServices(view?: unknown) {
  const storage = new MemoryStorage();
  storage.setItem('kt-dev.cfg', JSON.stringify(cfg));
  storage.setItem('kt-dev.data', JSON.stringify(fixture));
  if (view) storage.setItem('kt-dev.view', JSON.stringify(view));
  const backend = createFakeBackend({ storage, images: 'local' });
  return {
    storage,
    services: createServices(backend, { storage, persist: false }),
  };
}

describe('createServices', () => {
  it('keeps the search history under kt-dev.recent', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'kt-dev.recent',
      JSON.stringify({ queries: ['нолан'], titles: [] }),
    );
    const backend = createFakeBackend({ storage, images: 'local' });
    const services = createServices(backend, { storage, persist: false });
    expect(services.recent.get().queries).toEqual(['нолан']);
    services.recent.set((r) => addQuery(r, 'матрица'));
    expect(JSON.parse(storage.getItem('kt-dev.recent')!).queries).toEqual([
      'матрица',
      'нолан',
    ]);
  });

  it('reads old kt.* values without touching the network', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'kt.cfg',
      '{"tmdb":"k","gh":"t","repo":"web-crab/kinoteka-data"}',
    );
    storage.setItem('kt.view', '{"st":"liked","kd":"cartoon"}');
    const fetch = vi.fn<typeof globalThis.fetch>();
    const services = createServices(createRealBackend({ fetch }), {
      storage,
      persist: false,
    });
    expect(services.config.get()).toEqual({
      tmdb: 'k',
      gh: 't',
      repo: 'web-crab/kinoteka-data',
      omdb: '',
    });
    expect(services.view.get()).toEqual({
      st: 'liked',
      kd: 'cartoon',
      tg: [],
      nt: false,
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
      omdb: '',
    });
    expect(services.view.get()).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
      nt: false,
    });
  });

  it("a new OMDb key drops OMDb's answers without an IMDb answer, and only those: they are asked anew", () => {
    const { services } = fakeServices();
    const { queryClient } = services;
    const omdb = (imdb: string) => ['omdb', 'movie', imdb];
    queryClient.setQueryData(omdb('tt1'), { info: null, failed: true });
    queryClient.setQueryData(omdb('tt2'), { info: null });
    queryClient.setQueryData(omdb('tt3'), {
      info: { imdb: 8.7, award: null },
    });
    queryClient.setQueryData(['card', 'movie', 1], { country: 'US' });
    const kept = (key: unknown[]) =>
      queryClient.getQueryData(key) !== undefined;
    services.config.set((c) => ({ ...c, tmdb: 'another-tmdb' }));
    expect([omdb('tt1'), omdb('tt2'), omdb('tt3')].map(kept)).toEqual([
      true,
      true,
      true,
    ]);
    services.config.set((c) => ({ ...c, omdb: 'new-omdb-key' }));
    expect([omdb('tt1'), omdb('tt2'), omdb('tt3')].map(kept)).toEqual([
      false,
      false,
      true,
    ]);
    expect(kept(['card', 'movie', 1])).toBe(true);
  });

  it('a new TMDB key drops what failed with the old one, and only that: it is asked anew', async () => {
    const { services } = fakeServices();
    const { queryClient } = services;
    const fail = () => Promise.reject(new Error('TMDB не принял ключ'));
    for (const key of [
      ['card', 'movie', 1],
      ['tmdb', 'title', 'movie', 1],
    ]) {
      await queryClient
        .fetchQuery({ queryKey: key, queryFn: fail, retry: false })
        .catch(() => {});
    }
    await queryClient.fetchQuery({
      queryKey: ['card', 'movie', 2],
      queryFn: () => Promise.resolve('ok'),
    });
    services.config.set((c) => ({ ...c, tmdb: 'another-tmdb' }));
    expect(queryClient.getQueryState(['card', 'movie', 1])).toBeUndefined();
    expect(
      queryClient.getQueryState(['tmdb', 'title', 'movie', 1]),
    ).toBeUndefined();
    expect(queryClient.getQueryData(['card', 'movie', 2])).toBe('ok');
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

  it('persists config and view', () => {
    const { services, storage } = fakeServices();
    services.view.set((v) => ({ ...v, st: 'meh' }));
    services.config.set((c) => ({ ...c, tmdb: 'new' }));
    expect(JSON.parse(storage.getItem('kt-dev.view')!)).toMatchObject({
      st: 'meh',
    });
    expect(JSON.parse(storage.getItem('kt-dev.cfg')!)).toMatchObject({
      tmdb: 'new',
    });
  });

  it('drops deleted tags from the view', async () => {
    const { services } = fakeServices({
      st: 'liked',
      kd: 'all',
      tg: ['однажды', 'пересмотреть'],
    });
    services.catalog.change(deleteTag('однажды'), 'delete #однажды');
    expect(services.view.get().tg).toEqual(['пересмотреть']);
    await services.catalog.idle();
  });

  it('switching config switches the catalog remote', async () => {
    const { services } = fakeServices();
    services.catalog.change(toggleTag('movie:603', 'x', true), '+#x: Матрица');
    await services.catalog.idle();
    expect(services.backend).toMatchObject({ mode: 'fake' });
    expect(services.toasts.get()).toBeNull();
    services.config.set((c) => ({ ...c, gh: '' }));
    services.catalog.change(toggleTag('movie:603', 'y', true), '+#y: Матрица');
    expect(services.toasts.get()?.text).toBe(
      'Сохранено только на этом устройстве — добавьте токен GitHub в настройках',
    );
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
  /** A stand-in IndexedDB that only counts how often it is opened. */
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
    await createServices(backend, { storage }).restoreCache();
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
