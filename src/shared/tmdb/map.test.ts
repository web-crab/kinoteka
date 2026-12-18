import { describe, expect, it } from 'vitest';
import movie603 from '../../backend/fixtures/tmdb/movie-603.json';
import person6384 from '../../backend/fixtures/tmdb/person-6384.json';
import person9340 from '../../backend/fixtures/tmdb/person-9340.json';
import search from '../../backend/fixtures/tmdb/search.json';
import tv1399 from '../../backend/fixtures/tmdb/tv-1399.json';
import {
  briefOf,
  fmtRuntime,
  mapPerson,
  mapTitleDetails,
  ratingOf,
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

describe('title details', () => {
  it('maps a film: directors, 15 actors, similar titles and the extra line', () => {
    const d = mapTitleDetails(movie603, 'movie');
    expect(d.people.label).toBe('Режиссёр');
    expect(d.people.list.map((p) => p.id)).toEqual([9340, 9339]);
    expect(d.cast).toHaveLength(15);
    expect(d.cast[0]).toEqual({
      id: 6384,
      name: 'Киану Ривз',
      photo: '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
      sub: 'Нео',
    });
    expect(d.similar.map((i) => i.id)).toEqual([
      'movie:604',
      'movie:605',
      'movie:280',
    ]);
    expect(d.extra).toBe('фантастика, боевик · 2 ч 16 мин');
    expect(d.rating).toBe(8.2);
    expect(d.item).toMatchObject({
      id: 'movie:603',
      kind: 'film',
      year: '1999',
      orig: 'The Matrix',
    });
  });

  it('maps a series: creators and seasons', () => {
    expect(mapTitleDetails(tv1399, 'tv')).toMatchObject({
      people: {
        label: 'Создатели',
        list: [
          {
            id: 9813,
            name: 'Дэвид Бениофф',
            photo: '/xvNN5huL0X8yJ7h3IZfGG4O2zBD.jpg',
            sub: '',
          },
          {
            id: 228068,
            name: 'Д. Б. Уайсс',
            photo: '/6Wt006TIQoDSSnl0YaKihfn3w7K.jpg',
            sub: '',
          },
        ],
      },
      extra: 'НФ и фэнтези, драма, боевик и приключения · 8 сез.',
      rating: 8.4,
      similar: [{ id: 'tv:1396', kind: 'series' }],
    });
  });

  it('copes with a bare answer without credits and lists', () => {
    expect(mapTitleDetails({ id: 1, title: 'Икс' }, 'movie')).toEqual({
      item: expect.objectContaining({ id: 'movie:1', title: 'Икс', year: '' }),
      people: { label: 'Режиссёр', list: [] },
      cast: [],
      similar: [],
      extra: '',
      rating: null,
    });
  });

  it('formats runtime', () => {
    expect(fmtRuntime(120)).toBe('2 ч 0 мин');
    expect(fmtRuntime(136)).toBe('2 ч 16 мин');
    expect(fmtRuntime(45)).toBe('45 мин');
    expect(fmtRuntime(0)).toBe('');
    expect(fmtRuntime(null)).toBe('');
  });
});

describe('person', () => {
  it('maps the birth line and the filmography', () => {
    const p = mapPerson(person6384);
    expect(p).toMatchObject({
      id: 6384,
      name: 'Киану Ривз',
      photo: '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
      born: '1964 г. р.',
      place: 'Бейрут, Ливан',
    });
    expect(p.acted.map((i) => i.id)).toEqual(['movie:604', 'movie:603']);
    expect(p.directed.map((i) => i.id)).toEqual(['movie:76203']);
  });

  it('keeps directing credits only, once each, newest first', () => {
    const p = mapPerson(person9340);
    expect(p.directed.map((i) => i.id)).toEqual(['movie:604', 'movie:603']);
    expect(p.acted).toEqual([]);
    expect(p).toMatchObject({ photo: '', bio: '' });
  });
});

describe('self appearances', () => {
  it('drops «Self», «Himself», «Сам себя» but keeps a role like «Саманта»', () => {
    const credit = (id: number, character: string) => ({
      id,
      media_type: 'movie',
      title: `Фильм ${id}`,
      release_date: '2000-01-01',
      character,
    });
    const p = mapPerson({
      id: 1,
      name: 'Икс',
      combined_credits: {
        cast: [
          credit(1, 'Саманта'),
          credit(2, 'Self (archive footage)'),
          credit(3, 'Сам себя'),
          credit(4, 'Himself - Host'),
          credit(5, 'Selfridge'),
        ],
        crew: [],
      },
    });
    expect(p.acted.map((i) => i.tmdb)).toEqual([1, 5]);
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
