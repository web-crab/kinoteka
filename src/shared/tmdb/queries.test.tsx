import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { QueryProvider } from '../../app/QueryProvider';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import type { Cfg } from '../domain/types';
import { MemoryStorage } from '../storage/memory';
import {
  topOptions,
  useCollection,
  usePersonPage,
  usePrefetchTitle,
  useSearchItems,
  useTitleDetails,
  useTitleWindow,
} from './queries';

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
      <QueryProvider>{children}</QueryProvider>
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

  it('a collection is asked only with an id', async () => {
    const { services, wrapper } = setup();
    const none = renderHook(() => useCollection(null), { wrapper });
    expect(none.result.current.fetchStatus).toBe('idle');
    const { result } = renderHook(() => useCollection(2344), { wrapper });
    await waitFor(() =>
      expect(result.current.data?.map((i) => i.tmdb)).toEqual([
        603, 604, 605, 624860,
      ]),
    );
    expect(
      services.queryClient
        .getQueryCache()
        .find({ queryKey: ['tmdb', 'collection', 2344] }),
    ).toBeTruthy();
  });

  it('the top: the ids of the 250 best, in order, from 13 pages', async () => {
    const { services } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const ids = await services.queryClient.fetchQuery(
      topOptions(tmdb, 'movie'),
    );
    expect(ids).toHaveLength(250);
    expect(ids.indexOf(129) + 1).toBe(11);
    expect(ids.indexOf(603) + 1).toBe(118);
    const tv = await services.queryClient.fetchQuery(topOptions(tmdb, 'tv'));
    expect(tv.indexOf(1399) + 1).toBe(29);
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

  it('usePrefetchTitle fills the details cache', async () => {
    const { services, wrapper } = setup();
    const { result } = renderHook(() => usePrefetchTitle(), { wrapper });
    act(() => result.current({ media: 'movie', tmdb: 603 }));
    await waitFor(() =>
      expect(
        services.queryClient.getQueryData(['tmdb', 'title', 'movie', 603]),
      ).toBeDefined(),
    );
  });

  it('useTitleDetails and usePersonPage map the answers', async () => {
    const { wrapper } = setup();
    const details = renderHook(() => useTitleDetails('movie', 603), {
      wrapper,
    });
    const person = renderHook(() => usePersonPage(6384), { wrapper });
    await waitFor(() =>
      expect(details.result.current.data?.extra).toBe(
        'фантастика, боевик · 2 ч 16 мин',
      ),
    );
    await waitFor(() =>
      expect(person.result.current.data?.born).toBe('1964 г. р.'),
    );
  });

  it('an unknown title ends in an error with the TMDB text', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTitleDetails('tv', 5), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('TMDB: ошибка 404');
  });
});
