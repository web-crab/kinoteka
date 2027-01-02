import { describe, expect, it } from 'vitest';
import {
  comingEpisodes,
  dayOf,
  dayText,
  inDays,
  longDay,
  nearDay,
} from './schedule';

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
  it('in full: the year only when the day is half a year away or more', () => {
    expect(longDay('2026-12-20', '2026-12-22')).toBe('20 декабря');
    expect(longDay('2027-03-29', '2026-12-22')).toBe('29 марта');
    expect(longDay('2027-07-08', '2026-12-22')).toBe('8 июля 2027');
    expect(longDay('2026-12-20', '2027-01-05')).toBe('20 декабря');
    expect(longDay('2026-12-30', '2026-01-05')).toBe('30 декабря');
  });
  it('the nearest days in a word, the rest in full', () => {
    expect(nearDay('2026-12-21', '2026-12-22')).toBe('Вчера');
    expect(nearDay('2026-12-22', '2026-12-22')).toBe('Сегодня');
    expect(nearDay('2026-12-23', '2026-12-22')).toBe('Завтра');
    expect(nearDay('2026-12-24', '2026-12-22')).toBe('24 декабря');
    expect(nearDay('2026-12-20', '2026-12-22')).toBe('20 декабря');
  });
  it('no day yet: the month or the year, never a word', () => {
    expect(nearDay('2027-10', '2027-09-30')).toBe('октябрь 2027');
    expect(nearDay('2027', '2026-12-31')).toBe('2027');
    expect(nearDay('', '2026-12-31')).toBe('');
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
