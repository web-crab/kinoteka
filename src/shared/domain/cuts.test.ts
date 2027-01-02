import { describe, expect, it } from 'vitest';
import type { Dates } from '../follow/news';
import { cutDates, cutsOf, placeOf, withStart } from './cuts';

/** Еженедельные серии с первого дня. */
const weekly = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(from) + i * 7 * 86_400_000).toISOString().slice(0, 10),
  );
const DAYS = [...weekly('2024-04-13', 12), ...weekly('2025-07-19', 11)];

describe('cutsOf', () => {
  it('cuts where IMDb ends a season and the show took a break', () => {
    // Последний сезон IMDb считает с лишней серией: граница от этого не сдвигается.
    expect(cutsOf([12, 12], DAYS)).toEqual([[12, '2025-07-19']]);
  });

  it('leaves the show whole when any border falls inside a run', () => {
    expect(cutsOf([12, 5, 6], DAYS)).toEqual([]);
    expect(cutsOf([11, 12], DAYS)).toEqual([]);
  });

  it('a season without episodes or days yet is not a border', () => {
    expect(cutsOf([12, 11, 1], DAYS)).toEqual([[12, '2025-07-19']]);
    expect(cutsOf([12, 11, 1], [...DAYS, null])).toEqual([[12, '2025-07-19']]);
  });
});

it('a start the memory does not know joins its borders, a known one does not', () => {
  const cuts = [[12, '2025-07-19']] as const;
  const start = [23, '2026-07-04'] as const;
  expect(withStart(cuts, start)).toEqual([...cuts, start]);
  expect(withStart(undefined, start)).toEqual([start]);
  expect(withStart(cuts, undefined)).toBe(cuts);
  // У памяти счёт серий разошёлся на одну: права она.
  const known = [...cuts, [24, '2026-07-11']] as const;
  expect(withStart(known, start)).toBe(known);
});

describe('placeOf', () => {
  it.each([
    [1, 1, 1],
    [12, 1, 12],
    [13, 2, 1],
    [30, 3, 7],
  ])('episode %i is season %i, episode %i', (n, season, episode) => {
    const cuts = [
      [12, '2025-07-19'],
      [23, '2026-07-04'],
    ] as const;
    expect(placeOf(cuts, n)).toEqual({ season, episode });
  });
});

describe('cutDates', () => {
  const dates: Dates = {
    last: { season: 1, episode: 12, day: '2024-06-29' },
    next: { season: 1, episode: 13, day: '2025-07-19' },
    seasons: [{ n: 1, day: '2024-04-13' }],
    status: 'Returning Series',
  };

  it('renumbers episodes, ends the cut season and lists both', () => {
    expect(cutDates(dates, [[12, '2025-07-19']])).toEqual({
      last: { season: 1, episode: 12, day: '2024-06-29', finale: true },
      next: { season: 2, episode: 1, day: '2025-07-19' },
      seasons: [
        { n: 1, day: '2024-04-13' },
        { n: 2, day: '2025-07-19' },
      ],
      status: 'Returning Series',
    });
  });

  it('once TMDB has seasons of its own, they stay', () => {
    const split = {
      ...dates,
      seasons: [...dates.seasons!, { n: 2, day: '2025-07-19' }],
    };
    expect(cutDates(split, [[12, '2025-07-19']])).toBe(split);
    expect(cutDates(dates, undefined)).toBe(dates);
  });
});
