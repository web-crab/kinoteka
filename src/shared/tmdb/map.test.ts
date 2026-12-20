import { describe, expect, it } from 'vitest';
import movie603 from '../../backend/fixtures/tmdb/movie-603.json';
import search from '../../backend/fixtures/tmdb/search.json';
import {
  endedOf,
  fmtRuntime,
  isActing,
  searchItems,
  searchPeople,
  toItem,
} from './map';

describe('search', () => {
  it('keeps films and series only, in TMDB order', () => {
    expect(searchItems(search).map((i) => i.id)).toEqual([
      'movie:603',
      'movie:604',
      'movie:55931',
      'movie:13',
      'tv:1399',
      'tv:94605',
    ]);
  });

  it('keeps people apart, in TMDB order, with what they are known for', () => {
    expect(searchPeople(search)).toEqual([
      {
        id: 6384,
        name: 'Киану Ривз',
        photo: '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
        sub: 'Актёр',
      },
      { id: 9340, name: 'Лана Вачовски', photo: '', sub: 'Режиссёр' },
      { id: 9339, name: 'Лилли Вачовски', photo: '', sub: 'Режиссёр' },
    ]);
  });

  it('names the department in Russian, an actress as one, an unknown one not at all', () => {
    const person = (known_for_department?: string, gender?: number) =>
      searchPeople({
        results: [
          {
            id: 1,
            media_type: 'person',
            name: 'Имя',
            known_for_department,
            gender,
          },
        ],
      })[0]?.sub;
    expect(person('Acting', 1)).toBe('Актриса');
    expect(person('Acting', 0)).toBe('Актёр');
    expect(person('Writing')).toBe('Сценарист');
    expect(person('Production')).toBe('Продюсер');
    expect(person('Sound')).toBe('Композитор');
    expect(person('Camera')).toBe('Оператор');
    expect(person('Editing')).toBe('Монтажёр');
    expect(person('Lighting')).toBe('');
    expect(person()).toBe('');
  });

  it('turns a TMDB result into a catalog item', () => {
    expect(toItem(search.results[0]!)).toEqual({
      id: 'movie:603',
      tmdb: 603,
      media: 'movie',
      kind: 'film',
      title: 'Матрица',
      orig: 'The Matrix',
      year: '1999',
      poster: '/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
      overview:
        'Хакер Нео узнаёт, что привычный мир — симуляция, созданная машинами.',
    });
    expect(toItem(search.results[2]!)).toMatchObject({
      kind: 'cartoon',
      poster: '',
    });
    expect(toItem(search.results[5]!).kind).toBe('animseries');
  });

  it('takes the kind from genres when there are no genre_ids', () => {
    expect(
      toItem({ ...movie603, genres: [{ id: 16, name: 'мультфильм' }] }, 'movie')
        .kind,
    ).toBe('cartoon');
  });
});

describe('runtime', () => {
  it('formats runtime', () => {
    expect(fmtRuntime(120)).toBe('2 ч 0 мин');
    expect(fmtRuntime(136)).toBe('2 ч 16 мин');
    expect(fmtRuntime(45)).toBe('45 мин');
    expect(fmtRuntime(0)).toBe('');
    expect(fmtRuntime(null)).toBe('');
  });
});

describe('self appearances', () => {
  it('drops «Self», «Himself», «Сам себя» but keeps a role like «Саманта»', () => {
    const credit = (id: number, character: string) => ({
      id,
      media_type: 'movie',
      title: `Фильм ${id}`,
      character,
    });
    const kept = [
      credit(1, 'Саманта'),
      credit(2, 'Self (archive footage)'),
      credit(3, 'Сам себя'),
      credit(4, 'Himself - Host'),
      credit(5, 'Selfridge'),
    ].filter(isActing);
    expect(kept.map((c) => c.id)).toEqual([1, 5]);
  });

  it('drops talk shows and news', () => {
    const show = { id: 1, media_type: 'tv', name: 'Шоу', genre_ids: [10767] };
    expect(isActing(show)).toBe(false);
  });
});

/** TMDB's own score, in its raw answers; the site never reads it. */
const TMDB_SCORE = { vote_average: 7.06, vote_count: 11050, popularity: 92.5 };

describe('no TMDB score', () => {
  it('a list result goes without its score', () => {
    const item = toItem({ id: 1, ...TMDB_SCORE }, 'movie');
    expect(item).not.toHaveProperty('rating');
    expect(item).not.toHaveProperty('popularity');
  });
});

describe("a series' state for its window", () => {
  it('an ended or cancelled series: the year of its last episode', () => {
    const ended = {
      id: 1399,
      origin_country: ['US'],
      first_air_date: '2011-04-17',
      last_air_date: '2019-05-19',
    };
    expect(endedOf({ ...ended, status: 'Ended' })).toBe('2019');
    expect(endedOf({ ...ended, status: 'Canceled' })).toBe('2019');
  });

  it('a running series: ended is null; an unknown state leaves it out', () => {
    for (const status of [
      'Returning Series',
      'In Production',
      'Planned',
      'Pilot',
    ]) {
      expect(endedOf({ id: 1, status })).toBeNull();
    }
    expect(endedOf({ id: 1 })).toBeUndefined();
  });
});
