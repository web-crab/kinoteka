import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tmdbOf } from '../shared/sources';
import { titleOptions } from '../shared/tmdb/windowQueries';
import { createTestServices, renderAppWith, TEST_CFG } from '../test/renderApp';
import { forDisk, VERSION } from './queryCache';

// IndexedDB as idb-keyval sees it: the copy of the query cache answers when the test says.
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

/** The window's cast: only TMDB's answer has it, the catalog's record does not. */
const cast = (timeout?: number) =>
  screen.findByRole('region', { name: 'В ролях' }, { timeout });

/** The disk's copy of the cache with «Матрица» opened in it. */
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

it('the app renders before the disk answers; a window kept there opens from it, TMDB not asked', async () => {
  idb.data.set('kt-dev.cache', await copyWithMatrix());
  const { services, backend } = createTestServices({ persist: true });
  const details = vi.spyOn(backend.tmdb(TEST_CFG)!, 'details');
  // Over a list: the home page's shelves wait for the memory, a list's cards for nothing.
  await renderAppWith(services, { path: '/movie/603?st=liked' });
  expect(
    within(screen.getByRole('main')).getAllByRole('link').length,
  ).toBeGreaterThan(0);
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
