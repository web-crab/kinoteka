import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import { mapPersonWindow } from '../tmdb/person';
import type { TmdbPerson } from '../tmdb/types';
import { toCard } from './card';
import { bornText, sortWorks } from './person';

const raw = () => structuredClone(fishburne) as TmdbPerson;
const today = new Date('2026-12-18T12:00:00');

describe('bornText', () => {
  it('the date and the age, apart', () => {
    expect(bornText('1961-07-30', '', today)).toEqual({
      dates: '30.07.1961',
      age: '65 лет',
    });
  });
  it('a birthday not yet come this year: a year younger', () => {
    expect(bornText('1964-12-31', '', today).age).toBe('61 год');
    expect(bornText('2004-12-18', '', today).age).toBe('22 года');
  });
  it('a person who died: both dates and the age at death', () => {
    expect(bornText('1931-02-08', '2020-03-05', today)).toEqual({
      dates: '08.02.1931 — 05.03.2020',
      age: '89 лет',
    });
  });
  it('a woman who died before her birthday that year', () => {
    expect(bornText('1930-12-20', '2020-03-05', today, true).age).toBe(
      '89 лет',
    );
    expect(bornText('1999-03-06', '2020-03-05', today, true).age).toBe(
      '20 лет',
    );
  });
  it('the death without the birthday: no age', () => {
    expect(bornText('', '2020-03-05', today)).toEqual({
      dates: 'умер 05.03.2020',
      age: '',
    });
    expect(bornText('', '2020-03-05', today, true).dates).toBe(
      'умерла 05.03.2020',
    );
  });
  it('no date: nothing', () => {
    expect(bornText('', '', today)).toEqual({ dates: '', age: '' });
  });
});

describe('sortWorks', () => {
  const works = mapPersonWindow(raw()).tabs[0]!.works;
  const scores: Record<number, number> = { 28: 8.4, 603: 8.7, 604: 7.2 };
  // The works' cards, with IMDb's scores as the memory gives them.
  const cards = works.map((w) => ({
    ...toCard(w, null),
    rating: scores[w.tmdb] ?? null,
  }));
  it("best: by IMDb's score, the best first; what the memory lacks after, the newest first", () => {
    const sorted = sortWorks(cards, 'best', []).map((c) => c.item);
    expect(sorted.slice(0, 3).map((w) => w.tmdb)).toEqual([603, 28, 604]);
    const rest = sorted.slice(3).map((w) => w.year);
    expect(rest).toEqual([...rest].sort().reverse());
    expect(rest[0]).toBe('2020');
  });
  it('new: by year, the newest first', () => {
    expect(sortWorks(cards, 'new', []).map((c) => c.item.year)).toEqual([
      '2020',
      '2003',
      '1999',
      '1997',
      '1993',
      '1979',
    ]);
  });
  it('new: a work with no year yet is still ahead: it goes first', () => {
    const ahead = { ...cards[0]!, item: { ...cards[0]!.item, year: '' } };
    const years = sortWorks([...cards.slice(1), ahead], 'new', []);
    expect(years[0]).toBe(ahead);
  });
  it('best: minor works go after all the others, by score too; new: where their year is', () => {
    const minor = ['movie:603', 'movie:28'];
    const ids = sortWorks(cards, 'best', minor).map((c) => c.item.id);
    expect(ids[0]).toBe('movie:604');
    expect(ids.slice(-2)).toEqual(minor);
    expect(sortWorks(cards, 'new', minor)).toEqual(sortWorks(cards, 'new', []));
  });
  it('leaves the list it was given alone', () => {
    const before = cards.map((c) => c.item.id);
    sortWorks(cards, 'best', []);
    expect(cards.map((c) => c.item.id)).toEqual(before);
  });
  it('a work carries no TMDB popularity', () => {
    expect(works[0]).not.toHaveProperty('popularity');
  });
});
