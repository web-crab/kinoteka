// @vitest-environment jsdom
import { QueryClient, QueryObserver, type Query } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import collection2344 from '../backend/fixtures/tmdb/collection-2344.json';
import movie603 from '../backend/fixtures/tmdb/movie-603.json';
import person2975 from '../backend/fixtures/tmdb/person-2975.json';
import tv1399 from '../backend/fixtures/tmdb/tv-1399.json';
import season1399 from '../backend/fixtures/tmdb/tv-1399-season-8.json';
import { mapPersonWindow } from '../shared/tmdb/person';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbPerson,
} from '../shared/tmdb/types';
import { mapCollection, mapTitleWindow } from '../shared/tmdb/window';
import {
  diskCache,
  forDisk,
  keepOnDisk,
  VERSION,
  type DiskStore,
} from './queryCache';

const DAY = 24 * 60 * 60 * 1000;
/** Ключ окна фильма. */
const film = (id: number) => ['tmdb', 'title', 'movie', id];
const hash = (id: number) => JSON.stringify(film(id));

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

type Store = ReturnType<typeof memoryStore>;

interface Copy {
  state: { queries: { queryKey: unknown[]; state: { data: unknown } }[] };
}

const copyOf = (store: Store) =>
  store.data.get('kt-dev.cache') as Copy | undefined;

/** Ключи на диске, в виде 'tmdb:title:movie:603'. */
const saved = (store: Store) =>
  copyOf(store)?.state.queries.map((q) => q.queryKey.join(':')) ?? [];

const savedData = (store: Store, key: string) =>
  copyOf(store)?.state.queries.find((q) => q.queryKey.join(':') === key)?.state
    .data;

/** Страница уходит в фон: другая вкладка, телефон заблокирован. */
function hidePage() {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'hidden',
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Окно открылось и закрылось: у его запроса на миг есть наблюдатель. */
async function openWindow(client: QueryClient, id: number) {
  const stop = new QueryObserver(client, {
    queryKey: film(id),
    queryFn: async () => ({ id }),
    staleTime: Infinity,
  }).subscribe(() => {});
  await vi.advanceTimersByTimeAsync(10);
  stop();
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
  await openWindow(client, 603);
  await openWindow(client, 604);
  expect(store.set).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(1);
  const next = new QueryClient();
  await diskCache(next, 'kt-dev.', store).restore();
  expect(next.getQueryData(film(603))).toEqual({ id: 603 });
});

it('changes one after another are saved a second after the first, not after the last', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  await openWindow(client, 1);
  await vi.advanceTimersByTimeAsync(600);
  await openWindow(client, 2);
  await vi.advanceTimersByTimeAsync(600);
  expect(store.set).toHaveBeenCalledTimes(1);
  await openWindow(client, 3);
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(2);
});

it('what waits is written at once when the page goes to the background', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  await openWindow(client, 1);
  hidePage();
  expect(store.set).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(1);
});

it('a window only fetched ahead writes nothing; once opened it is on the disk, and stays there when fetched ahead again', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  const queryKey = ['tmdb', 'title', 'movie', 603];
  let answers = 0;
  const queryFn = async () => ({ title: 'Матрица', answer: ++answers });
  // Наведение или фокус: загрузчик роутера берёт окно заранее.
  await client.query({ queryKey, queryFn });
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).not.toHaveBeenCalled();
  // Окно открывается: данные есть и свежие, ничего не спрашивается снова.
  const stop = new QueryObserver(client, {
    queryKey,
    queryFn,
    staleTime: Infinity,
  }).subscribe(() => {});
  await vi.advanceTimersByTimeAsync(1100);
  expect(savedData(store, 'tmdb:title:movie:603')).toEqual({
    title: 'Матрица',
    answer: 1,
  });
  stop();
  // Через неделю на него снова фокус: окно загружается заново и остаётся.
  await client.query({ queryKey, queryFn, staleTime: 0 });
  await vi.advanceTimersByTimeAsync(1100);
  expect(savedData(store, 'tmdb:title:movie:603')).toEqual({
    title: 'Матрица',
    answer: 2,
  });
});

