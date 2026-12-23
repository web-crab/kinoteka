import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import type { Cfg } from '../domain/types';
import { MemoryStorage } from '../storage/memory';
import { titleOptions, usePersonWindow, useTitleWindow } from './windowQueries';

const DAY = 24 * 60 * 60 * 1000;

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

  it('a series that still airs comes with the dated episodes of its season, and is asked again in a day', async () => {
    const { services, wrapper } = setup();
    const season = vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    );
    const { result } = renderHook(() => useTitleWindow('tv', 100088), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.episodes).toHaveLength(7));
    expect(season).toHaveBeenCalledWith(100088, 3);
    expect(result.current.data?.episodes[6]).toMatchObject({
      season: 3,
      episode: 7,
      finale: true,
    });
    const query = services.queryClient
      .getQueryCache()
      .find({ queryKey: ['tmdb', 'title', 'tv', 100088] })!;
    expect(query.isStaleByTime(DAY - 1000)).toBe(false);
    const { staleTime } = titleOptions(null, 'tv', 100088);
    expect(typeof staleTime === 'function' && staleTime(query as never)).toBe(
      DAY,
    );
  });

  it('a season that fails leaves the last and the next episode of the details', async () => {
    const { services, wrapper } = setup();
    vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    ).mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useTitleWindow('tv', 100088), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeTruthy());
    expect(result.current.data?.episodes.map((e) => e.episode)).toEqual([4, 5]);
  });

  it('an ended series and a film ask for no season', async () => {
    const { services, wrapper } = setup();
    const season = vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    );
    const { result } = renderHook(() => useTitleWindow('tv', 1399), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeTruthy());
    expect(season).not.toHaveBeenCalled();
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
