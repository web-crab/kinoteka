import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import type { Cfg } from '../domain/types';
import type { GithubClient } from '../github/client';
import { MemoryStorage } from '../storage/memory';
import { memoryOptions, useMemory } from './queries';
import { inMemoryDisk } from './store';

function setup(cfg: Partial<Cfg> = {}) {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({ tmdb: 'k', gh: 'fake-gh-token', repo: 'x/y', ...cfg }),
  );
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
}

it('the memory of the data repo', async () => {
  const { result } = renderHook(() => useMemory(), { wrapper: setup() });
  await waitFor(() => expect(result.current.settled).toBe(true));
  expect(
    result.current.memory?.title({ media: 'movie', tmdb: 603 })?.score10,
  ).toBe(87);
});

it('without a GitHub token there is no memory, and nothing to wait for', async () => {
  const { result } = renderHook(() => useMemory(), {
    wrapper: setup({ gh: '' }),
  });
  await waitFor(() => expect(result.current.settled).toBe(true));
  expect(result.current.memory).toBeNull();
});

const TEXT = JSON.stringify(fakeMemoryFile());
const DAY = 24 * 60 * 60 * 1000;

const githubWith = (imdb: GithubClient['imdb']): GithubClient => ({
  pull: vi.fn(),
  push: vi.fn(),
  imdb: vi.fn(imdb),
  follow: vi.fn(),
});

const fetchMemory = (github: GithubClient | null, disk = inMemoryDisk()) =>
  new QueryClient().fetchQuery(memoryOptions(github, disk, 'x/y'));

afterEach(() => {
  vi.useRealTimers();
});

it('asks GitHub once a day: a fresh copy on the disk is enough', async () => {
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: Date.now(), text: TEXT });
  const github = githubWith(async () => ({ sha: 's2', text: '{}' }));
  const memory = await fetchMemory(github, disk);
  expect(memory?.title({ media: 'movie', tmdb: 603 })?.score10).toBe(87);
  expect(github.imdb).not.toHaveBeenCalled();
});

it('after a day only the sha is asked; the same sha keeps the copy', async () => {
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: Date.now() - DAY - 1, text: TEXT });
  const github = githubWith(async (known) => ({ sha: known!, text: null }));
  const memory = await fetchMemory(github, disk);
  expect(github.imdb).toHaveBeenCalledWith('s1');
  expect(memory?.title({ media: 'movie', tmdb: 603 })?.score10).toBe(87);
  expect((await disk.read())?.checked).toBeGreaterThan(Date.now() - 1000);
});

it('a new month: the new file replaces the copy', async () => {
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: 0, text: '{"v":1}' });
  const github = githubWith(async () => ({ sha: 's2', text: TEXT }));
  const memory = await fetchMemory(github, disk);
  expect(memory?.title({ media: 'movie', tmdb: 603 })?.score10).toBe(87);
  expect((await disk.read())?.sha).toBe('s2');
});

it('no network: the copy on the disk; nothing at all: no memory', async () => {
  const offline = githubWith(async () => {
    throw new Error('Нет связи с GitHub');
  });
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: 0, text: TEXT });
  expect(
    (await fetchMemory(offline, disk))?.title({ media: 'movie', tmdb: 603 })
      ?.score10,
  ).toBe(87);
  expect(await fetchMemory(offline)).toBeNull();
});

it('no file in the data repo, or a broken one: no memory', async () => {
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: 0, text: TEXT });
  expect(
    await fetchMemory(
      githubWith(async () => null),
      disk,
    ),
  ).toBeNull();
  expect(await disk.read()).toBeUndefined();
  const broken = githubWith(async () => ({ sha: 's', text: 'not json' }));
  expect(await fetchMemory(broken)).toBeNull();
});
