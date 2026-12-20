import { expect, test } from 'vitest';
import { imdbNumber, packRatings, unpackRatings } from './codec';

const ROWS: [number, number, number][] = [
  [133093, 87, 2_200_000],
  [68646, 92, 2_100_000],
  [11126994, 90, 350_000],
  [1, 10, 100],
  [2, 100, 3_500_000],
];

test('scores survive packing, the edges of the scale too', () => {
  const ratings = unpackRatings(packRatings(ROWS));
  for (const [id, score10] of ROWS) {
    expect(ratings.get(id)?.score10).toBe(score10);
  }
  expect(ratings.get(3)).toBeUndefined();
});

test('the votes come back within a few percent, in their order', () => {
  const ratings = unpackRatings(packRatings(ROWS));
  for (const [id, , votes] of ROWS) {
    const back = ratings.get(id)!.votes;
    expect(Math.abs(back - votes) / votes).toBeLessThan(0.06);
  }
  const counts = [100, 150, 1_000, 25_000, 400_000, 2_000_000, 3_500_000];
  const packed = unpackRatings(
    packRatings(counts.map((v, i) => [i + 1, 70, v])),
  );
  const back = counts.map((_, i) => packed.get(i + 1)!.votes);
  expect(back).toEqual([...back].sort((a, b) => a - b));
  expect(new Set(back).size).toBe(counts.length);
});

test('one sign of score and one of votes per title, nothing JSON has to escape', () => {
  const packed = packRatings(ROWS);
  expect(packed.scores).toHaveLength(ROWS.length);
  expect(packed.votes).toHaveLength(ROWS.length);
  expect(packed.ids + packed.scores + packed.votes).not.toMatch(/["\\]/);
});

test('no ratings, empty strings', () => {
  expect(packRatings([])).toEqual({ ids: '', scores: '', votes: '' });
  expect(
    unpackRatings({ ids: '', scores: '', votes: '' }).get(1),
  ).toBeUndefined();
});

test('an IMDb id as a number: leading zeros and eight digits alike', () => {
  expect(imdbNumber('tt0068646')).toBe(68646);
  expect(imdbNumber('tt11126994')).toBe(11126994);
  expect(imdbNumber('nm0000401')).toBeNull();
  expect(imdbNumber('tt')).toBeNull();
  expect(imdbNumber('')).toBeNull();
  expect(imdbNumber(undefined)).toBeNull();
});
