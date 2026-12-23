import { expect, test } from 'vitest';
import { chance, roll } from './dice';

const ids = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `m:${i}` }));

test('nothing to roll from: null', () => {
  expect(roll([], () => 0.5)).toBeNull();
});

test('the random number picks across the whole list', () => {
  const list = ids(4);
  expect(roll(list, () => 0)).toBe(list[0]);
  expect(roll(list, () => 0.5)).toBe(list[2]);
  expect(roll(list, () => 0.999)).toBe(list[3]);
});

test('never the title rolled last, while there is another', () => {
  const list = ids(3);
  for (const r of [0, 0.3, 0.5, 0.7, 0.999]) {
    expect(roll(list, () => r, 'm:1')?.id).not.toBe('m:1');
  }
  expect(roll(list, () => 0.999, 'm:1')).toBe(list[2]);
});

test('the only title is rolled again', () => {
  const list = ids(1);
  expect(roll(list, () => 0.2, 'm:0')).toBe(list[0]);
});

const titles = Array.from({ length: 40 }, (_, i) => `movie:${i + 1}`);
const order = (seed: number, list = titles) =>
  [...list].sort((a, b) => chance(seed, a) - chance(seed, b));

test('the order of chance is the same for the same seed, another for another, and not the order of the ids', () => {
  expect(order(1)).toEqual(order(1));
  expect(order(1)).not.toEqual(order(2));
  expect(order(1)).not.toEqual(titles);
});

test('the order of chance does not move the others as a title goes', () => {
  const without = titles.filter((id) => id !== 'movie:7');
  expect(order(5, without)).toEqual(order(5).filter((id) => id !== 'movie:7'));
});
