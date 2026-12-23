import { describe, expect, it } from 'vitest';
import { comingEpisodes, dayOf, dayText, inDays } from './schedule';

const ep = (n: number, date: string) => ({ episode: n, date });

describe('comingEpisodes', () => {
  const season = [
    ep(1, '2026-12-08'),
    ep(2, '2026-12-15'),
    ep(3, '2026-12-22'),
    ep(5, '2027-01-05'),
    ep(4, '2026-12-29'),
  ];
  it("what is still ahead, today's episode too, the nearest first", () => {
    expect(comingEpisodes(season, '2026-12-22').map((e) => e.episode)).toEqual([
      3, 4, 5,
    ]);
  });
  it('an answer some days old: what has aired since is left out', () => {
    expect(comingEpisodes(season, '2026-12-30').map((e) => e.episode)).toEqual([
      5,
    ]);
    expect(comingEpisodes(season, '2027-02-01')).toEqual([]);
  });
  it('no more than asked for', () => {
    expect(comingEpisodes(season, '2026-12-01', 2)).toHaveLength(2);
  });
});

describe('the day of an episode', () => {
  it('the day and the month; the year when it is another one', () => {
    expect(dayText('2026-12-28', '2026-12-22')).toBe('28 дек.');
    expect(dayText('2026-05-09', '2026-12-22')).toBe('9 мая');
    expect(dayText('2027-01-04', '2026-12-22')).toBe('4 янв. 2027');
  });
  it('how soon', () => {
    expect(inDays('2026-12-22', '2026-12-22')).toBe('сегодня');
    expect(inDays('2026-12-23', '2026-12-22')).toBe('завтра');
    expect(inDays('2026-12-24', '2026-12-22')).toBe('через 2 дня');
    expect(inDays('2026-12-28', '2026-12-22')).toBe('через 6 дней');
    expect(inDays('2027-01-12', '2026-12-22')).toBe('через 21 день');
    expect(inDays('2026-12-21', '2026-12-22')).toBe('');
  });
  it("today by the device's calendar", () => {
    expect(dayOf(new Date(2026, 11, 2, 23, 30))).toBe('2026-12-02');
  });
});
