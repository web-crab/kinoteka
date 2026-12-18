import { type Query, timeoutManager } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import { MemoryStorage } from '../shared/storage/memory';
import { omdbOptions } from '../shared/omdb/queries';
import type { OmdbClient } from '../shared/omdb/client';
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

it('an IMDb score stays in the cache after its window closes', async () => {
  const { queryClient } = services();
  const omdb = {
    title: async () => ({ Response: 'True', imdbRating: '8.7' }),
  } as unknown as OmdbClient;
  const options = omdbOptions(omdb, 'tt0133093');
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
