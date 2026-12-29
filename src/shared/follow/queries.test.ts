import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { GithubClient } from '../github/client';
import { inMemoryDisk, type SavedText } from '../memory/store';
import type { FollowFile } from './job';
import { followOptions } from './queries';

const HOUR = 60 * 60 * 1000;

const OLD: FollowFile = {
  v: 1,
  titles: { 'movie:603': { later: { kind: 'film' } } },
};
const NEW: FollowFile = { v: 1, titles: {} };

const githubWith = (follow: GithubClient['follow']): GithubClient => ({
  pull: vi.fn(),
  push: vi.fn(),
  imdb: vi.fn(),
  follow: vi.fn(follow),
});

const fetchFollow = (
  github: GithubClient | null,
  disk = inMemoryDisk<SavedText>(),
) => new QueryClient().fetchQuery(followOptions(github, disk, 'x/y'));

const diskWith = async (ago: number, text = JSON.stringify(OLD)) => {
  const disk = inMemoryDisk<SavedText>();
  await disk.write({ sha: 's1', checked: Date.now() - ago, text });
  return disk;
};

describe('followOptions', () => {
  it('no network: the copy on the disk; nothing saved: an error, to ask again', async () => {
    const offline = githubWith(async () => {
      throw new Error('Нет связи с GitHub');
    });
    await expect(
      fetchFollow(offline, await diskWith(7 * HOUR)),
    ).resolves.toMatchObject({ value: OLD });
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
      await expect(fetch()).resolves.toMatchObject({ value: OLD });
      online = true;
      vi.advanceTimersByTime(10 * 60 * 1000);
      await expect(fetch()).resolves.toMatchObject({ value: NEW });
      expect(github.follow).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(10 * 60 * 1000);
      await fetch();
      expect(github.follow).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('without a GitHub token there is nothing to ask', async () => {
    await expect(fetchFollow(null)).resolves.toMatchObject({ value: null });
  });
});
