import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tmdbOf } from '../shared/sources';
import { titleOptions } from '../shared/tmdb/windowQueries';
import { createTestServices, renderAppWith, TEST_CFG } from '../test/renderApp';
import { forDisk, VERSION } from './queryCache';

// IndexedDB, какой её видит idb-keyval: копия кэша отвечает, когда скажет тест.
const idb = vi.hoisted(() => ({
  data: new Map<string, unknown>(),
  answer: (): void => {},
}));
vi.mock('idb-keyval', () => ({
  get: vi.fn((key: string) => {
    const value = () => structuredClone(idb.data.get(key));
    if (!key.endsWith('cache')) return Promise.resolve(value());
    return new Promise((done) => {
      idb.answer = () => done(value());
    });
  }),
  set: vi.fn(async (key: string, value: unknown) => {
    idb.data.set(key, structuredClone(value));
  }),
  del: vi.fn(async (key: string) => {
    idb.data.delete(key);
  }),
}));

beforeEach(() => idb.data.clear());
afterEach(() => vi.restoreAllMocks());

/** Актёры страницы: они есть только в ответе TMDB, у записи каталога их нет. */
const cast = (timeout?: number) =>
  screen.findByRole('region', { name: 'В ролях' }, { timeout });

/** Копия кэша на диске, где открывали «Матрицу». */
async function copyWithMatrix() {
  const { services } = createTestServices();
  const options = titleOptions(tmdbOf(services)!, 'movie', 603);
  await services.queryClient.fetchQuery(options);
  const hash = services.queryClient
    .getQueryCache()
    .find({ queryKey: options.queryKey })!.queryHash;
  return {
    version: VERSION,
    state: forDisk(services.queryClient, [hash]),
    opened: [hash],
  };
}

it('the app renders before the disk answers; a page kept there opens from it, TMDB not asked', async () => {
  idb.data.set('kt-dev.cache', await copyWithMatrix());
  // Секунду, дольше которой диск не ждут, отсчитывает тест: прошло 999 мс, и часы встали.
  // Настоящая на занятом компьютере истекала раньше проверок, и страница шла в TMDB.
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  const { services, backend } = createTestServices({ persist: true });
  vi.advanceTimersByTime(999);
  vi.useRealTimers();
  const details = vi.spyOn(backend.tmdb(TEST_CFG)!, 'details');
  await renderAppWith(services, { path: '/movie/603' });
  expect(screen.getByRole('heading', { name: 'Матрица' })).toBeVisible();
  await new Promise((done) => setTimeout(done, 50));
  expect(screen.queryByRole('region', { name: 'В ролях' })).toBeNull();
  expect(details).not.toHaveBeenCalled();
  idb.answer();
  expect(await cast()).toBeVisible();
  expect(details).not.toHaveBeenCalled();
});

it('a disk that never answers holds the queries a second, no longer', async () => {
  const { services, backend } = createTestServices({ persist: true });
  const details = vi.spyOn(backend.tmdb(TEST_CFG)!, 'details');
  await renderAppWith(services, { path: '/movie/603' });
  expect(await cast(3000)).toBeVisible();
  expect(details).toHaveBeenCalled();
});