it('of the windows, the disk keeps the twenty opened last, a window opened again from memory too', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  for (let id = 0; id < 20; id++) await openWindow(client, id);
  // Открыто снова: данные свежие, ничего не загружается.
  await openWindow(client, 0);
  for (let id = 20; id < 25; id++) await openWindow(client, id);
  await vi.advanceTimersByTimeAsync(1100);
  const windows = saved(store).filter((k) => k.startsWith('tmdb:title'));
  expect(windows).toHaveLength(20);
  expect(windows).toContain('tmdb:title:movie:0');
  expect(windows).not.toContain('tmdb:title:movie:1');
  expect(windows).not.toContain('tmdb:title:movie:5');
  expect(windows).toContain('tmdb:title:movie:6');
});

it('a window opened again is on the disk already: «Назад» does not write them all anew', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  await openWindow(client, 1);
  await openWindow(client, 2);
  await vi.advanceTimersByTimeAsync(1100);
  await openWindow(client, 1);
  await vi.advanceTimersByTimeAsync(1100);
  expect(store.set).toHaveBeenCalledTimes(1);
});

it('the opened windows are remembered with the copy', async () => {
  vi.useFakeTimers();
  const store = memoryStore();
  const first = new QueryClient();
  await diskCache(first, 'kt-dev.', store).restore();
  for (let id = 0; id < 20; id++) await openWindow(first, id);
  await vi.advanceTimersByTimeAsync(1100);
  // Следующий запуск: ещё одно открытое окно вытесняет самое старое, а не другие.
  const next = new QueryClient();
  await diskCache(next, 'kt-dev.', store).restore();
  await openWindow(next, 20);
  await vi.advanceTimersByTimeAsync(1100);
  const windows = saved(store).filter((k) => k.startsWith('tmdb:title'));
  expect(windows).toHaveLength(20);
  expect(windows).not.toContain('tmdb:title:movie:0');
  expect(windows).toContain('tmdb:title:movie:1');
  expect(windows).toContain('tmdb:title:movie:20');
});

it('a refetch that failed keeps the last answer on the disk, to be asked again', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  const queryKey = film(1399);
  await openWindow(client, 1399);
  // Сети нет: ответ остаётся на экране, повторный запрос падает.
  await client
    .query({ queryKey, queryFn: () => Promise.reject(new Error('offline')) })
    .catch(() => {});
  expect(client.getQueryState(queryKey)?.status).toBe('error');
  await openWindow(client, 603);
  await vi.advanceTimersByTimeAsync(1100);
  const next = new QueryClient();
  await diskCache(next, 'kt-dev.', store).restore();
  expect(next.getQueryData(queryKey)).toEqual({ id: 1399 });
  expect(next.getQueryState(queryKey)).toMatchObject({
    status: 'success',
    error: null,
    fetchFailureReason: null,
    isInvalidated: true,
  });
});

it('what leaves the cache leaves the disk too', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const store = memoryStore();
  await diskCache(client, 'kt-dev.', store).restore();
  await openWindow(client, 1);
  await openWindow(client, 2);
  await vi.advanceTimersByTimeAsync(1100);
  client.removeQueries({ queryKey: film(1) });
  await vi.advanceTimersByTimeAsync(1100);
  expect(saved(store)).toEqual(['tmdb:title:movie:2']);
});

it('the disk keeps opened windows; not searches, the memory, windows only fetched ahead, or answers never come or older than a month', () => {
  const q = (key: unknown[], status = 'success', age = DAY, answered = true) =>
    ({
      queryKey: key,
      queryHash: JSON.stringify(key),
      state: {
        status,
        data: answered ? {} : undefined,
        dataUpdatedAt: Date.now() - age,
      },
    }) as unknown as Query;
  const opened = [
    JSON.stringify(['tmdb', 'title', 'movie', 1]),
    JSON.stringify(['tmdb', 'person', 1]),
  ];
  expect(keepOnDisk(q(['tmdb', 'top', 'movie']), opened)).toBe(false);
  expect(keepOnDisk(q(['memory', 'x/y']), opened)).toBe(false);
  expect(keepOnDisk(q(['tmdb', 'title', 'movie', 1]), opened)).toBe(true);
  expect(keepOnDisk(q(['tmdb', 'person', 1]), opened)).toBe(true);
  expect(keepOnDisk(q(['tmdb', 'title', 'movie', 2]), opened)).toBe(false);
  expect(keepOnDisk(q(['tmdb', 'search', 'матрица']), opened)).toBe(false);
  // Новый вид запроса остаётся в памяти, пока диску не велят его хранить.
  expect(keepOnDisk(q(['tmdb', 'season', 1399, 1]), opened)).toBe(false);
  expect(keepOnDisk(q(['tmdb', 'season-window', 1399, 1]), opened)).toBe(false);
  // Упавший повторный запрос держит свой ответ; у упавшего первого ответа нет.
  expect(keepOnDisk(q(film(1), 'error'), opened)).toBe(true);
  expect(keepOnDisk(q(film(1), 'error', DAY, false), opened)).toBe(false);
  expect(keepOnDisk(q(film(1), 'success', 29 * DAY), opened)).toBe(true);
  expect(keepOnDisk(q(film(1), 'success', 31 * DAY), opened)).toBe(false);
});

