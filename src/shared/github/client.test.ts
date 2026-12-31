import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '../domain/types';
import { encodeBase64Utf8 } from './base64';
import { createGithubClient, GithubError } from './client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

const remote = {
  items: [
    {
      id: 'movie:603',
      tmdb: 603,
      media: 'movie',
      kind: 'film',
      title: 'Матрица',
    },
  ],
  tags: ['пересмотреть'],
};

const contentsResponse = (sha: string) =>
  json({
    name: 'data.json',
    path: 'data.json',
    sha,
    size: 120,
    type: 'file',
    encoding: 'base64',
    content: encodeBase64Utf8(JSON.stringify(remote, null, 1) + '\n'),
  });

const setup = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const r of responses) fetch.mockResolvedValueOnce(r);
  const gh = createGithubClient({ token: 'tok', repo: 'me/data', fetch });
  return { fetch, gh };
};

const headersOf = (call: Parameters<typeof globalThis.fetch>) =>
  call[1]?.headers as Record<string, string>;

describe('pull', () => {
  it('sends the auth headers, checks the cached copy and decodes the content', async () => {
    const { fetch, gh } = setup(contentsResponse('s1'));
    const { catalog, sha } = (await gh.pull())!;
    expect(catalog.items[0]!.title).toBe('Матрица');
    expect(catalog.tags).toEqual(['пересмотреть']);
    expect(sha).toBe('s1');
    const call = fetch.mock.calls[0]!;
    // Адрес всегда один: метка времени в нём каждый раз была бы новой записью кэша.
    expect(String(call[0])).toBe(
      'https://api.github.com/repos/me/data/contents/data.json',
    );
    expect(call[1]?.cache).toBe('no-cache');
    expect(headersOf(call)).toEqual({
      Authorization: 'Bearer tok',
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    });
  });

  it('the sha already known: null, the content is not read', async () => {
    const { gh } = setup(
      json({ sha: 's1', encoding: 'base64', content: '~ not base64 ~' }),
    );
    await expect(gh.pull('s1')).resolves.toBeNull();
  });

  it('404 (no such repo, or it is closed to the key) is an error, not an empty catalog', async () => {
    const { gh } = setup(json({ message: 'Not Found' }, 404));
    await expect(gh.pull()).rejects.toMatchObject({ status: 404 });
  });

  it('rejects 401 with «GitHub не принял токен» and other errors with the status', async () => {
    const { gh } = setup(
      json({ message: 'Bad credentials' }, 401),
      json({ message: 'Server Error' }, 500),
    );
    const first = gh.pull();
    await expect(first).rejects.toBeInstanceOf(GithubError);
    await expect(first).rejects.toMatchObject({
      status: 401,
      message: 'GitHub не принял токен',
    });
    await expect(gh.pull()).rejects.toMatchObject({
      status: 500,
      message: 'GitHub: ошибка 500',
    });
  });

  it('reads raw content when the file is over 1 MB', async () => {
    const { fetch, gh } = setup(
      json({
        name: 'data.json',
        sha: 's2',
        size: 2_000_000,
        encoding: 'none',
        content: '',
      }),
      new Response(JSON.stringify(remote), { status: 200 }),
    );
    const { catalog, sha } = (await gh.pull())!;
    expect(catalog.items[0]!.title).toBe('Матрица');
    expect(sha).toBe('s2');
    expect(headersOf(fetch.mock.calls[1]!).Accept).toBe(
      'application/vnd.github.raw+json',
    );
  });
});

