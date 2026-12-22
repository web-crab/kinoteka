import { describe, expect, it } from 'vitest';
import collectionFixture from '../../backend/fixtures/tmdb/collection-2344.json';
import movieFixture from '../../backend/fixtures/tmdb/movie-603.json';
import tvFixture from '../../backend/fixtures/tmdb/tv-1399.json';
import type { TmdbCollection, TmdbDetails } from './types';
import { ageOf, mapCollection, mapTitleWindow } from './window';

const movie = (): TmdbDetails => structuredClone(movieFixture);
const tv = (): TmdbDetails => structuredClone(tvFixture);

describe('mapTitleWindow', () => {
  it('a film: countries, age, crew and collection', () => {
    const w = mapTitleWindow(movie(), 'movie');
    expect(w.item).toMatchObject({ id: 'movie:603', title: 'Матрица' });
    expect(w.countries).toBe('США, Австралия');
    expect(w.episode).toBe('');
    expect(w.age).toBe('18+');
    expect(w.imdb).toBe('tt0133093');
    expect(w.backdrop).toBe('/icmmSD4vTTDKOq2vvdulafOGw93.jpg');
    expect(w.crew).toEqual([
      {
        id: 9340,
        name: 'Лана Вачовски',
        photo: '/4nE4ttPQBuw1virOz0LYT08c1Vm.jpg',
        sub: '',
      },
      {
        id: 9339,
        name: 'Лилли Вачовски',
        photo: '/rCScAjSpeKA19BLNR07MqNNeeTT.jpg',
        sub: '',
      },
    ]);
    expect(w.crewRole).toBe('Режиссёр');
    expect(w.cast).toHaveLength(14);
    expect(w.cast[0]).toMatchObject({ name: 'Киану Ривз', sub: 'Нео' });
    expect(w.collection).toEqual({ id: 2344, name: 'Матрица (Коллекция)' });
    // Years, length, genres and the score are the card's, from the IMDb memory.
    for (const key of ['rating', 'facts', 'genres', 'runtime', 'seasons']) {
      expect(w).not.toHaveProperty(key);
    }
  });

  it('a series: countries, episode time, creators', () => {
    const w = mapTitleWindow(tv(), 'tv');
    expect(w.countries).toBe('США');
    expect(w.episode).toBe('серия ≈ 1 ч');
    expect(w.age).toBe('18+');
    expect(w.crewRole).toBe('Создатель');
    expect(w.crew.map((p) => p.name)).toEqual(['Дэвид Бениофф', 'Д. Б. Уайсс']);
    expect(w.imdb).toBe('tt0944947');
    expect(w.collection).toBeNull();
    expect(w.backdrop).toBe('');
  });

  it('no more than three countries, in Russian', () => {
    const raw = movie();
    raw.production_countries = ['US', 'AU', 'GB', 'DE'].map((c) => ({
      iso_3166_1: c,
    }));
    expect(mapTitleWindow(raw, 'movie').countries).toBe(
      'США, Австралия, Британия',
    );
  });

  it('similar keeps every title once, recommendations first', () => {
    const raw = movie();
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: 1000 + i,
      media_type: 'movie',
      title: `Фильм ${i}`,
    }));
    raw.recommendations = { results: [many[0]!, many[1]!] };
    raw.similar = { results: many };
    const ids = mapTitleWindow(raw, 'movie').similar.map((i) => i.tmdb);
    expect(ids).toHaveLength(30);
    expect(new Set(ids).size).toBe(30);
    expect(ids.slice(0, 3)).toEqual([1000, 1001, 1002]);
  });

  it('episode time under or over an hour', () => {
    const raw = tv();
    raw.episode_run_time = [50];
    expect(mapTitleWindow(raw, 'tv').episode).toBe('серия ≈ 50 мин');
    raw.episode_run_time = [70];
    expect(mapTitleWindow(raw, 'tv').episode).toBe('серия ≈ 1 ч 10 мин');
  });

  it('without the usual episode time: the length of the last episode, else of the next', () => {
    const raw = tv();
    raw.episode_run_time = [];
    raw.last_episode_to_air = { runtime: 52 };
    raw.next_episode_to_air = { runtime: 58 };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('серия ≈ 52 мин');
    raw.last_episode_to_air = { runtime: null };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('серия ≈ 58 мин');
    raw.last_episode_to_air = null;
    raw.next_episode_to_air = null;
    expect(mapTitleWindow(raw, 'tv').episode).toBe('');
  });

  it('the usual episode time wins over the last episode', () => {
    const raw = tv();
    raw.episode_run_time = [45];
    raw.last_episode_to_air = { runtime: 80 };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('серия ≈ 45 мин');
  });

  it('stills: the frames without a language, in TMDB order, not the one behind the header', () => {
    const film = mapTitleWindow(movie(), 'movie');
    expect(film.stills).toHaveLength(19);
    expect(film.stills.slice(0, 3)).toEqual([
      '/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg',
      '/lrtSb1skJayPydZk0OSMAKjBOVe.jpg',
      '/ncEsesgOJDNrTUED89hYbA117wo.jpg',
    ]);
    expect(film.stills).not.toContain(film.backdrop);
    expect(film.stills).not.toContain('/text-ru.jpg');
    expect(film.stills).not.toContain('/text-en.jpg');
    const series = mapTitleWindow(tv(), 'tv');
    expect(series.stills).toHaveLength(20);
    expect(series.stills[0]).toBe('/zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg');
  });

  it('logo: the Russian one, else the English, else one without a language; a picture, not a drawing; none without', () => {
    const logos = (
      list: { file_path: string; iso_639_1?: string | null }[],
    ) => {
      const raw = movie();
      raw.images = { ...raw.images, logos: list };
      return mapTitleWindow(raw, 'movie').logo;
    };
    expect(
      logos([
        { file_path: '/en.png', iso_639_1: 'en' },
        { file_path: '/ru.svg', iso_639_1: 'ru' },
        { file_path: '/ru.png', iso_639_1: 'ru' },
        { file_path: '/ru2.png', iso_639_1: 'ru' },
      ]),
    ).toBe('/ru.png');
    expect(
      logos([
        { file_path: '/none.png', iso_639_1: null },
        { file_path: '/de.png', iso_639_1: 'de' },
        { file_path: '/en.png', iso_639_1: 'en' },
      ]),
    ).toBe('/en.png');
    expect(
      logos([
        { file_path: '/de.png', iso_639_1: 'de' },
        { file_path: '/none.png' },
      ]),
    ).toBe('/none.png');
    expect(logos([{ file_path: '/de.png', iso_639_1: 'de' }])).toBe('');
    expect(logos([])).toBe('');
    // The fixtures: a film with a Russian logo, a series with an English one alone.
    expect(mapTitleWindow(movie(), 'movie').logo).toBe('/logo-603-ru.png');
    expect(mapTitleWindow(tv(), 'tv').logo).toBe('/logo-1399-en.png');
  });

  it('stills: no more than 20; none without images', () => {
    const raw = movie();
    raw.backdrop_path = null;
    raw.images = {
      backdrops: Array.from({ length: 30 }, (_, i) => ({
        file_path: `/${i}.jpg`,
        iso_639_1: null,
      })),
    };
    expect(mapTitleWindow(raw, 'movie').stills).toEqual(
      Array.from({ length: 20 }, (_, i) => `/${i}.jpg`),
    );
    delete raw.images;
    expect(mapTitleWindow(raw, 'movie').stills).toEqual([]);
  });
});

