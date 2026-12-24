import { expect, it } from 'vitest';
import { pickSeason, readSeason } from './season';

const two = [{ n: 1 }, { n: 2 }];

it('a season of the address is one the series has', () => {
  expect(pickSeason(2, two)).toBe(2);
  expect(pickSeason(1, two)).toBe(1);
});

it('anything else in the address is no season', () => {
  for (const raw of ['abc', 0, -1, 1.5, 99, undefined, null, '2', true]) {
    expect(pickSeason(raw, two)).toBeNull();
  }
  expect(pickSeason(1, [])).toBeNull();
});

it('the address keeps a season only as a whole number above zero', () => {
  expect(readSeason({ season: 3 })).toEqual({ season: 3 });
  for (const season of ['abc', 0, -1, 1.5, '3', null, undefined]) {
    expect(readSeason({ season })).toEqual({});
  }
});
