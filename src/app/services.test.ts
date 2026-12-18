import { QueryObserver } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

  it('a new OMDb key asks again the cards without an IMDb answer, and only those', () => {
    const { services } = fakeServices();
    const { queryClient } = services;
    const brief = { rating: 8.2, country: 'US', imdb: 'tt1' };
    const card = (id: number) => ['card', 'movie', id];
    queryClient.setQueryData(card(1), { brief, omdb: null, failed: true });
    queryClient.setQueryData(card(2), { brief, omdb: null });
    queryClient.setQueryData(card(3), {
      brief,
      omdb: { imdb: 8.7, award: null },
    });
    const invalid = (id: number) =>
      queryClient.getQueryState(card(id))?.isInvalidated;
    services.config.set((c) => ({ ...c, tmdb: 'another-tmdb' }));
    expect(invalid(1)).toBe(false);
    services.config.set((c) => ({ ...c, omdb: 'new-omdb-key' }));
    expect([invalid(1), invalid(2), invalid(3)]).toEqual([true, true, false]);
  });

  it('a new TMDB key asks again what failed with the old one, and only that', async () => {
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
    services.config.set((c) => ({ ...c, omdb: 'new-omdb-key' }));
    expect(queryClient.getQueryState(['card', 'movie', 1])?.status).toBe(
      'error',
    );
    services.config.set((c) => ({ ...c, tmdb: 'another-tmdb' }));
    await waitFor(() => {
      expect(queryClient.getQueryState(['card', 'movie', 1])?.status).toBe(
        'pending',
      );
      expect(
        queryClient.getQueryState(['tmdb', 'title', 'movie', 1])?.status,
      ).toBe('pending');
    });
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

  it('keeps tags chosen in the search out of the stored view: a reload opens the list without them', () => {
    const { services, storage } = fakeServices({
      st: 'liked',
      kd: 'all',
      tg: [],
    });
    const saved = () => JSON.parse(storage.getItem('kt-dev.view')!);
    services.searching.set(true);
    services.view.set((v) => ({ ...v, kd: 'film', tg: ['пересмотреть'] }));
    expect(saved()).toMatchObject({
      st: 'liked',
      kd: 'film',
      tg: [],
      nt: false,
    });
    services.searching.set(false);
    services.view.set((v) => ({ ...v, tg: ['пересмотреть'] }));
    expect(saved().tg).toEqual(['пересмотреть']);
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
