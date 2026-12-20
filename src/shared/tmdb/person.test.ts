import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import { toCard } from '../domain/card';
import { bornText, mapPersonWindow, sortWorks } from './person';
import type { TmdbPerson } from './types';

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

describe('mapPersonWindow', () => {
  it('Laurence Fishburne', () => {
    const p = mapPersonWindow(raw());
    expect(p).toMatchObject({
      id: 2975,
      name: 'Лоренс Фишбёрн',
      orig: 'Laurence Fishburne',
      birthday: '1961-07-30',
      deathday: '',
      place: 'Augusta, Georgia, USA',
      imdb: 'nm0000401',
    });
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Актёр', 6],
      ['Режиссёр', 1],
    ]);
    expect(p.tabs[0]!.works[0]).toMatchObject({
      id: 'movie:603',
      title: 'Матрица',
    });
    expect(p.known['movie:15765']!.poster).toBe(
      '/ekCZaoknkwamSpXonOHitGQhHwa.jpg',
    );
    expect(p.known['tv:98624']!.title).toBe('#FreeRayshawn');
  });

  it('without dates, a place or other names: empty strings', () => {
    const r = raw();
    delete r.birthday;
    r.place_of_birth = null;
    delete r.also_known_as;
    delete r.external_ids;
    expect(mapPersonWindow(r)).toMatchObject({
      birthday: '',
      deathday: '',
      place: '',
      orig: '',
      imdb: null,
    });
  });

  it('an actress tab is «Актриса»', () => {
    const r = raw();
    r.gender = 1;
    expect(mapPersonWindow(r).tabs[0]!.name).toBe('Актриса');
  });

  it('talk shows and «Self» are not roles', () => {
    const r = raw();
    const cast = r.combined_credits!.cast!;
    cast.push(
      { ...cast[5]!, id: 1, character: 'Self', genre_ids: [35] },
      { ...cast[5]!, id: 2, character: 'Гость', genre_ids: [10767] },
    );
    expect(mapPersonWindow(r).tabs[0]!.works).toHaveLength(6);
  });

  it('a work repeats once in a tab; the known profession comes first', () => {
    const r = raw();
    const crew = r.combined_credits!.crew!;
    crew.push({ ...crew[1]! });
    r.known_for_department = 'Directing';
    const p = mapPersonWindow(r);
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Режиссёр', 1],
      ['Актёр', 6],
    ]);
  });

  it('a work in a tab is the one in known: the window holds each work once', () => {
    const p = mapPersonWindow(raw());
    const works = p.tabs.flatMap((t) => t.works);
    expect(works.length).toBeGreaterThan(0);
    for (const w of works) expect(w).toBe(p.known[w.id]);
  });

  it('only the actor, the director and the writer: no other crew work', () => {
    const r = raw();
    const crew = r.combined_credits!.crew!;
    const job = (department: string, job: string, id: number) => ({
      ...crew[1]!,
      id,
      department,
      job,
    });
    crew.push(
      job('Directing', 'Assistant Director', 11),
      job('Sound', 'Original Music Composer', 12),
      job('Camera', 'Director of Photography', 13),
      job('Writing', 'Screenplay', 14),
      job('Writing', 'Novel', 15),
    );
    const p = mapPersonWindow(r);
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Актёр', 6],
      ['Сценарист', 2],
      ['Режиссёр', 1],
    ]);
  });

  it('the Latin name that matches the name, not the longest', () => {
    const r = raw();
    r.also_known_as = ['Ларри Фишбёрн', 'Laurence John Fishburne III'];
    expect(mapPersonWindow(r).orig).toBe('Laurence John Fishburne III');
    r.also_known_as = ['Ларри Фишбёрн'];
    expect(mapPersonWindow(r).orig).toBe('');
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
