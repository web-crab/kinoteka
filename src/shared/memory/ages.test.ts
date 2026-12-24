import { expect, test, vi } from 'vitest';
import {
  ageAll,
  ageOfMarks,
  agesToAsk,
  readAges,
  tmdbAge,
  type Ages,
} from './ages';
import { linksFile, readLinks, type Links } from './links';

const answer = (body: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), { status, headers });

const film = (...countries: [string, ...string[]][]) => ({
  release_dates: {
    results: countries.map(([iso, ...marks]) => ({
      iso_3166_1: iso,
      release_dates: marks.map((certification) => ({ certification })),
    })),
  },
});
const series = (...countries: [string, string][]) => ({
  content_ratings: {
    results: countries.map(([iso, rating]) => ({ iso_3166_1: iso, rating })),
  },
});

test('a film`s age: the Russian mark, among the releases without one', () => {
  expect(ageOfMarks(film(['US', 'PG'], ['RU', '', '12+']), 'movie')).toBe(12);
  expect(ageOfMarks(film(['RU', '0+']), 'movie')).toBe(0);
});

test('no Russian mark: the American one in Russian terms', () => {
  expect(ageOfMarks(film(['US', 'G']), 'movie')).toBe(0);
  expect(ageOfMarks(film(['DE', '6'], ['US', '', 'PG-13']), 'movie')).toBe(12);
  expect(ageOfMarks(film(['US', 'R'], ['RU', '']), 'movie')).toBe(18);
  expect(ageOfMarks(series(['US', 'TV-Y7']), 'tv')).toBe(6);
  expect(ageOfMarks(series(['US', 'TV-14']), 'tv')).toBe(16);
  expect(ageOfMarks(series(['US', 'TV-MA'], ['RU', '18+']), 'tv')).toBe(18);
});

test('neither mark, or one that says nothing: no age', () => {
  expect(ageOfMarks(film(['DE', '12']), 'movie')).toBeNull();
  expect(ageOfMarks(film(['US', 'NR']), 'movie')).toBeNull();
  expect(ageOfMarks({}, 'movie')).toBeNull();
  expect(ageOfMarks(series(['US', '']), 'tv')).toBeNull();
  // A film's marks are not a series'.
  expect(ageOfMarks(film(['RU', '6+']), 'tv')).toBeNull();
});

test('the ages are kept in the links` file: an age, 0 among them, and a title TMDB had no mark of', () => {
  const links: Links = new Map([[133093, { media: 'movie', tmdb: 603 }]]);
  const ages: Ages = new Map([
    ['m129', 12],
    ['m12', 0],
    ['t94605', 16],
    ['t7', null],
  ]);
  const file = linksFile(links, ages);
  expect(file).toEqual({
    v: 1,
    links: { '133093': 'm603' },
    ages: { m129: 12, m12: 0, t94605: 16, t7: '' },
  });
  const read = JSON.parse(JSON.stringify(file));
  expect(readAges(read)).toEqual(ages);
  // The links are read as before.
  expect(readLinks(read)).toEqual(links);
});

test('a file of the months before the ages, no file, another shape: no ages yet', () => {
  expect(readAges({ v: 1, links: { '1': 'm5' } })).toEqual(new Map());
  expect(readAges(null)).toEqual(new Map());
  expect(readAges({ v: 1, links: {}, ages: [12] })).toEqual(new Map());
  expect(readAges({ v: 1, links: {}, ages: { m1: 'twelve' } })).toEqual(
    new Map(),
  );
  // No ages gathered, none written: the file is as it was.
  expect(linksFile(new Map(), new Map())).toEqual({ v: 1, links: {} });
});

test('asked: titles never asked, and new ones TMDB had no mark of yet', () => {
  const ages: Ages = new Map([
    ['m1', 6],
    ['m2', null],
    ['m3', null],
    ['m5', 0],
  ]);
  const titles = [
    { media: 'movie' as const, tmdb: 1, year: '2026' },
    { media: 'movie' as const, tmdb: 2, year: '2026' },
    { media: 'movie' as const, tmdb: 3, year: '2019' },
    { media: 'tv' as const, tmdb: 4, year: '1999' },
    { media: 'movie' as const, tmdb: 5, year: '2025' },
  ];
  expect(agesToAsk(titles, ages, 2026).map((t) => t.tmdb)).toEqual([2, 4]);
});

test('TMDB is asked for a film`s releases and for a series` ratings; a v3 key as api_key', async () => {
  const send = vi.fn<typeof fetch>(async (url) =>
    answer(
      String(url).includes('/movie/')
        ? {
            id: 129,
            results: [
              { iso_3166_1: 'RU', release_dates: [{ certification: '12+' }] },
            ],
          }
        : { id: 94605, results: [{ iso_3166_1: 'US', rating: 'TV-14' }] },
    ),
  );
  expect(await tmdbAge({ media: 'movie', tmdb: 129 }, 'v3-key', send)).toBe(12);
  expect(await tmdbAge({ media: 'tv', tmdb: 94605 }, 'v3-key', send)).toBe(16);
  const [film, show] = send.mock.calls.map(([url]) => new URL(String(url)));
  expect(film!.pathname).toBe('/3/movie/129/release_dates');
  expect(show!.pathname).toBe('/3/tv/94605/content_ratings');
  expect(film!.searchParams.get('api_key')).toBe('v3-key');
});

test('no mark on TMDB: null, remembered as asked; too many requests: waits and asks again; a failure: an error', async () => {
  const none = async () => answer({ id: 1, results: [] });
  expect(await tmdbAge({ media: 'movie', tmdb: 1 }, 'k', none)).toBeNull();
  const waits: number[] = [];
  const busy = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(answer({}, 429, { 'Retry-After': '2' }))
    .mockResolvedValueOnce(
      answer({ results: [{ iso_3166_1: 'US', rating: 'TV-Y' }] }),
    );
  expect(
    await tmdbAge({ media: 'tv', tmdb: 2 }, 'k', busy, async (ms) => {
      waits.push(ms);
    }),
  ).toBe(0);
  expect(waits).toEqual([2000]);
  const gone = async () => answer({}, 404);
  await expect(tmdbAge({ media: 'tv', tmdb: 3 }, 'k', gone)).rejects.toThrow(
    '404',
  );
});

test('asking many: some at a time; a failed ask leaves the title out, to be asked next month', async () => {
  const ages: Ages = new Map([['m1', 6]]);
  let running = 0;
  let most = 0;
  const titles = [2, 3, 4, 5, 6, 7].map((tmdb) => ({
    media: 'movie' as const,
    tmdb,
  }));
  const result = await ageAll(
    titles,
    ages,
    async (t) => {
      most = Math.max(most, ++running);
      await Promise.resolve();
      running--;
      if (t.tmdb === 4) throw new Error('boom');
      return t.tmdb === 5 ? null : 12;
    },
    2,
  );
  expect(most).toBe(2);
  expect(result).toEqual({ asked: 6, failed: 1 });
  expect(ages).toEqual(
    new Map([
      ['m1', 6],
      ['m2', 12],
      ['m3', 12],
      ['m5', null],
      ['m6', 12],
      ['m7', 12],
    ]),
  );
});
