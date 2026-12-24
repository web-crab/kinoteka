import { expect, test, vi } from 'vitest';
import { ageOfMarks, readAges, tmdbAge } from './ages';
import { linksFile, readLinks, type Ages, type Links } from './links';

const answer = (body: unknown) => new Response(JSON.stringify(body));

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

// The marks' table and their order are the window's tests (`ageOf`, tmdb/window.test.ts).
test('an age in years, as the memory keeps it: 0 is an age, a mark that says nothing is none', () => {
  expect(ageOfMarks(film(['RU', '0+']), 'movie')).toBe(0);
  expect(ageOfMarks(film(['US', 'PG'], ['RU', '', '12+']), 'movie')).toBe(12);
  expect(ageOfMarks(series(['US', 'TV-14']), 'tv')).toBe(16);
  expect(ageOfMarks(film(['US', 'NR']), 'movie')).toBeNull();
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

test('TMDB is asked for a film`s releases and for a series` ratings', async () => {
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
});
