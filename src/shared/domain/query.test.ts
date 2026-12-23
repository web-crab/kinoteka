import { expect, it } from 'vitest';
import { splitYear } from './query';

it('a year at the end of a query is taken apart from its text', () => {
  expect(splitYear('дюна 1984', 2026)).toEqual({ text: 'дюна', year: 1984 });
  expect(splitYear('  Дюна  (2021) ', 2026)).toEqual({
    text: 'Дюна',
    year: 2021,
  });
  expect(splitYear('бегущий по лезвию 1982', 2026)).toEqual({
    text: 'бегущий по лезвию',
    year: 1982,
  });
});

it('no year: a number alone, in the middle, glued to a word, or no year of a film', () => {
  expect(splitYear('дюна', 2026)).toBeNull();
  expect(splitYear('1917', 2026)).toBeNull();
  expect(splitYear('2001 год: космическая одиссея', 2026)).toBeNull();
  expect(splitYear('дюна1984', 2026)).toBeNull();
  expect(splitYear('бегущий по лезвию 2049', 2026)).toBeNull();
  expect(splitYear('год 1700', 2026)).toBeNull();
  expect(splitYear('дюна 19845', 2026)).toBeNull();
});

it('a film announced a few years ahead still has a year', () => {
  expect(splitYear('аватар 2029', 2026)).toEqual({
    text: 'аватар',
    year: 2029,
  });
  expect(splitYear('аватар 2032', 2026)).toBeNull();
});
