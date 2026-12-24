import { expect, test, vi } from 'vitest';
import {
  askAll,
  findLink,
  linksFile,
  readLinks,
  tmdbFind,
  toAsk,
  type Links,
} from './links';

const answer = (body: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), { status, headers });
const noWait = async () => {};

test('the links file: a film, a series, a title TMDB did not know', () => {
  const links: Links = new Map([
    [133093, { media: 'movie', tmdb: 603 }],
    [944947, { media: 'tv', tmdb: 1399 }],
    [7, null],
  ]);
  const file = linksFile(links);
  expect(file).toEqual({
    v: 1,
    links: { '7': '', '133093': 'm603', '944947': 't1399' },
  });
  expect(readLinks(JSON.parse(JSON.stringify(file)))).toEqual(links);
});

test('no file or another shape: no links yet', () => {
  expect(readLinks(null)).toEqual(new Map());
  expect(readLinks({ v: 2, links: {} })).toEqual(new Map());
  expect(readLinks({ v: 1, links: { '1': 'x5', '2': 'm' } })).toEqual(
    new Map(),
  );
});

test('asked: titles never asked, and new ones TMDB did not know yet', () => {
  const links: Links = new Map([
    [1, { media: 'movie', tmdb: 10 }],
    [2, null],
    [3, null],
  ]);
  const titles = [
    { imdb: 1, year: '2026', type: 'movie' },
    { imdb: 2, year: '2026', type: 'movie' },
    { imdb: 3, year: '2019', type: 'movie' },
    { imdb: 4, year: '1999', type: 'tvSeries' },
  ];
  expect(
    toAsk(titles, (t) => links.get(t.imdb), 2026).map((t) => t.imdb),
  ).toEqual([2, 4]);
});

test('find: a film among the movies, a series among the series; a v3 key as api_key', async () => {
  const send = vi.fn<typeof fetch>(async () =>
    answer({ movie_results: [{ id: 603 }], tv_results: [{ id: 9 }] }),
  );
  expect(await findLink(133093, 'movie', 'v3-key', send)).toEqual({
    media: 'movie',
    tmdb: 603,
  });
  expect(await findLink(944947, 'tvSeries', 'v3-key', send)).toEqual({
    media: 'tv',
    tmdb: 9,
  });
  const url = new URL(String(send.mock.calls[0]![0]));
  expect(url.pathname).toBe('/3/find/tt0133093');
  expect(url.searchParams.get('external_source')).toBe('imdb_id');
  expect(url.searchParams.get('api_key')).toBe('v3-key');
});

test('find: TV movies are films on TMDB; the other list when the first is empty; nothing → null', async () => {
  const only = (body: unknown) => async () => answer(body);
  expect(
    await findLink(5, 'tvMovie', 'k', only({ movie_results: [{ id: 7 }] })),
  ).toEqual({ media: 'movie', tmdb: 7 });
  expect(
    await findLink(5, 'movie', 'k', only({ tv_results: [{ id: 8 }] })),
  ).toEqual({ media: 'tv', tmdb: 8 });
  expect(await findLink(5, 'movie', 'k', only({}))).toBeNull();
});

test('too many requests: waits as TMDB says and asks again', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(answer({}, 429, { 'Retry-After': '2' }))
    .mockResolvedValueOnce(answer({ movie_results: [{ id: 1 }] }));
  const wait = vi.fn(noWait);
  expect(await tmdbFind('tt0000001', 'k', send, { wait })).toEqual({
    movie_results: [{ id: 1 }],
  });
  expect(wait).toHaveBeenCalledWith(2000);
});

test('another failure: an error', async () => {
  const send = async () => answer({}, 401);
  await expect(tmdbFind('tt1', 'k', send, { wait: noWait })).rejects.toThrow(
    '401',
  );
});

test('linking many: some at a time; a failed ask leaves the title unlinked, to be asked next month', async () => {
  const links: Links = new Map();
  let running = 0;
  let most = 0;
  const find = async (t: { imdb: number }) => {
    running++;
    most = Math.max(most, running);
    await new Promise((r) => setTimeout(r, 1));
    running--;
    if (t.imdb === 3) throw new Error('TMDB find tt3: 500');
    return t.imdb === 2 ? null : { media: 'movie' as const, tmdb: t.imdb * 10 };
  };
  const titles = [1, 2, 3, 4, 5, 6].map((imdb) => ({ imdb, type: 'movie' }));
  const result = await askAll(
    titles,
    find,
    (t, link) => links.set(t.imdb, link),
    2,
  );
  expect(result).toEqual({ asked: 6, failed: 1 });
  expect(most).toBe(2);
  expect(links.get(1)).toEqual({ media: 'movie', tmdb: 10 });
  expect(links.get(2)).toBeNull();
  expect(links.has(3)).toBe(false);
});
