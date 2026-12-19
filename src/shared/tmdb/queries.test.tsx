import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import type { Cfg } from '../domain/types';
import { MemoryStorage } from '../storage/memory';
import { topOptions, useSearchItems, useTopItems } from './queries';
import { usePersonWindow, useTitleWindow } from './windowQueries';

function setup(cfg: Partial<Cfg> = {}) {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({
      tmdb: 'fake-tmdb-key',
      gh: '',
      repo: 'fake/kinoteka-data',
      ...cfg,
    }),
  );
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

describe('TMDB queries', () => {
  it('title details are cached under a new key', async () => {
    const { services, wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('movie', 603), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.age).toBe('18+'));
    const cache = services.queryClient.getQueryCache();
    expect(
      cache.find({ queryKey: ['tmdb', 'title', 'movie', 603] }),
    ).toBeTruthy();
    expect(
      cache.find({ queryKey: ['tmdb', 'details', 'movie', 603] }),
    ).toBeUndefined();
  });

  it('a window comes with the films of its collection, by date: one query', async () => {
    const { services, wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('movie', 603), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.data?.parts.map((i) => i.tmdb)).toEqual([
        603, 604, 605, 624860,
      ]),
    );
    const keys = services.queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey);
    expect(keys).toEqual([['tmdb', 'title', 'movie', 603]]);
  });

  it('a title without a collection asks for none; a collection that fails leaves the window whole', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const collection = vi.spyOn(tmdb, 'collection');
    const series = renderHook(() => useTitleWindow('tv', 1399), { wrapper });
    await waitFor(() => expect(series.result.current.data?.parts).toEqual([]));
    expect(collection).not.toHaveBeenCalled();
    collection.mockRejectedValue(new Error('TMDB: ошибка 500'));
    const film = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() => expect(film.result.current.data?.parts).toEqual([]));
    expect(film.result.current.data?.collection?.id).toBe(2344);
  });

  it('a collection that failed is asked again on the next open', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const collection = vi
      .spyOn(tmdb, 'collection')
      .mockRejectedValueOnce(new Error('Нет связи с TMDB'));
    const first = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(first.result.current.data?.parts).toEqual([]);
    first.unmount();
    const again = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() =>
      expect(again.result.current.data?.parts.map((p) => p.tmdb)).toEqual([
        603, 604, 605, 624860,
      ]),
    );
    expect(collection).toHaveBeenCalledTimes(2);
  });

  it('the top: the 250 best as titles, in order, from 13 pages', async () => {
    const { services } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const items = await services.queryClient.fetchQuery(
      topOptions(tmdb, 'movie'),
    );
    expect(items).toHaveLength(250);
    expect(items[10]).toMatchObject({
      id: 'movie:129',
      kind: 'cartoon',
      title: 'Унесённые призраками',
      year: '2001',
    });
    expect(items[117]).toMatchObject({ id: 'movie:603', title: 'Матрица' });
    const tv = await services.queryClient.fetchQuery(topOptions(tmdb, 'tv'));
    expect(tv[28]).toMatchObject({ id: 'tv:1399', title: 'Игра престолов' });
  });

  it('useTopItems: the titles of a top once they come; nothing to wait for without a key', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTopItems('tv'), { wrapper });
    expect(result.current).toMatchObject({ items: [], pending: true });
    await waitFor(() => expect(result.current.items).toHaveLength(250));
    expect(result.current).toMatchObject({ pending: false, error: null });
    expect(result.current.items[2]!.title).toBe('Аркейн');

    const none = renderHook(() => useTopItems('tv'), {
      wrapper: setup({ tmdb: '' }).wrapper,
    });
    expect(none.result.current).toMatchObject({
      items: [],
      pending: false,
      noKey: true,
    });
  });

  it('useSearchItems returns films and series, and people apart', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useSearchItems('ри'), { wrapper });
    await waitFor(() =>
      expect(result.current.items.map((i) => i.id)).toEqual([
        'movie:603',
        'movie:604',
        'movie:55931',
      ]),
    );
    expect(result.current.people.map((p) => p.name)).toEqual(['Киану Ривз']);
    expect(result.current).toMatchObject({ pending: false, error: null });
  });

  it('useSearchItems is idle without a TMDB key and for one letter', () => {
    const noKey = setup({ tmdb: '' });
    const a = renderHook(() => useSearchItems('матрица'), {
      wrapper: noKey.wrapper,
    });
    expect(a.result.current).toEqual({
      items: [],
      people: [],
      pending: false,
      error: null,
    });
    const oneLetter = setup();
    const b = renderHook(() => useSearchItems('м'), {
      wrapper: oneLetter.wrapper,
    });
    expect(b.result.current).toEqual({
      items: [],
      people: [],
      pending: false,
      error: null,
    });
    for (const { services } of [noKey, oneLetter]) {
      const queries = services.queryClient.getQueryCache().getAll();
      expect(queries.map((q) => q.state.fetchStatus)).not.toContain('fetching');
      expect(queries.filter((q) => q.state.data !== undefined)).toEqual([]);
    }
  });

  it('a person window is kept mapped', async () => {
    const { services, wrapper } = setup();
    const person = renderHook(() => usePersonWindow(6384), { wrapper });
    await waitFor(() =>
      expect(person.result.current.data?.name).toBe('Киану Ривз'),
    );
    const raw = services.queryClient.getQueryData(['tmdb', 'person', 6384]);
    expect(raw).toEqual(person.result.current.data);
  });

  it('an unknown title ends in an error with the TMDB text', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('tv', 5), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('TMDB: ошибка 404');
  });
});
