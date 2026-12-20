import { expect, test } from 'vitest';
import {
  kindOfTitle,
  MIN_VOTES,
  oscarsFrom,
  ratingRows,
  readBasics,
  readRatings,
  topCandidates,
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
    adult: false,
    genres: ['Drama'],
  });
  expect(
    readBasics(
      'tt0000009\tmovie\tMiss Jerry\tMiss Jerry\t1\t\\N\t\\N\t45\t\\N',
    ),
  ).toMatchObject({ adult: true, year: '', genres: [] });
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

test('equal weighted scores: more votes first', () => {
  const titles = [
    t({ imdb: 1, score10: 80, votes: 40_000 }),
    t({ imdb: 2, score10: 80, votes: 90_000 }),
  ];
  expect(topCandidates(titles, 'film', 10).map((x) => x.imdb)).toEqual([2, 1]);
});

test('the scores and votes kept: films and series with enough votes, no episodes', () => {
  const titles = [
    t({ imdb: 1, votes: MIN_VOTES }),
    t({ imdb: 2, votes: MIN_VOTES - 1 }),
    t({ imdb: 3, type: 'tvEpisode' }),
    t({ imdb: 4, type: 'tvMiniSeries', score10: 91, votes: 5_000 }),
    t({ imdb: 5, type: 'tvMovie', score10: 70, votes: 300 }),
    t({ imdb: 6, type: 'videoGame' }),
  ];
  expect(ratingRows(titles)).toEqual([
    [1, 80, MIN_VOTES],
    [4, 91, 5_000],
    [5, 70, 300],
  ]);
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
