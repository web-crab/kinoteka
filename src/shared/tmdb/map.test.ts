import { describe, expect, it } from 'vitest';
import movie603 from '../../backend/fixtures/tmdb/movie-603.json';
import search from '../../backend/fixtures/tmdb/search.json';
import {
  briefOf,
  fmtRuntime,
  isActing,
  ratingOf,
  searchItems,
  searchPeople,
  toItem,
  topItems,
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

describe('the top', () => {
  const title = (id: number, score: number, votes: number) => ({
    id,
    title: `T${id}`,
    genre_ids: [],
    vote_average: score,
    vote_count: votes,
  });

  it('ranks by the weighted score, as IMDb does: few votes pull a score to the mean of all', () => {
    // 8.9 from 600 votes (a new series of fans), 8.7 from 7500 (a classic), 8.0 from 900,
    // 7.0 from 20 000; the mean of the four is 8.15.
    const byScore = {
      results: [title(1, 8.9, 600), title(2, 8.7, 7500), title(4, 8, 900)],
    };
    const byVotes = { results: [title(3, 7, 20000), title(2, 8.7, 7500)] };
    const items = topItems([byScore, byVotes], 'tv', 1500);
    // (7500·8.7 + 1500·8.15) / 9000 = 8.61 > (600·8.9 + 1500·8.15) / 2100 = 8.36.
    expect(items.map((i) => i.id)).toEqual(['tv:2', 'tv:1', 'tv:4', 'tv:3']);
    expect(items[0]).toMatchObject({ tmdb: 2, media: 'tv', title: 'T2' });
  });

  it('with the same votes, by the score; each title once, 250 at most', () => {
    const page = (ids: number[]) => ({
      results: ids.map((id) => title(id, 9 - id / 1000, 1000)),
    });
    const items = topItems([page([3, 1]), page([2, 3])], 'movie', 3000);
    expect(items.map((i) => i.tmdb)).toEqual([1, 2, 3]);
    const many = Array.from({ length: 20 }, (_, p) =>
      page(Array.from({ length: 20 }, (_, i) => p * 20 + i + 1)),
    );
    expect(topItems(many, 'movie', 3000)).toHaveLength(250);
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

describe('TMDB rating', () => {
  it('is the user score to one decimal, none while fewer than 10 people voted', () => {
    expect(ratingOf({ vote_average: 8.217, vote_count: 26450 })).toBe(8.2);
    expect(ratingOf({ vote_average: 7.06, vote_count: 10 })).toBe(7.1);
    expect(ratingOf({ vote_average: 10, vote_count: 9 })).toBeNull();
    expect(ratingOf({ vote_average: 0, vote_count: 500 })).toBeNull();
    expect(ratingOf({})).toBeNull();
  });

  it('a list result carries its rating; one without votes has none', () => {
    expect(
      toItem({ id: 1, vote_average: 7.06, vote_count: 11050 }, 'movie'),
    ).toMatchObject({ rating: 7.1 });
    expect(toItem({ id: 1 }, 'movie')).not.toHaveProperty('rating');
  });
});

describe('title brief for a card', () => {
  it('a film: its score and the first country of origin', () => {
    expect(
      briefOf(
        {
          id: 157336,
          vote_average: 8.46,
          vote_count: 37200,
          origin_country: ['GB', 'US'],
          production_countries: [{ iso_3166_1: 'US' }],
        },
        'movie',
      ),
    ).toEqual({ rating: 8.5, country: 'GB' });
  });

  it('without a country of origin, the first production country', () => {
    expect(
      briefOf({ id: 1, production_countries: [{ iso_3166_1: 'FR' }] }, 'movie'),
    ).toEqual({ rating: null, country: 'FR' });
    expect(briefOf({ id: 1 }, 'movie')).toEqual({ rating: null, country: '' });
  });

  it('the IMDb id: a film in imdb_id, a series in external_ids; none, none', () => {
    expect(briefOf({ id: 603, imdb_id: 'tt0133093' }, 'movie')).toEqual({
      rating: null,
      country: '',
      imdb: 'tt0133093',
    });
    expect(
      briefOf({ id: 1399, external_ids: { imdb_id: 'tt0944947' } }, 'tv'),
    ).toMatchObject({ imdb: 'tt0944947' });
    expect(briefOf({ id: 1, imdb_id: null }, 'movie')).not.toHaveProperty(
      'imdb',
    );
    expect(briefOf({ id: 1, imdb_id: '' }, 'movie')).not.toHaveProperty('imdb');
    expect(briefOf({ id: 1, external_ids: {} }, 'tv')).not.toHaveProperty(
      'imdb',
    );
  });

  it('two genres; a series also its seasons and episodes', () => {
    const genres = [
      { id: 10765, name: 'НФ и фэнтези' },
      { id: 18, name: 'драма' },
      { id: 10759, name: 'боевик и приключения' },
    ];
    expect(
      briefOf(
        { id: 1399, genres, number_of_seasons: 8, number_of_episodes: 73 },
        'tv',
      ),
    ).toEqual({
      rating: null,
      country: '',
      genres: ['НФ и фэнтези', 'драма'],
      seasons: 8,
      episodes: 73,
    });
    expect(
      briefOf(
        { id: 603, genres: genres.slice(1), number_of_seasons: 2 },
        'movie',
      ),
    ).toEqual({
      rating: null,
      country: '',
      genres: ['драма', 'боевик и приключения'],
    });
    expect(briefOf({ id: 1, genres: [] }, 'movie')).not.toHaveProperty(
      'genres',
    );
  });

  it('«мультфильм» is not a genre on a card; a film keeps its runtime', () => {
    expect(
      briefOf(
        {
          id: 129,
          runtime: 125,
          genres: [
            { id: 16, name: 'мультфильм' },
            { id: 10751, name: 'семейный' },
            { id: 14, name: 'фэнтези' },
          ],
        },
        'movie',
      ),
    ).toEqual({
      rating: null,
      country: '',
      genres: ['семейный', 'фэнтези'],
      runtime: 125,
    });
    expect(
      briefOf({ id: 2, genres: [{ id: 16, name: 'Мультфильм' }] }, 'tv'),
    ).not.toHaveProperty('genres');
    expect(briefOf({ id: 3, runtime: 50 }, 'tv')).not.toHaveProperty('runtime');
  });

  it('an ended or cancelled series: the year of its last episode', () => {
    const ended = {
      id: 1399,
      origin_country: ['US'],
      first_air_date: '2011-04-17',
      last_air_date: '2019-05-19',
    };
    expect(briefOf({ ...ended, status: 'Ended' }, 'tv')).toEqual({
      rating: null,
      country: 'US',
      ended: '2019',
    });
    expect(briefOf({ ...ended, status: 'Canceled' }, 'tv')).toMatchObject({
      ended: '2019',
    });
  });

  it('a running series: ended is null; an unknown state leaves it out', () => {
    for (const status of [
      'Returning Series',
      'In Production',
      'Planned',
      'Pilot',
    ]) {
      expect(briefOf({ id: 1, status }, 'tv')).toMatchObject({ ended: null });
    }
    expect(briefOf({ id: 1 }, 'tv')).not.toHaveProperty('ended');
  });
});
