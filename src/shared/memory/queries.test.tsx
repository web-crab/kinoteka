import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import type { Cfg } from '../domain/types';
import type { GithubClient } from '../github/client';
import { MemoryStorage } from '../storage/memory';
import { packMemory, type Memory } from './memory';
import { memoryOptions, useMemory } from './queries';
import { inMemoryDisk, type SavedMemory } from './store';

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
const MEMORY = packMemory(fakeMemoryFile())!;
const DAY = 24 * 60 * 60 * 1000;

const githubWith = (imdb: GithubClient['imdb']): GithubClient => ({
  pull: vi.fn(),
  push: vi.fn(),
  imdb: vi.fn(imdb),
  follow: vi.fn(),
});

const fetchMemory = (
  github: GithubClient | null,
  disk = inMemoryDisk<SavedMemory>(),
) => new QueryClient().fetchQuery(memoryOptions(github, disk, 'x/y'));
const matrixIn = (memory: Memory | null | undefined) =>
  memory?.title({ media: 'movie', tmdb: 603 })?.score10;

it('asks GitHub once a day: a fresh copy on the disk is enough', async () => {
  const disk = inMemoryDisk<SavedMemory>();
  await disk.write({ sha: 's1', checked: Date.now(), memory: MEMORY });
  const github = githubWith(async () => ({ sha: 's2', text: '{}' }));
  expect(matrixIn(await fetchMemory(github, disk))).toBe(87);
  await new Promise((done) => setTimeout(done, 20));
  expect(github.imdb).not.toHaveBeenCalled();
});

it('after a day the copy comes at once, and only the sha is asked behind it', async () => {
  const disk = inMemoryDisk<SavedMemory>();
  await disk.write({
    sha: 's1',
    checked: Date.now() - DAY - 1,
    memory: MEMORY,
  });
  let answer!: () => void;
  const github = githubWith(
    (known) =>
      new Promise((done) => {
        answer = () => done({ sha: known!, text: null });
      }),
  );
  expect(matrixIn(await fetchMemory(github, disk))).toBe(87);
  await waitFor(() => expect(github.imdb).toHaveBeenCalledWith('s1'));
  answer();
  await waitFor(async () =>
    expect((await disk.read())?.checked).toBeGreaterThan(Date.now() - 1000),
  );
});

it('a new month: the new file replaces the copy for the next read', async () => {
  const disk = inMemoryDisk<SavedMemory>();
  const old = packMemory({ ...fakeMemoryFile(), oscars: {} })!;
  await disk.write({ sha: 's1', checked: 0, memory: old });
  const github = githubWith(async () => ({ sha: 's2', text: TEXT }));
  await fetchMemory(github, disk);
  await waitFor(async () => expect((await disk.read())?.sha).toBe('s2'));
  expect((await disk.read())?.memory).toEqual(MEMORY);
});

it('no copy yet: the file is waited for and kept, already read', async () => {
  const disk = inMemoryDisk<SavedMemory>();
  const github = githubWith(async () => ({ sha: 's1', text: TEXT }));
  expect(matrixIn(await fetchMemory(github, disk))).toBe(87);
  await waitFor(async () =>
    expect((await disk.read())?.memory).toEqual(MEMORY),
  );
});

it('no network: the copy on the disk; nothing at all: no memory', async () => {
  const offline = githubWith(async () => {
    throw new Error('Нет связи с GitHub');
  });
  const disk = inMemoryDisk<SavedMemory>();
  await disk.write({ sha: 's1', checked: 0, memory: MEMORY });
  expect(matrixIn(await fetchMemory(offline, disk))).toBe(87);
  expect(await fetchMemory(offline)).toBeNull();
});

it('no file in the data repo, or a broken one: no memory, and the copy goes', async () => {
  const none = githubWith(async () => null);
  expect(await fetchMemory(none)).toBeNull();
  const broken = githubWith(async () => ({ sha: 's', text: 'not json' }));
  expect(await fetchMemory(broken)).toBeNull();
  const disk = inMemoryDisk<SavedMemory>();
  await disk.write({ sha: 's1', checked: 0, memory: MEMORY });
  await fetchMemory(none, disk);
  await waitFor(async () => expect(await disk.read()).toBeUndefined());
});
