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

  it('a top: the 250 best of a type as titles, in order', async () => {
    const { services } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const cartoons = await services.queryClient.fetchQuery(
      topOptions(tmdb, 'cartoon'),
    );
    expect(cartoons).toHaveLength(250);
    expect(cartoons[10]).toMatchObject({
      id: 'movie:129',
      kind: 'cartoon',
      title: 'Унесённые призраками',
      year: '2001',
    });
    const films = await services.queryClient.fetchQuery(
      topOptions(tmdb, 'film'),
    );
    expect(films[117]).toMatchObject({ id: 'movie:603', title: 'Матрица' });
    const series = await services.queryClient.fetchQuery(
      topOptions(tmdb, 'series'),
    );
    expect(series[28]).toMatchObject({
      id: 'tv:1399',
      title: 'Игра престолов',
    });
  });

  it('a top is counted as IMDb counts: the best by score with enough votes and the most voted, weighted by votes; no documentaries, talk shows, news or reality', async () => {
    const { services } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const discover = vi.spyOn(tmdb, 'discover');
    const byScore = { sort_by: 'vote_average.desc' };
    const byVotes = { sort_by: 'vote_count.desc' };
    await services.queryClient.fetchQuery(topOptions(tmdb, 'film'));
    // 13 pages of the best by score, 7 of the most voted.
    expect(discover).toHaveBeenCalledTimes(20);
    const film = { without_genres: '16|99' };
    expect(discover).toHaveBeenCalledWith('movie', {
      ...byScore,
      'vote_count.gte': '1000',
      ...film,
      page: '1',
    });
    expect(discover).toHaveBeenCalledWith('movie', {
      ...byScore,
      'vote_count.gte': '1000',
      ...film,
      page: '13',
    });
    expect(discover).toHaveBeenCalledWith('movie', {
      ...byVotes,
      ...film,
      page: '7',
    });
    discover.mockClear();
    await services.queryClient.fetchQuery(topOptions(tmdb, 'cartoon'));
    expect(discover).toHaveBeenCalledWith('movie', {
      ...byScore,
      'vote_count.gte': '1000',
      with_genres: '16',
      without_genres: '99',
      page: '1',
    });
    discover.mockClear();
    await services.queryClient.fetchQuery(topOptions(tmdb, 'series'));
    expect(discover).toHaveBeenCalledWith('tv', {
      ...byScore,
      'vote_count.gte': '1000',
      without_genres: '16|10763|10764|10767',
      page: '1',
    });
    discover.mockClear();
    await services.queryClient.fetchQuery(topOptions(tmdb, 'animseries'));
    expect(discover).toHaveBeenCalledWith('tv', {
      ...byVotes,
      with_genres: '16',
      without_genres: '10763|10764|10767',
      page: '1',
    });
    expect(discover).toHaveBeenCalledWith('tv', {
      ...byScore,
      'vote_count.gte': '500',
      with_genres: '16',
      without_genres: '10763|10764|10767',
      page: '1',
    });
  });

  it('useTopItems: the titles of a top once they come; nothing to wait for without a key', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTopItems('animseries'), {
      wrapper,
    });
    expect(result.current).toMatchObject({ items: [], pending: true });
    await waitFor(() => expect(result.current.items).toHaveLength(250));
    expect(result.current).toMatchObject({ pending: false, error: null });
    expect(result.current.items[2]!.title).toBe('Аркейн');

    const none = renderHook(() => useTopItems('series'), {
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
