import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { GithubClient } from '../github/client';
import { inMemoryDisk } from '../memory/store';
import type { FollowFile } from './job';
import { followOptions } from './queries';

const HOUR = 60 * 60 * 1000;

const file = (date: string): FollowFile => ({
  v: 1,
  date,
  titles: { 'movie:603': { later: { kind: 'film' } } },
});
const OLD = file('2026-12-24');
const NEW = file('2026-12-25');

const githubWith = (follow: GithubClient['follow']): GithubClient => ({
  pull: vi.fn(),
  push: vi.fn(),
  imdb: vi.fn(),
  follow: vi.fn(follow),
});

const fetchFollow = (github: GithubClient | null, disk = inMemoryDisk()) =>
  new QueryClient().fetchQuery(followOptions(github, disk, 'x/y'));

const diskWith = async (ago: number, text = JSON.stringify(OLD)) => {
  const disk = inMemoryDisk();
  await disk.write({ sha: 's1', checked: Date.now() - ago, text });
  return disk;
};

describe('followOptions', () => {
  it('a copy younger than six hours: GitHub is not asked', async () => {
    const github = githubWith(async () => ({ sha: 's2', text: '{}' }));
    await expect(
      fetchFollow(github, await diskWith(5 * HOUR)),
    ).resolves.toEqual(OLD);
    expect(github.follow).not.toHaveBeenCalled();
  });

  it('after six hours the same sha keeps the copy and marks it checked', async () => {
    const disk = await diskWith(7 * HOUR);
    const github = githubWith(async (known) => ({ sha: known!, text: null }));
    await expect(fetchFollow(github, disk)).resolves.toEqual(OLD);
    expect(github.follow).toHaveBeenCalledWith('s1');
    expect((await disk.read())?.checked).toBeGreaterThan(Date.now() - 1000);
  });

  it('a new sha puts the new text on the disk', async () => {
    const disk = await diskWith(7 * HOUR);
    const text = JSON.stringify(NEW);
    const github = githubWith(async () => ({ sha: 's2', text }));
    await expect(fetchFollow(github, disk)).resolves.toEqual(NEW);
    expect(await disk.read()).toMatchObject({ sha: 's2', text });
  });

  it('no file in the data repo: nothing, and the copy is dropped', async () => {
    const disk = await diskWith(7 * HOUR);
    await expect(
      fetchFollow(
        githubWith(async () => null),
        disk,
      ),
    ).resolves.toBeNull();
    expect(await disk.read()).toBeUndefined();
  });

  it('no network: the copy on the disk; nothing saved: an error, to ask again', async () => {
    const offline = githubWith(async () => {
      throw new Error('Нет связи с GitHub');
    });
    await expect(
      fetchFollow(offline, await diskWith(7 * HOUR)),
    ).resolves.toEqual(OLD);
    await expect(fetchFollow(offline)).rejects.toThrow('Нет связи с GitHub');
  });

  it('a copy GitHub could not confirm is asked about again in minutes, a confirmed one is not', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const client = new QueryClient();
      const disk = await diskWith(7 * HOUR);
      let online = false;
      const github = githubWith(async () => {
        if (!online) throw new Error('Нет связи с GitHub');
        return { sha: 's2', text: JSON.stringify(NEW) };
      });
      const fetch = () => client.fetchQuery(followOptions(github, disk, 'x/y'));
      await expect(fetch()).resolves.toEqual(OLD);
      online = true;
      vi.advanceTimersByTime(10 * 60 * 1000);
      await expect(fetch()).resolves.toEqual(NEW);
      expect(github.follow).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(10 * 60 * 1000);
      await fetch();
      expect(github.follow).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a file of another version, or a broken one: nothing', async () => {
    for (const text of ['{"v":2,"titles":{}}', 'not json']) {
      const github = githubWith(async () => ({ sha: 's', text }));
      await expect(fetchFollow(github)).resolves.toBeNull();
    }
  });

  it('without a GitHub token there is nothing to ask', async () => {
    await expect(fetchFollow(null)).resolves.toBeNull();
  });
});
