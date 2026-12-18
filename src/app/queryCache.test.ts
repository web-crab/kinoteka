import { type Query, timeoutManager } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import { MemoryStorage } from '../shared/storage/memory';
import { cardOptions } from '../features/catalog/useCardInfo';
import type { OmdbClient } from '../shared/omdb/client';
import type { TmdbClient } from '../shared/tmdb/client';
import { keepOnDisk, MONTH, persistOptions } from './queryCache';
import { createServices } from './services';

const DAY = 24 * 60 * 60 * 1000;
const services = () =>
  createServices(createFakeBackend(), {
    storage: new MemoryStorage(),
    persist: false,
  });
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

it('a timer longer than the browser allows waits instead of firing at once', async () => {
  services();
  const run = vi.fn();
  const id = timeoutManager.setTimeout(run, MONTH);
  await tick();
  expect(run).not.toHaveBeenCalled();
  timeoutManager.clearTimeout(id);
});

it("a card's IMDb score stays in the cache after its window closes", async () => {
  const { queryClient } = services();
  const tmdb = {
    brief: async () => ({ id: 603, imdb_id: 'tt0133093' }),
  } as unknown as TmdbClient;
  const omdb = {
    title: async () => ({ Response: 'True', imdbRating: '8.7' }),
  } as unknown as OmdbClient;
  const options = cardOptions(tmdb, omdb, 'movie', 603);
  await queryClient.fetchQuery(options);
  await tick();
  expect(queryClient.getQueryData(options.queryKey)).toBeDefined();
});

it('the disk keeps the cache a month since the last visit', () => {
  expect(persistOptions.maxAge).toBe(MONTH);
});

const query = (status: string, age: number) =>
  ({ state: { status, dataUpdatedAt: Date.now() - age } }) as unknown as Query;

it('an answer older than a month is not written to the disk again', () => {
  expect(keepOnDisk(query('success', 29 * DAY))).toBe(true);
  expect(keepOnDisk(query('success', 31 * DAY))).toBe(false);
  expect(keepOnDisk(query('error', DAY))).toBe(false);
});