it('an answer older than a month is not read back', async () => {
  const store = memoryStore();
  const old = new QueryClient();
  old.setQueryData(
    film(1),
    { id: 1 },
    {
      updatedAt: Date.now() - 31 * DAY,
    },
  );
  old.setQueryData(film(2), { id: 2 });
  store.data.set('kt-dev.cache', {
    version: VERSION,
    opened: [hash(2)],
    state: {
      queries: [
        ...forDisk(old, [hash(2)]).queries,
        {
          queryKey: film(1),
          queryHash: '["answer","movie",1]',
          state: { ...old.getQueryState(film(1)) },
        },
      ],
      mutations: [],
    },
  });
  const client = new QueryClient();
  await diskCache(client, 'kt-dev.', store).restore();
  expect(client.getQueryData(film(2))).toEqual({ id: 2 });
  expect(client.getQueryData(film(1))).toBeUndefined();
});

/** Короткий отпечаток текста (FNV-1a). */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  return (h >>> 0).toString(16);
}

it('what a device keeps for a month is what VERSION says it is', () => {
  const movie = movie603 as TmdbDetails;
  const series = tv1399 as TmdbDetails;
  const kept = [
    mapTitleWindow(movie, 'movie'),
    mapTitleWindow(series, 'tv', season1399),
    mapCollection(collection2344 as TmdbCollection),
    mapPersonWindow(person2975 as TmdbPerson),
  ];
  // Поменяли, что возвращает маппер, поля или значения? Поднимите VERSION в queryCache.ts,
  // чтобы копию прежнего кода не читали, и впишите под ним новый отпечаток.
  const FINGERPRINTS: Record<number, string> = {
    5: 'f28cc395',
    6: 'aa83cc1a',
    7: '97d1c2e7',
    8: '46ebcde2',
    9: 'b1435d9e',
    10: 'a84f1d63',
    11: '84c8b7c4',
    12: 'ebb6a9d1',
    13: '79177a79',
    19: 'f697bc61',
    20: '8284d716',
    21: '4acd5366',
    22: '194e6567',
    23: 'e8cd7d3a',
    24: '22eb9b28',
    25: 'cccff1ca',
    26: '1ec06e94',
    27: '3c7f0a58',
    28: '34f4dd10',
    29: 'e4aef705',
    30: 'f6a7fd13',
    31: '6372a185',
  };
  expect(fingerprint(JSON.stringify(kept))).toBe(FINGERPRINTS[VERSION]);
});

it('a copy of an older shape is not read', async () => {
  const store = memoryStore();
  const old = new QueryClient();
  old.setQueryData(film(1), { id: 1 });
  store.data.set('kt-dev.cache', {
    version: VERSION - 1,
    opened: [hash(1)],
    state: forDisk(old, [hash(1)]),
  });
  const client = new QueryClient();
  await diskCache(client, 'kt-dev.', store).restore();
  expect(client.getQueryData(film(1))).toBeUndefined();
});

it('the old copy of the whole cache is dropped after the read: the first frame does not wait for it', async () => {
  const store = memoryStore();
  store.data.set('kt-dev.tmdb', '{"a huge":"string"}');
  await diskCache(new QueryClient(), 'kt-dev.', store).restore();
  expect(store.data.has('kt-dev.tmdb')).toBe(false);
  expect(store.get.mock.invocationCallOrder[0]).toBeLessThan(
    store.del.mock.invocationCallOrder[0]!,
  );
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
  client.setQueryData(film(1), { id: 1 });
  store.data.set('kt-dev.cache', {
    version: VERSION,
    opened: [hash(1)],
    state: forDisk(client, [hash(1)]),
  });
  await disk.clear();
  expect(client.getQueryData(film(1))).toBeUndefined();
  expect(store.data.has('kt-dev.cache')).toBe(false);
});