describe('push', () => {
  const small: Catalog = { items: [], tags: ['a'] };

  it('sends message, sha and base64 of JSON with a 1-space indent and a trailing newline', async () => {
    const { fetch, gh } = setup(json({ content: { sha: 's9' }, commit: {} }));
    await expect(gh.push(small, 's1', 'Топчик: Матрица')).resolves.toEqual({
      sha: 's9',
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe(
      'https://api.github.com/repos/me/data/contents/data.json',
    );
    expect(init?.method).toBe('PUT');
    expect(headersOf(fetch.mock.calls[0]!).Authorization).toBe('Bearer tok');
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual({
      message: 'Топчик: Матрица',
      sha: 's1',
      content: encodeBase64Utf8('{\n "items": [],\n "tags": [\n  "a"\n ]\n}\n'),
    });
  });

  it('omits sha when it is null', async () => {
    const { fetch, gh } = setup(json({ content: { sha: 's1' } }, 201));
    await gh.push(small, null, 'first');
    const body = JSON.parse(String(fetch.mock.calls[0]![1]?.body));
    expect(body).not.toHaveProperty('sha');
  });

  it('rejects a GithubError with the status', async () => {
    const { gh } = setup(json({ message: 'conflict' }, 409));
    await expect(gh.push(small, 'old', 'x')).rejects.toMatchObject({
      status: 409,
      message: 'GitHub: ошибка 409',
    });
  });
});

describe('network failure', () => {
  it('turns a failed fetch into «Нет связи с GitHub» with status 0', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const gh = createGithubClient({ token: 'tok', repo: 'me/data', fetch });
    await expect(gh.pull()).rejects.toMatchObject({
      status: 0,
      message: 'Нет связи с GitHub',
    });
    await expect(
      gh.push({ items: [], tags: [] }, null, 'x'),
    ).rejects.toMatchObject({ status: 0, message: 'Нет связи с GitHub' });
  });
});

describe('imdb', () => {
  const memoryFile = (sha: string, content?: string) =>
    json({
      name: 'imdb.json',
      path: 'imdb.json',
      sha,
      type: 'file',
      ...(content === undefined
        ? { encoding: 'none', content: '' }
        : { encoding: 'base64', content: encodeBase64Utf8(content) }),
    });

  it('404 is an error, not «no memory»: the copy on the device stays', async () => {
    const { gh } = setup(json({ message: 'Not Found' }, 404));
    await expect(gh.imdb()).rejects.toMatchObject({ status: 404 });
  });

  it('asks for the file only when its sha is not the one known', async () => {
    const { fetch, gh } = setup(memoryFile('m1', '{"v":1}'));
    await expect(gh.imdb('m1')).resolves.toEqual({ sha: 'm1', text: null });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]![0])).toMatch(
      /^https:\/\/api\.github\.com\/repos\/me\/data\/contents\/imdb\.json\?t=\d+$/,
    );
  });

  it('a small file comes in the answer', async () => {
    const { fetch, gh } = setup(memoryFile('m2', '{"v":1}'));
    await expect(gh.imdb('m1')).resolves.toEqual({
      sha: 'm2',
      text: '{"v":1}',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('a file over a megabyte comes raw', async () => {
    const { fetch, gh } = setup(
      memoryFile('m3'),
      new Response('{"v":1,"big":true}'),
    );
    await expect(gh.imdb()).resolves.toEqual({
      sha: 'm3',
      text: '{"v":1,"big":true}',
    });
    expect(headersOf(fetch.mock.calls[1]!).Accept).toBe(
      'application/vnd.github.raw+json',
    );
  });

  it('rejects another failure with its status', async () => {
    const { gh } = setup(json({ message: 'Server Error' }, 500));
    await expect(gh.imdb()).rejects.toMatchObject({ status: 500 });
  });
});

describe('follow', () => {
  it('asks for follow.json beside data.json', async () => {
    const { fetch, gh } = setup(
      json({
        sha: 'f1',
        encoding: 'base64',
        content: encodeBase64Utf8('{"v":1}'),
      }),
    );
    await expect(gh.follow()).resolves.toEqual({ sha: 'f1', text: '{"v":1}' });
    expect(String(fetch.mock.calls[0]![0])).toMatch(
      /^https:\/\/api\.github\.com\/repos\/me\/data\/contents\/follow\.json\?t=\d+$/,
    );
  });
});
