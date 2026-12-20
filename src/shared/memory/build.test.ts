import { expect, test } from 'vitest';
import {
  kindOfTitle,
  MIN_VOTES,
  endedOf,
  oscarsFrom,
  readBasics,
  readEpisode,
  readRatings,
  remembered,
  tallyEpisodes,
  rankTop,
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
  votes: 50_000,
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

test('a top goes by the weighted score: a high score from few votes falls back', () => {
  const titles = [
    t({ imdb: 1, score10: 88, votes: 30_000 }),
    t({ imdb: 2, score10: 87, votes: 750_000 }),
    t({ imdb: 3, score10: 80, votes: 30_000 }),
    t({ imdb: 4, score10: 84, votes: 400_000 }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([
    2, 1, 4, 3,
  ]);
  expect(topCandidates(titles, 'film', 2).map((x) => x.imdb)).toEqual([2, 1]);
});

test('a top leaves out too few votes, the adult and other types', () => {
  const titles = [
    t({ imdb: 1, score10: 95, votes: 100 }),
    t({ imdb: 2, adult: true }),
    t({ imdb: 3, genres: ['Animation'] }),
    t({ imdb: 4, type: 'tvSeries' }),
    t({ imdb: 5 }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([5]);
  expect(topCandidates(titles, 'cartoon', 10).map((x) => x.imdb)).toEqual([3]);
});

test("a top's places carry the weighted score each title stands by", () => {
  const titles = [
    t({ imdb: 1, score10: 88, votes: 30_000 }),
    t({ imdb: 2, score10: 87, votes: 750_000 }),
  ];
  const ranked = rankTop(titles, 'film', 10);
  // The mean is 87.5: (88·30 000 + 87.5·25 000) / 55 000, (87·750 000 + 87.5·25 000) / 775 000.
  expect(ranked.map((r) => r.title.imdb)).toEqual([1, 2]);
  expect(ranked[0]!.score).toBeCloseTo(87.773, 3);
  expect(ranked[1]!.score).toBeCloseTo(87.016, 3);
});

test("«Всё»: the four tops merged by the score each title has in its own; a tie goes in the types' order", () => {
  const tops = {
    film: ['a', 'b'],
    series: ['c'],
    cartoon: [],
    animseries: ['d'],
  };
  const scores: Record<string, number> = { a: 90, b: 80, c: 85, d: 80 };
  const score = (kind: keyof typeof tops, place: number) =>
    scores[tops[kind][place]!]!;
  expect(topOfAll(tops, score)).toEqual([
    ['film', 0],
    ['series', 0],
    ['film', 1],
    ['animseries', 0],
  ]);
  expect(topOfAll(tops, score, 2)).toEqual([
    ['film', 0],
    ['series', 0],
  ]);
});

test('equal weighted scores: more votes first', () => {
  const titles = [
    t({ imdb: 1, score10: 80, votes: 40_000 }),
    t({ imdb: 2, score10: 80, votes: 90_000 }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([2, 1]);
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
  tally.add([99, 10, 3]); // announced, no rating yet
  tally.add([4, 30, 1]); // a series not asked
  tally.add([5, 20, 0]); // no season number
  expect(tally.counts()).toEqual(
    new Map([
      [10, [2, 3]],
      [20, [0, 1]],
    ]),
  );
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

test('the Oscars from the two answers of Wikidata', () => {
  const won = 'imdb,won\r\ntt0167260,11\r\ntt0133093,4\r\n';
  const nominated = 'imdb,nom\r\ntt0167260,10\r\ntt0111161,7\r\n';
  expect(oscarsFrom(won, nominated)).toEqual({
    '167260': [11, 10],
    '133093': [4, 0],
    '111161': [0, 7],
  });
});
