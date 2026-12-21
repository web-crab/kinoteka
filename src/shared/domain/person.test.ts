import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import { mapPersonWindow } from '../tmdb/person';
import type { TmdbPerson } from '../tmdb/types';
import { toCard } from './card';
import type { Item, Status } from './types';
import { bornText, knownFor, sortWorks, unseenWorks } from './person';

const raw = () => structuredClone(fishburne) as TmdbPerson;
const today = new Date('2026-12-18T12:00:00');

describe('bornText', () => {
  it('the date with the age', () => {
    expect(bornText('1961-07-30', '', today)).toBe('30 июля 1961, 65 лет');
  });
  it('a birthday not yet come this year: a year younger', () => {
    expect(bornText('1964-12-31', '', today)).toBe('31 декабря 1964, 61 год');
    expect(bornText('2004-12-18', '', today)).toBe('18 декабря 2004, 22 года');
  });
  it('a person who died: both dates and the age at death', () => {
    expect(bornText('1931-02-08', '2020-03-05', today)).toBe(
      '8 февраля 1931 — 5 марта 2020, умер в 89 лет',
    );
  });
  it('a woman who died before her birthday that year', () => {
    expect(bornText('1930-12-20', '2020-03-05', today, true)).toBe(
      '20 декабря 1930 — 5 марта 2020, умерла в 89 лет',
    );
    expect(bornText('1999-03-06', '2020-03-05', today, true)).toBe(
      '6 марта 1999 — 5 марта 2020, умерла в 20 лет',
    );
  });
  it('the death without the birthday', () => {
    expect(bornText('', '2020-03-05', today)).toBe('умер 5 марта 2020');
    expect(bornText('', '2020-03-05', today, true)).toBe('умерла 5 марта 2020');
  });
  it('no date: nothing', () => {
    expect(bornText('', '', today)).toBe('');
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
    const sorted = sortWorks(cards, 'best').map((c) => c.item);
    expect(sorted.slice(0, 3).map((w) => w.tmdb)).toEqual([603, 28, 604]);
    const rest = sorted.slice(3).map((w) => w.year);
    expect(rest).toEqual([...rest].sort().reverse());
    expect(rest[0]).toBe('2020');
  });
  it('new: by year, the newest first', () => {
    expect(sortWorks(cards, 'new').map((c) => c.item.year)).toEqual([
      '2020',
      '2003',
      '1999',
      '1997',
      '1993',
      '1979',
    ]);
  });
  it('leaves the list it was given alone', () => {
    const before = cards.map((c) => c.item.id);
    sortWorks(cards, 'best');
    expect(cards.map((c) => c.item.id)).toEqual(before);
  });
  it('a work carries no TMDB popularity', () => {
    expect(works[0]).not.toHaveProperty('popularity');
  });
});

const work = (id: number, rating: number | null, status?: Status | null) => ({
  ...toCard(
    {
      id: `movie:${id}`,
      tmdb: id,
      media: 'movie',
      kind: 'film',
      title: `Film ${id}`,
      orig: '',
      year: '2000',
      poster: '',
    } satisfies Item,
    null,
  ),
  rating,
  status,
});
const tmdbIds = (cards: readonly { item: Item }[]) =>
  cards.map((c) => c.item.tmdb);

describe('knownFor', () => {
  it("the three works IMDb scores best, TMDB's order on a tie; a work without a score is not named", () => {
    const works = [
      work(1, 7),
      work(2, null),
      work(3, 8.5),
      work(4, 8.5),
      work(5, 9),
    ];
    expect(tmdbIds(knownFor(works))).toEqual([5, 3, 4]);
    expect(knownFor([work(2, null)])).toEqual([]);
  });
});

describe('unseenWorks', () => {
  it('not in the catalog or kept for later, the best first, without the open title', () => {
    const works = [
      work(1, 9.5, null),
      work(2, 9, 'liked'),
      work(3, 8, 'later'),
      work(4, 8.5, null),
      work(5, 7, 'dropped'),
      work(6, null, null),
    ];
    expect(tmdbIds(unseenWorks(works, 'movie:1'))).toEqual([4, 3, 6]);
    expect(tmdbIds(unseenWorks(works, 'movie:1', 2))).toEqual([4, 3]);
  });
});
