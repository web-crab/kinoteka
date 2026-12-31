import { describe, expect, it } from 'vitest';
import movie603 from '../../backend/fixtures/tmdb/movie-603.json';
import search from '../../backend/fixtures/tmdb/search.json';
import { isActing, searchResults, sexOf, toItem, roleOf } from './map';

const searchItems = (r: Parameters<typeof searchResults>[0]) =>
  searchResults(r).items;
const searchPeople = (r: Parameters<typeof searchResults>[0]) =>
  searchResults(r).people;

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

  it('what TMDB repeats on the next page stands once, in its first place', () => {
    const all = searchResults(search);
    expect(searchResults(search, search)).toEqual(all);
  });

  it('keeps people apart, in TMDB order, with what they are known for', () => {
    expect(searchPeople(search)).toEqual([
      {
        id: 6384,
        name: 'Киану Ривз',
        photo: '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
        sex: 'man',
        sub: 'Актёр',
      },
      {
        id: 9340,
        name: 'Лана Вачовски',
        photo: '',
        sex: 'woman',
        sub: 'Режиссёр',
      },
      {
        id: 9339,
        name: 'Лилли Вачовски',
        photo: '',
        sex: 'woman',
        sub: 'Режиссёр',
      },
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

  it('knows a woman and a man; no gender or a non-binary person is neither', () => {
    expect([1, 2, 3, 0, undefined].map(sexOf)).toEqual([
      'woman',
      'man',
      undefined,
      undefined,
      undefined,
    ]);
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

/** Своя оценка TMDB в его сырых ответах; сайт её не читает. */
const TMDB_SCORE = { vote_average: 7.06, vote_count: 11050, popularity: 92.5 };

describe('no TMDB score', () => {
  it('a list result goes without its score', () => {
    const item = toItem({ id: 1, ...TMDB_SCORE }, 'movie');
    expect(item).not.toHaveProperty('rating');
    expect(item).not.toHaveProperty('popularity');
  });
});

it.each([
  ['Woody (voice)', 'Woody'],
  ['Woody (Voice) / Narrator (voice, uncredited)', 'Woody / Narrator'],
  ['孙悟空（配音）', '孙悟空'],
  ['Simba (young) (singing voice)', 'Simba'],
  ['Various (uncredited', 'Various'],
  ['(voices)', ''],
  [undefined, ''],
])('the role %s: without the brackets', (character, role) => {
  expect(roleOf(character)).toBe(role);
});
