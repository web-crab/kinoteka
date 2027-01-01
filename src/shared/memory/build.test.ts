import { expect, test } from 'vitest';
import {
  kindOfTitle,
  MIN_VOTES,
  endedOf,
  readBasics,
  readEpisode,
  readRatings,
  remembered,
  tallyEpisodes,
  tallySeasons,
  TOP_VOTES,
  topCandidates,
  topOfAll,
  type Title,
} from './build';

test('a line of title.basics, «\\N» as nothing, the header as no title', () => {
  expect(
    readBasics(
      'tt0111161\tmovie\tThe Shawshank Redemption\tThe Shawshank Redemption\t0\t1994\t\\N\t142\tDrama',
    ),
  ).toEqual({
    imdb: 111161,
    type: 'movie',
    title: 'The Shawshank Redemption',
    year: '1994',
    end: '',
    runtime: 142,
    adult: false,
    genres: ['Drama'],
  });
  expect(
    readBasics(
      'tt0903747\ttvSeries\tBreaking Bad\tBreaking Bad\t0\t2008\t2013\t45\tCrime,Drama,Thriller',
    ),
  ).toMatchObject({ year: '2008', end: '2013', runtime: 45 });
  expect(
    readBasics(
      'tt0000009\tmovie\tMiss Jerry\tMiss Jerry\t1\t\\N\t\\N\t45\t\\N',
    ),
  ).toMatchObject({ adult: true, year: '', runtime: 45, genres: [] });
  expect(
    readBasics(
      'tconst\ttitleType\tprimaryTitle\toriginalTitle\tisAdult\tstartYear\tendYear\truntimeMinutes\tgenres',
    ),
  ).toBeNull();
});

test('a line of title.ratings: the score ×10 and the votes', () => {
  expect(readRatings('tt0111161\t9.3\t3100000')).toEqual([111161, 93, 3100000]);
  expect(readRatings('tconst\taverageRating\tnumVotes')).toBeNull();
});

const t = (over: Partial<Title>): Title => ({
  imdb: 1,
  type: 'movie',
  title: '',
  year: '',
  end: '',
  runtime: 0,
  adult: false,
  genres: ['Drama'],
  score10: 80,
  votes: 200_000,
  ...over,
});

test('the four tops by IMDb type and animation; documentaries and shows stay', () => {
  expect(kindOfTitle(t({}))).toBe('film');
  expect(kindOfTitle(t({ genres: ['Animation', 'Family'] }))).toBe('cartoon');
  expect(kindOfTitle(t({ genres: ['Documentary', 'Music'] }))).toBe('film');
  expect(kindOfTitle(t({ type: 'tvMiniSeries' }))).toBe('series');
  expect(kindOfTitle(t({ type: 'tvSeries', genres: ['Documentary'] }))).toBe(
    'series',
  );
  for (const genre of ['Reality-TV', 'Talk-Show', 'News', 'Game-Show']) {
    expect(kindOfTitle(t({ type: 'tvSeries', genres: [genre] }))).toBe(
      'series',
    );
  }
  expect(
    kindOfTitle(t({ type: 'tvSeries', genres: ['Animation', 'Action'] })),
  ).toBe('animseries');
  expect(kindOfTitle(t({ type: 'tvEpisode' }))).toBeNull();
  expect(kindOfTitle(t({ type: 'short' }))).toBeNull();
});

