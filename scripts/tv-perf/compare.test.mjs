import { expect, it } from 'vitest';
import { baseOf, compare, median, noiseOf } from './compare.mjs';

const rounds = (...xs) => new Map(xs.map((x, i) => [i + 1, x]));

it('the median skips what was not measured (-1)', () => {
  expect(median([5, -1, 1, 3])).toBe(3);
  expect(median([4, 2])).toBe(3);
  expect(median([-1])).toBeNull();
});

it('compares inside a round: a slow round of the TV is slow for both', () => {
  const was = rounds(100, 200, 120, 150);
  expect(compare(rounds(80, 180, 100, 130), was, 5)).toEqual({
    diff: -20,
    from: -20,
    to: -20,
    sure: true,
  });
});

it('no difference when the rounds disagree, or when the copy of the same build differs as much', () => {
  const was = rounds(100, 100, 100);
  expect(compare(rounds(80, 110, 70), was, 0)?.sure).toBe(false);
  const noise = noiseOf(was, rounds(95, 108, 103));
  expect(noise).toBe(8);
  expect(compare(rounds(94, 93, 95), was, noise)?.sure).toBe(false);
  expect(compare(rounds(80, 85, 70), was, noise)?.sure).toBe(true);
});

it('a round missing in one of them is left out', () => {
  const was = new Map([
    [1, 100],
    [3, 100],
  ]);
  expect(compare(rounds(90, 10, 90), was, 0)).toMatchObject({ diff: -10 });
});

it('one odd round of the site hides neither the noise nor a real difference', () => {
  const main = rounds(98, 98, 224, 98);
  const copy = rounds(104, 98, 99, 99);
  // Четыре круга: самый случайный из них шумом не считается.
  expect(noiseOf(main, copy)).toBe(6);
  // Основной вариант измерен за круг дважды: середина двух.
  expect(baseOf(main, copy).get(1)).toBe(101);
  expect(
    compare(rounds(60, 62, 61, 60), baseOf(main, copy), noiseOf(main, copy))
      ?.sure,
  ).toBe(true);
});

it('of six rounds one may disagree, of four none', () => {
  const was = rounds(100, 100, 100, 100, 100, 100);
  expect(compare(rounds(80, 80, 80, 80, 80, 101), was, 5)?.sure).toBe(true);
  expect(compare(rounds(80, 80, 80, 80, 101, 101), was, 5)?.sure).toBe(false);
  expect(compare(rounds(80, 80, 80, 101), was, 5)?.sure).toBe(false);
});
