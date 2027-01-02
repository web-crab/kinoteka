import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import { mapPersonWindow } from '../tmdb/person';
import type { TmdbPerson } from '../tmdb/types';
import { toCard, type Card, type Facts } from './card';
import { bornText, filmography, isCameo, sortWorks } from './person';
import type { Item, Kind } from './types';

const raw = () => structuredClone(fishburne) as TmdbPerson;
const today = '2026-12-18';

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
  it('a birthday today; not of a person who died', () => {
    expect(bornText('1961-12-18', '', today)).toEqual({
      dates: '18.12.1961',
      age: '65 лет',
      today: true,
    });
    expect(bornText('1961-12-18', '2020-12-18', today).today).toBeUndefined();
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
    const sorted = sortWorks(cards, 'recent', []).map((c) => c.item);
    expect(sorted.slice(0, 3).map((w) => w.tmdb)).toEqual([603, 28, 604]);
    const rest = sorted.slice(3).map((w) => w.year);
    expect(rest).toEqual([...rest].sort().reverse());
    expect(rest[0]).toBe('2020');
  });
  it('new: by year, the newest first', () => {
    expect(sortWorks(cards, 'year', []).map((c) => c.item.year)).toEqual([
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
    const years = sortWorks([...cards.slice(1), ahead], 'year', []);
    expect(years[0]).toBe(ahead);
  });
  it('best: minor works go after all the others, by score too; new: where their year is', () => {
    const minor = ['movie:603', 'movie:28'];
    const ids = sortWorks(cards, 'recent', minor).map((c) => c.item.id);
    expect(ids[0]).toBe('movie:604');
    expect(ids.slice(-2)).toEqual(minor);
    expect(sortWorks(cards, 'year', minor)).toEqual(
      sortWorks(cards, 'year', []),
    );
  });
  it('leaves the list it was given alone', () => {
    const before = cards.map((c) => c.item.id);
    sortWorks(cards, 'recent', []);
    expect(cards.map((c) => c.item.id)).toEqual(before);
  });
});

describe('isCameo', () => {
  it('up to ten episodes, fewer than a tenth of the series', () => {
    expect(isCameo(3, 234)).toBe(true);
    expect(isCameo(10, 234)).toBe(true);
    expect(isCameo(4, 36)).toBe(false);
    expect(isCameo(10, 51)).toBe(false);
  });
  it('one or two episodes, unless they are half of a short series', () => {
    expect(isCameo(1, 8)).toBe(true);
    expect(isCameo(2, 5)).toBe(true);
    expect(isCameo(2, 2)).toBe(false);
    expect(isCameo(2, 4)).toBe(false);
  });
  it('the length of the series is unknown, as before the premiere: a role', () => {
    expect(isCameo(1, 0)).toBe(false);
    expect(isCameo(3, 0)).toBe(false);
  });
  it('a film with no credit', () => {
    expect(isCameo(0, 0)).toBe(true);
  });
});

describe('filmography', () => {
  const work = (n: number, kind: Kind, more: Partial<Facts> = {}): Card => {
    const media = kind === 'series' ? 'tv' : 'movie';
    const item = {
      ...{ id: `${media}:${n}`, tmdb: n, media, kind, title: `${n}` },
      ...{ orig: '', year: '2000', poster: '' },
    } as Item;
    const card = toCard(item, null);
    return { ...card, rating: 7, facts: { ...card.facts, ...more } };
  };
  const films = Array.from({ length: 9 }, (_, i) =>
    work(i + 1, 'film', { genres: [i < 2 ? 'Comedy' : 'Drama'] }),
  );
  const mixed = [...films, work(10, 'series', { genres: ['Drama'] })];

  it('offers only the types the person has, «Всё» first, with their numbers', () => {
    const { kinds, counts } = filmography(mixed, {}, []);
    expect(kinds).toEqual(['all', 'film', 'series']);
    expect(counts).toMatchObject({ all: 10, film: 9, series: 1 });
  });
  it('a type and its filters narrow the works', () => {
    const { cards, counts } = filmography(
      mixed,
      { kind: 'film', tone: 'light' },
      [],
    );
    expect(cards.map((c) => c.item.tmdb)).toEqual([1, 2]);
    expect(counts).toMatchObject({ all: 10, film: 2 });
  });
  it("one type only: no types to choose from, and the filters are that type's", () => {
    const list = [...films, work(11, 'film', { year: 1980 })];
    const { kinds, groups, cards } = filmography(list, { year: 'old' }, []);
    expect(kinds).toEqual([]);
    expect(groups.map((g) => g.key)).toContain('year');
    expect(cards.map((c) => c.item.tmdb)).toEqual([11]);
  });
  it('a type the person has no works of: everything is shown', () => {
    const shown = filmography(mixed, { kind: 'cartoon' }, []);
    expect(shown.kind).toBe('all');
    expect(shown.cards).toHaveLength(10);
  });
  it('a work without a year says so instead of an empty line', () => {
    const bare = {
      ...mixed[0]!,
      item: { ...mixed[0]!.item, year: '' },
      line: '',
    };
    const lines = (list: readonly Card[]) =>
      filmography(list, {}, []).cards.map((c) => c.line);
    expect(lines([bare])).toEqual(['Пока без даты']);
    expect(lines([{ ...bare, line: '2 ч' }])).toEqual(['2 ч']);
    // Прежняя карточка — прежний объект: сетка её не рисует заново.
    expect(filmography([bare], {}, []).cards[0]).toBe(
      filmography([bare], {}, []).cards[0],
    );
  });
  it('fewer than ten works: neither types nor filters, whatever the address says', () => {
    const few = mixed.slice(1);
    const search = { kind: 'film', tone: 'light' } as const;
    const { kinds, groups, cards } = filmography(few, search, []);
    expect([kinds, groups]).toEqual([[], []]);
    expect(cards).toHaveLength(9);
  });
});
