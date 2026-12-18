import { QueryClient, QueryObserver, type Query } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { diskCache, forDisk, keepOnDisk, type DiskStore } from './queryCache';

const DAY = 24 * 60 * 60 * 1000;
const card = { brief: { rating: 8.2, country: 'US' }, omdb: null };

function memoryStore() {
  const data = new Map<string, unknown>();
  const store = {
    data,
    get: vi.fn(async (key: string) => structuredClone(data.get(key))),
    set: vi.fn(async (key: string, value: unknown) => {
      data.set(key, structuredClone(value));
    }),
    del: vi.fn(async (key: string) => {
      data.delete(key);
    }),
  } satisfies DiskStore & { data: Map<string, unknown> };
  return store;
}

/** The page goes to the background: another tab, the phone locked. */
function hidePage() {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'hidden',
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, 'visibilityState');
});

it('a change is saved a second later, out of the event that made it, and read back before anything renders', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  client.setQueryData(['card', 'movie', 603], card);
  client.setQueryData(['card', 'movie', 604], card);
  expect(store.set).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(1);
  const next = new QueryClient();
  await diskCache(next, 'kt-dev.', store).restore();
  expect(next.getQueryData(['card', 'movie', 603])).toEqual(card);
});

it('changes one after another are saved a second after the first, not after the last', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  client.setQueryData(['card', 'movie', 1], card);
  await vi.advanceTimersByTimeAsync(600);
  client.setQueryData(['card', 'movie', 2], card);
  await vi.advanceTimersByTimeAsync(600);
  expect(store.set).toHaveBeenCalledTimes(1);
  client.setQueryData(['card', 'movie', 3], card);
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(2);
});

it('what waits is written at once when the page goes to the background', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  client.setQueryData(['card', 'movie', 1], card);
  hidePage();
  expect(store.set).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(1);
});

it('a window fetched on a hover goes to the disk once it is opened', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  const key = ['tmdb', 'title', 'movie', 603];
  const queryFn = async () => ({ title: 'Матрица' });
  await client.prefetchQuery({
    queryKey: key,
    queryFn,
    meta: { prefetched: true },
  });
  await vi.advanceTimersByTimeAsync(1100);
  const saved = () =>
    (
      store.data.get('kt-dev.cache') as
        { state: { queries: { queryKey: unknown[] }[] } } | undefined
    )?.state.queries.map((q) => q.queryKey.join(':')) ?? [];
  expect(saved()).not.toContain('tmdb:title:movie:603');
  // The window opens: the data is there and fresh, nothing is asked again.
  const opened = new QueryObserver(client, {
    queryKey: key,
    queryFn,
    staleTime: Infinity,
  });
  const stop = opened.subscribe(() => {});
  await vi.advanceTimersByTimeAsync(1100);
  expect(saved()).toContain('tmdb:title:movie:603');
  stop();
});

it('the disk keeps cards, top lists, awards and windows; not searches, errors or answers older than a month', () => {
  const q = (key: unknown[], status = 'success', age = DAY) =>
    ({
      queryKey: key,
      state: { status, dataUpdatedAt: Date.now() - age },
    }) as unknown as Query;
  expect(keepOnDisk(q(['card', 'movie', 1]))).toBe(true);
  expect(keepOnDisk(q(['tmdb', 'top', 'movie']))).toBe(true);
  expect(keepOnDisk(q(['wikidata', 'awards', 'tt1']))).toBe(true);
  expect(keepOnDisk(q(['tmdb', 'title', 'movie', 1]))).toBe(true);
  expect(keepOnDisk(q(['tmdb', 'person', 1]))).toBe(true);
  // A window only fetched ahead, on a hover, stays in memory.
  const hovered = {
    ...q(['tmdb', 'title', 'movie', 2]),
    meta: { prefetched: true },
  };
  expect(keepOnDisk(hovered as unknown as Query)).toBe(false);
  expect(keepOnDisk(q(['tmdb', 'search', 'матрица']))).toBe(false);
  expect(keepOnDisk(q(['card', 'movie', 1], 'error'))).toBe(false);
  expect(keepOnDisk(q(['card', 'movie', 1], 'success', 29 * DAY))).toBe(true);
  expect(keepOnDisk(q(['card', 'movie', 1], 'success', 31 * DAY))).toBe(false);
});

it('of the windows, the disk keeps the twenty newest', () => {
  const client = new QueryClient();
  for (let i = 0; i < 25; i++) {
    client.setQueryData(
      ['tmdb', 'title', 'movie', i],
      { i },
      { updatedAt: Date.now() - (25 - i) * 1000 },
    );
  }
  client.setQueryData(['card', 'movie', 1], card);
  const keys = forDisk(client).queries.map((q) => q.queryKey);
  expect(keys.filter((k) => k[1] === 'title')).toHaveLength(20);
  expect(keys).toContainEqual(['tmdb', 'title', 'movie', 24]);
  expect(keys).not.toContainEqual(['tmdb', 'title', 'movie', 4]);
  expect(keys).toContainEqual(['card', 'movie', 1]);
});

it('an answer older than a month is not read back; the old copy of the whole cache is dropped', async () => {
  const store = memoryStore();
  const old = new QueryClient();
  old.setQueryData(['card', 'movie', 1], card, {
    updatedAt: Date.now() - 31 * DAY,
  });
  old.setQueryData(['card', 'movie', 2], card);
  store.data.set('kt-dev.cache', {
    version: 2,
    state: {
      queries: [
        ...forDisk(old).queries,
        {
          queryKey: ['card', 'movie', 1],
          queryHash: '["card","movie",1]',
          state: { ...old.getQueryState(['card', 'movie', 1]) },
        },
      ],
      mutations: [],
    },
  });
  store.data.set('kt-dev.tmdb', '{"a huge":"string"}');
  const client = new QueryClient();
  await diskCache(client, 'kt-dev.', store).restore();
  expect(client.getQueryData(['card', 'movie', 2])).toEqual(card);
  expect(client.getQueryData(['card', 'movie', 1])).toBeUndefined();
  expect(store.data.has('kt-dev.tmdb')).toBe(false);
});

it('without IndexedDB (a private window) the app starts with an empty cache', async () => {
  const store = memoryStore();
  store.get.mockRejectedValue(new Error('no IndexedDB'));
  const client = new QueryClient();
  await expect(
    diskCache(client, 'kt-dev.', store).restore(),
  ).resolves.toBeUndefined();
  expect(client.getQueryCache().getAll()).toEqual([]);
});

it('clearing empties the cache and its copy on the disk', async () => {
  const store = memoryStore();
  const client = new QueryClient();
  const disk = diskCache(client, 'kt-dev.', store);
  await disk.restore();
  client.setQueryData(['card', 'movie', 1], card);
  store.data.set('kt-dev.cache', { version: 2, state: forDisk(client) });
  await disk.clear();
  expect(client.getQueryData(['card', 'movie', 1])).toBeUndefined();
  expect(store.data.has('kt-dev.cache')).toBe(false);
});