test('a top goes by the score, the best first; equal scores: more votes first', () => {
  const titles = [
    t({ imdb: 1, score10: 87, votes: 750_000 }),
    t({ imdb: 2, score10: 88, votes: 160_000 }),
    t({ imdb: 3, score10: 84, votes: 200_000 }),
    t({ imdb: 4, score10: 84, votes: 900_000 }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([
    2, 1, 4, 3,
  ]);
  expect(topCandidates(titles, 'film', 2).map((x) => x.imdb)).toEqual([2, 1]);
});

test('a top leaves out too few votes, the adult and other types', () => {
  const titles = [
    t({ imdb: 1, score10: 95, votes: TOP_VOTES.film - 1 }),
    t({ imdb: 2, adult: true }),
    t({ imdb: 3, genres: ['Animation'] }),
    t({ imdb: 4, type: 'tvSeries' }),
    t({ imdb: 5, votes: TOP_VOTES.film }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([5]);
  expect(topCandidates(titles, 'cartoon', 10).map((x) => x.imdb)).toEqual([3]);
});

test("«Всё»: the four tops merged by the score, then the votes; a full tie goes in the types' order", () => {
  const tops = {
    film: ['a', 'b'],
    series: ['c'],
    cartoon: ['e'],
    animseries: ['d'],
  };
  const of: Record<string, Pick<Title, 'score10' | 'votes'>> = {
    a: { score10: 90, votes: 200_000 },
    b: { score10: 80, votes: 200_000 },
    c: { score10: 85, votes: 100_000 },
    d: { score10: 80, votes: 200_000 },
    e: { score10: 80, votes: 300_000 },
  };
  const title = (kind: keyof typeof tops, place: number) =>
    of[tops[kind][place]!]!;
  expect(topOfAll(tops, title)).toEqual([
    ['film', 0],
    ['series', 0],
    ['cartoon', 0],
    ['film', 1],
    ['animseries', 0],
  ]);
  expect(topOfAll(tops, title, 2)).toEqual([
    ['film', 0],
    ['series', 0],
  ]);
});

test('the scores kept: films and series with enough votes, no episodes', () => {
  const titles = [
    t({ imdb: 1, votes: MIN_VOTES }),
    t({ imdb: 2, votes: MIN_VOTES - 1 }),
    t({ imdb: 3, type: 'tvEpisode' }),
    t({ imdb: 4, type: 'tvMiniSeries', score10: 91 }),
    t({ imdb: 5, type: 'tvMovie', score10: 70 }),
    t({ imdb: 6, type: 'videoGame' }),
  ];
  expect(remembered(titles).map((x) => x.imdb)).toEqual([1, 4, 5]);
});

test('a line of title.episode: the episode, its series and season; the header as none', () => {
  expect(readEpisode('tt0959621\ttt0903747\t1\t1')).toEqual([
    959621, 903747, 1,
  ]);
  expect(readEpisode('tt0000001\ttt0000002\t\\N\t\\N')).toEqual([1, 2, 0]);
  expect(
    readEpisode('tconst\tparentTconst\tseasonNumber\tepisodeNumber'),
  ).toBeNull();
});

test('seasons and episodes of the series asked, only the episodes aired (rated)', () => {
  const tally = tallyEpisodes(new Set([10, 20]), (e) => e !== 99);
  tally.add([1, 10, 1]);
  tally.add([2, 10, 1]);
  tally.add([3, 10, 2]);
  tally.add([99, 10, 3]); // объявлена, оценки ещё нет
  tally.add([4, 30, 1]); // об этом сериале не спрашивали
  tally.add([5, 20, 0]); // без номера сезона
  expect(tally.counts()).toEqual(
    new Map([
      [10, [2, 3]],
      [20, [0, 1]],
    ]),
  );
});

test('episodes of every season in a row, rated or not; one season is nothing to cut', () => {
  const tally = tallySeasons(new Set([10, 20, 30]));
  for (const season of [1, 1, 2, 3, 5, 0]) tally.add([1, 10, season]);
  tally.add([2, 20, 1]);
  tally.add([3, 30, 2]); // без первого
  tally.add([4, 40, 1]); // не спрашивали
  expect(tally.counts()).toEqual(new Map([[10, [2, 1, 1]]]));
});

test('the year a series ended: none while it runs; a miniseries without one ended the year it began', () => {
  expect(endedOf(t({ type: 'tvSeries', year: '2008', end: '2013' }))).toBe(
    2013,
  );
  expect(endedOf(t({ type: 'tvSeries', year: '2021', end: '' }))).toBeNull();
  expect(endedOf(t({ type: 'tvMiniSeries', year: '2019', end: '' }))).toBe(
    2019,
  );
});