describe('ageOf', () => {
  const film = (marks: Record<string, string>) =>
    ({
      id: 1,
      release_dates: {
        results: Object.entries(marks).map(([iso, c]) => ({
          iso_3166_1: iso,
          release_dates: [{ certification: c }],
        })),
      },
    }) as TmdbDetails;
  const series = (marks: Record<string, string>) =>
    ({
      id: 1,
      content_ratings: {
        results: Object.entries(marks).map(([iso, rating]) => ({
          iso_3166_1: iso,
          rating,
        })),
      },
    }) as TmdbDetails;

  it('takes the Russian mark first', () => {
    expect(ageOf(film({ US: 'R', RU: '16+' }), 'movie')).toBe('16+');
    expect(ageOf(series({ US: 'TV-MA', RU: '12+' }), 'tv')).toBe('12+');
  });

  it('translates an American mark', () => {
    const films: Record<string, string> = {
      G: '0+',
      PG: '6+',
      'PG-13': '12+',
      R: '18+',
      'NC-17': '18+',
    };
    for (const [us, ru] of Object.entries(films)) {
      expect(ageOf(film({ US: us }), 'movie')).toBe(ru);
    }
    const shows: Record<string, string> = {
      'TV-Y': '0+',
      'TV-G': '0+',
      'TV-Y7': '6+',
      'TV-PG': '6+',
      'TV-14': '16+',
      'TV-MA': '18+',
    };
    for (const [us, ru] of Object.entries(shows)) {
      expect(ageOf(series({ US: us }), 'tv')).toBe(ru);
    }
  });

  it('an empty Russian mark gives way to the American one; none at all is empty', () => {
    expect(ageOf(film({ RU: '', US: 'PG-13' }), 'movie')).toBe('12+');
    expect(ageOf(film({ FR: '12' }), 'movie')).toBe('');
    expect(ageOf({ id: 1 }, 'tv')).toBe('');
  });
});

it('mapCollection sorts the parts by date', () => {
  const parts = mapCollection(
    structuredClone(collectionFixture) as TmdbCollection,
  );
  expect(parts.map((p) => p.id)).toEqual([
    'movie:603',
    'movie:604',
    'movie:605',
    'movie:624860',
  ]);
});
