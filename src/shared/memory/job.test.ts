import { expect, test, vi } from 'vitest';
import type { Title } from './build';
import {
  askWikidata,
  buildMemoryFile,
  fillTop,
  findCuts,
  findOnTmdb,
} from './job';
import { readMemory, type TopEntry } from './memory';

const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

test('TMDB finds a film by its IMDb id: the Russian name, the poster, the year', async () => {
  const send = vi.fn<typeof fetch>(async () =>
    answer({
      movie_results: [
        {
          id: 278,
          title: 'Побег из Шоушенка',
          original_title: 'The Shawshank Redemption',
          release_date: '1994-09-23',
          poster_path: '/q6y0.jpg',
        },
      ],
      tv_results: [],
    }),
  );
  expect(await findOnTmdb('tt0111161', 'movie', 'v3-key', send)).toEqual({
    imdb: 'tt0111161',
    tmdb: 278,
    title: 'Побег из Шоушенка',
    orig: 'The Shawshank Redemption',
    year: '1994',
    poster: '/q6y0.jpg',
  });
  const url = new URL(String(send.mock.calls[0]![0]));
  expect(url.pathname).toBe('/3/find/tt0111161');
  expect(url.searchParams.get('external_source')).toBe('imdb_id');
  expect(url.searchParams.get('language')).toBe('ru-RU');
  expect(url.searchParams.get('api_key')).toBe('v3-key');
});

test('a series from tv_results; a v4 token goes as Bearer', async () => {
  const send = vi.fn<typeof fetch>(async () =>
    answer({
      movie_results: [],
      tv_results: [
        {
          id: 1396,
          name: 'Во все тяжкие',
          original_name: 'Breaking Bad',
          first_air_date: '2008-01-20',
          poster_path: null,
        },
      ],
    }),
  );
  expect(await findOnTmdb('tt0903747', 'tv', 'eyJtoken', send)).toEqual({
    imdb: 'tt0903747',
    tmdb: 1396,
    title: 'Во все тяжкие',
    orig: 'Breaking Bad',
    year: '2008',
    poster: '',
  });
  const [url, init] = send.mock.calls[0]!;
  expect(new URL(String(url)).searchParams.has('api_key')).toBe(false);
  expect(init?.headers).toEqual({ Authorization: 'Bearer eyJtoken' });
});

test('not on TMDB: nothing; a failed answer: an error', async () => {
  const empty = async () => answer({ movie_results: [], tv_results: [] });
  expect(await findOnTmdb('tt1', 'movie', 'k', empty)).toBeNull();
  const fail = async () => answer({}, 401);
  await expect(findOnTmdb('tt1', 'movie', 'k', fail)).rejects.toThrow('401');
});

const title = (imdb: number): Title => ({
  imdb,
  type: 'movie',
  title: `Film ${imdb}`,
  year: '2000',
  end: '',
  runtime: 0,
  adult: false,
  genres: ['Drama'],
  score10: 80,
  votes: 50_000,
});

const entry = (imdb: string): TopEntry => ({
  imdb,
  tmdb: Number(imdb.slice(2)),
  title: imdb,
  orig: imdb,
  year: '2000',
  poster: '',
});

test('a top keeps the order and takes the next for one TMDB does not know', async () => {
  const find = vi.fn(async (imdb: string) =>
    imdb === 'tt0000002' ? null : entry(imdb),
  );
  const top = await fillTop([1, 2, 3, 4, 5].map(title), find, 3);
  expect(top.map((e) => e.imdb)).toEqual([
    'tt0000001',
    'tt0000003',
    'tt0000004',
  ]);
});

test('Wikidata answers in CSV', async () => {
  const send = vi.fn<typeof fetch>(async () => new Response('imdb,won\n'));
  expect(await askWikidata('SELECT 1', send)).toBe('imdb,won\n');
  const [, init] = send.mock.calls[0]!;
  expect(String(init?.body)).toBe('query=SELECT+1');
  expect(init?.headers).toMatchObject({ Accept: 'text/csv' });
});

test('the file the script writes is the memory the site reads, by TMDB id', () => {
  const file = buildMemoryFile({
    date: '2026-12-01',
    titles: [
      {
        ...title(133093),
        score10: 87,
        genres: ['Action', 'Sci-Fi'],
        runtime: 136,
      },
      {
        ...title(944947),
        type: 'tvSeries',
        year: '2011',
        end: '2019',
        runtime: 57,
        genres: ['Action', 'Adventure', 'Drama'],
        score10: 92,
      },
      // Two IMDb titles, one on TMDB: the first stays.
      { ...title(5), score10: 50 },
      { ...title(6), score10: 60 },
      // Not on TMDB, or not asked: no score.
      { ...title(7), score10: 70 },
      { ...title(8), score10: 80 },
    ],
    links: new Map([
      [133093, { media: 'movie', tmdb: 603 }],
      [944947, { media: 'tv', tmdb: 1399 }],
      [5, { media: 'movie', tmdb: 50 }],
      [6, { media: 'movie', tmdb: 50 }],
      [7, null],
    ]),
    episodes: new Map([[944947, [8, 73]]]),
    oscars: {
      cats: ['Звук'],
      titles: { m603: [[0], []] },
    },
    tops: {
      film: [entry('tt0000278')],
      series: [],
      cartoon: [],
      animseries: [],
      all: [['film', 0]],
    },
  });
  const memory = readMemory(JSON.parse(JSON.stringify(file)))!;
  expect(memory.title({ media: 'movie', tmdb: 50 })?.score10).toBe(50);
  expect(memory.title({ media: 'movie', tmdb: 603 })).toEqual({
    id: 603,
    score10: 87,
    genres: ['Action', 'Sci-Fi'],
    runtime: 136,
  });
  // A series: an episode's minutes (IMDb's), the years, seasons, and its IMDb number.
  expect(memory.title({ media: 'tv', tmdb: 1399 })).toEqual({
    id: 1399,
    score10: 92,
    genres: ['Action', 'Adventure', 'Drama'],
    runtime: 57,
    imdb: 944947,
    ended: 2019,
    seasons: 8,
    episodes: 73,
  });
  expect(memory.title({ media: 'movie', tmdb: 1399 })).toBeNull();
  expect(memory.awards({ media: 'movie', tmdb: 603 })).toMatchObject([
    { name: 'oscar', won: true, count: 1 },
  ]);
  expect(memory.tops.film[0]!.id).toBe('movie:278');
  expect(memory.tops.all.map((i) => i.id)).toEqual(['movie:278']);
});

test('borders of merged seasons by TMDB days; who did not answer keeps last month’s', async () => {
  const days = ['2024-06-22', '2024-06-29', '2025-07-19'];
  const body = (own: number) => ({
    seasons: Array.from({ length: own + 1 }, (_, n) => ({ season_number: n })),
    'season/1': {
      episodes: days.map((air_date, i) => ({
        air_date,
        episode_number: i + 1,
      })),
    },
  });
  const send: typeof fetch = async (url) => {
    const id = new URL(String(url)).pathname.split('/').at(-1);
    return id === '3' ? answer({}, 500) : answer(body(id === '2' ? 2 : 1));
  };
  const links = new Map(
    [1, 2, 3].map((n) => [n * 10, { media: 'tv' as const, tmdb: n }]),
  );
  const counts = new Map([10, 20, 30, 40].map((n) => [n, [2, 1]]));
  const last = { 3: [[5, '2020-01-01']] } as const;
  expect(await findCuts(counts, links, 'k', send, last)).toEqual({
    cuts: { 1: [[2, '2025-07-19']], 3: [[5, '2020-01-01']] },
    failed: 1,
  });
});
