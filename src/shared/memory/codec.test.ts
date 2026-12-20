import { expect, test } from 'vitest';
import { imdbNumber, packRatings, unpackRatings } from './codec';

const ROWS: [number, number][] = [
  [133093, 87],
  [68646, 92],
  [11126994, 90],
  [1, 10],
  [2, 100],
];

test('ratings survive packing, the edges of the scale too', () => {
  const packed = packRatings(ROWS);
  expect(unpackRatings(packed)).toEqual(new Map(ROWS));
});

test('one sign of score per title, nothing JSON has to escape', () => {
  const packed = packRatings(ROWS);
  expect(packed.scores).toHaveLength(ROWS.length);
  expect(packed.ids + packed.scores).not.toMatch(/["\\]/);
});

test('no ratings, empty strings', () => {
  expect(packRatings([])).toEqual({ ids: '', scores: '' });
  expect(unpackRatings({ ids: '', scores: '' })).toEqual(new Map());
});

test('an IMDb id as a number: leading zeros and eight digits alike', () => {
  expect(imdbNumber('tt0068646')).toBe(68646);
  expect(imdbNumber('tt11126994')).toBe(11126994);
  expect(imdbNumber('nm0000401')).toBeNull();
  expect(imdbNumber('tt')).toBeNull();
  expect(imdbNumber('')).toBeNull();
  expect(imdbNumber(undefined)).toBeNull();
});
