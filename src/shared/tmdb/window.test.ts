import { describe, expect, it } from 'vitest';
import collectionFixture from '../../backend/fixtures/tmdb/collection-2344.json';
import movieFixture from '../../backend/fixtures/tmdb/movie-603.json';
import tvFixture from '../../backend/fixtures/tmdb/tv-1399.json';
import type { TmdbCollection, TmdbDetails, TmdbSeason } from './types';
import season1 from '../../backend/fixtures/tmdb/tv-1399-season-1.json';
import season8 from '../../backend/fixtures/tmdb/tv-1399-season-8.json';
import {
  ageOf,
  mapCollection,
  mapSeasonWindow,
  cutSeason,
  cutWindow,
  mapTitleWindow,
  withSeason,
} from './window';

const movie = (): TmdbDetails => structuredClone(movieFixture);
const tv = (): TmdbDetails => structuredClone(tvFixture);

describe('mapTitleWindow', () => {
  it("a series keeps the dates «what's next» is counted from", () => {
    const w = mapTitleWindow(tv(), 'tv');
    expect(w.dates.status).toBe('Ended');
    expect(w.dates.seasons).toHaveLength(8);
    expect(w.dates.seasons?.[7]).toEqual({ n: 8, day: '2019-04-17' });
    expect(w.dates.last).toMatchObject({ season: 8, day: '2019-05-19' });
  });

  it('a film keeps its cinema and digital days from the release dates', () => {
    const raw = movie();
    raw.release_dates = {
      results: [
        {
          iso_3166_1: 'US',
          release_dates: [
            { type: 3, release_date: '2027-01-14T00:00:00.000Z' },
            { type: 4, release_date: '2027-03-01T00:00:00.000Z' },
          ],
        },
      ],
    };
    expect(mapTitleWindow(raw, 'movie').dates).toMatchObject({
      cinema: '2027-01-14',
      digital: '2027-03-01',
    });
  });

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
        sub: 'Режиссёр, сценарист',
      },
      {
        id: 9339,
        name: 'Лилли Вачовски',
        photo: '/rCScAjSpeKA19BLNR07MqNNeeTT.jpg',
        sub: 'Режиссёр, сценарист',
      },
    ]);
    expect(w.cast).toHaveLength(14);
    expect(w.cast[0]).toMatchObject({ name: 'Киану Ривз', sub: 'Нео' });
    expect(w.collection).toEqual({ id: 2344, name: 'Матрица (Коллекция)' });
    // Годы, длительность, жанры и оценка — у карточки, из памяти IMDb (и число сезонов:
    // `seasons` здесь — их постеры).
    for (const key of ['rating', 'facts', 'genres', 'runtime']) {
      expect(w).not.toHaveProperty(key);
    }
  });

  it('a series: countries, episode time, creators', () => {
    const w = mapTitleWindow(tv(), 'tv');
    expect(w.countries).toBe('США');
    expect(w.episode).toBe('по 1 ч');
    expect(w.age).toBe('18+');
    expect(w.crew.map((p) => [p.name, p.sub])).toEqual([
      ['Дэвид Бениофф', 'Создатель'],
      ['Д. Б. Уайсс', 'Создатель'],
    ]);
    expect(w.imdb).toBe('tt0944947');
    expect(w.collection).toBeNull();
    expect(w.backdrop).toBe('');
  });

  /** Создатели в окне: имя и роли под ним. */
  const makers = (
    raw: TmdbDetails,
    media: 'movie' | 'tv',
    season?: TmdbSeason,
  ) =>
    mapTitleWindow(
      raw,
      media,
      season && mapSeasonWindow(season).writers,
    ).crew.map((p) => [p.name, p.sub]);
  const did = (id: number, name: string, job: string) => ({ id, name, job });

  it('the cast and the makers carry their sex: a picture in place of a photo goes by it', () => {
    const raw = movie();
    raw.credits = {
      cast: [
        { id: 1, name: 'Актриса', gender: 1 },
        { id: 2, name: 'Кто-то', gender: 0 },
      ],
      crew: [
        { id: 3, name: 'Режиссёр', gender: 2, job: 'Director' },
        { id: 4, name: 'Сценарист', gender: 1, job: 'Writer' },
      ],
    };
    const w = mapTitleWindow(raw, 'movie');
    expect(w.cast.map((p) => p.sex)).toEqual(['woman', undefined]);
    expect(w.crew.map((p) => p.sex)).toEqual(['man', 'woman']);
  });

  it('the makers of a film: the directors, then who wrote the script, each once', () => {
    const raw = movie();
    raw.credits = {
      crew: [
        did(3, 'Сценарист', 'Screenplay'),
        did(2, 'Оба', 'Writer'),
        did(1, 'Режиссёр', 'Director'),
        did(2, 'Оба', 'Director'),
        did(2, 'Оба', 'Screenplay'),
      ],
    };
    expect(makers(raw, 'movie')).toEqual([
      ['Режиссёр', 'Режиссёр'],
      ['Оба', 'Режиссёр, сценарист'],
      ['Сценарист', 'Сценарист'],
    ]);
  });

  it('the author of the book comes last', () => {
    const raw = movie();
    raw.credits = {
      crew: [
        did(3, 'Роулинг', 'Novel'),
        did(2, 'Сценарист', 'Screenplay'),
        did(1, 'Режиссёр', 'Director'),
      ],
    };
    expect(makers(raw, 'movie')).toEqual([
      ['Режиссёр', 'Режиссёр'],
      ['Сценарист', 'Сценарист'],
      ['Роулинг', 'Автор книги'],
    ]);
  });

  it('who directed it is not named the author of the book too', () => {
    const raw = movie();
    raw.credits = {
      crew: [did(1, 'Кинг', 'Novel'), did(1, 'Кинг', 'Director')],
    };
    expect(makers(raw, 'movie')).toEqual([['Кинг', 'Режиссёр']]);
  });

  it('a series: its creators, named so only without another role, the directors, then the writers of the season', () => {
    const raw = tv();
    // Титры сериала называют мало сценаристов: они в титрах сезона.
    raw.credits = {
      crew: [did(7, 'Режиссёр', 'Director'), did(8, 'Не отсюда', 'Writer')],
    };
    const season = {
      episodes: [{ air_date: '2019-04-14' }],
      aggregate_credits: {
        crew: [
          [9, 'Сценарист', 'Teleplay'] as const,
          [raw.created_by![0]!.id, 'Дэвид Бениофф', 'Writer'] as const,
          [10, 'Мартин', 'Novel'] as const,
        ].map(([id, name, job]) => ({
          id,
          name,
          jobs: [{ job, episode_count: 1 }],
        })),
      },
    };
    expect(makers(raw, 'tv', season)).toEqual([
      ['Дэвид Бениофф', 'Сценарист'],
      ['Д. Б. Уайсс', 'Создатель'],
      ['Режиссёр', 'Режиссёр'],
      ['Сценарист', 'Сценарист'],
      ['Мартин', 'Автор книги'],
    ]);
  });

  it('an anime names its chief director', () => {
    const raw = tv();
    raw.created_by = [];
    raw.credits = { crew: [did(1, 'Главный режиссёр', 'Series Director')] };
    expect(makers(raw, 'tv')).toEqual([['Главный режиссёр', 'Режиссёр']]);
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

  it("recommendations stay in TMDB's order", () => {
    const raw = movie();
    raw.recommendations = {
      results: [2, 1, 3].map((id) => ({ id, title: `Фильм ${id}` })),
    };
    const { recommendations } = mapTitleWindow(raw, 'movie');
    expect(recommendations.map((r) => r.item.id)).toEqual([
      'movie:2',
      'movie:1',
      'movie:3',
    ]);
  });

  it('episode time under or over an hour', () => {
    const raw = tv();
    raw.episode_run_time = [50];
    expect(mapTitleWindow(raw, 'tv').episode).toBe('по 50 мин');
    raw.episode_run_time = [70];
    expect(mapTitleWindow(raw, 'tv').episode).toBe('по 1 ч 10 мин');
  });

  it('without the usual episode time: the length of the last episode, else of the next', () => {
    const raw = tv();
    raw.episode_run_time = [];
    raw.last_episode_to_air = { runtime: 52 };
    raw.next_episode_to_air = { runtime: 58 };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('по 52 мин');
    raw.last_episode_to_air = { runtime: null };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('по 58 мин');
    raw.last_episode_to_air = null;
    raw.next_episode_to_air = null;
    expect(mapTitleWindow(raw, 'tv').episode).toBe('');
  });

  it('the usual episode time wins over the last episode', () => {
    const raw = tv();
    raw.episode_run_time = [45];
    raw.last_episode_to_air = { runtime: 80 };
    expect(mapTitleWindow(raw, 'tv').episode).toBe('по 45 мин');
  });

  it('stills: the frames in TMDB order, not the one behind the header', () => {
    const film = mapTitleWindow(movie(), 'movie');
    expect(film.stills).toHaveLength(19);
    expect(film.stills.slice(0, 3)).toEqual([
      '/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg',
      '/lrtSb1skJayPydZk0OSMAKjBOVe.jpg',
      '/ncEsesgOJDNrTUED89hYbA117wo.jpg',
    ]);
    expect(film.stills).not.toContain(film.backdrop);
    const series = mapTitleWindow(tv(), 'tv');
    expect(series.stills).toHaveLength(20);
    expect(series.stills[0]).toBe('/zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg');
  });

  it('stills: no more than 20; none without images', () => {
    const raw = movie();
    raw.backdrop_path = null;
    raw.images = {
      backdrops: Array.from({ length: 30 }, (_, i) => ({
        file_path: `/${i}.jpg`,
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
  expect(parts.map((p) => p.item.id)).toEqual([
    'movie:603',
    'movie:604',
    'movie:605',
    'movie:624860',
  ]);
});

describe('the plot, the trailer and the schedule', () => {
  it('the plot as TMDB gives it; none without it', () => {
    expect(mapTitleWindow(movie(), 'movie').overview).toMatch(/^Хакер Нео/);
    expect(
      mapTitleWindow({ ...movie(), overview: undefined }, 'movie').overview,
    ).toBe('');
  });

  it('the trailer: on YouTube, a trailer before a teaser, in Russian before English, official first', () => {
    const video = (key: string, more: object = {}) => ({
      key,
      site: 'YouTube',
      type: 'Trailer',
      iso_639_1: 'en',
      official: true,
      ...more,
    });
    const of = (results: object[]) =>
      mapTitleWindow(
        { ...movie(), videos: { results } } as TmdbDetails,
        'movie',
      ).trailer;
    expect(of([])).toBe('');
    expect(of([video('clip', { type: 'Clip' })])).toBe('');
    expect(of([video('vimeo', { site: 'Vimeo' })])).toBe('');
    expect(of([video('teaser', { type: 'Teaser' }), video('en')])).toBe('en');
    expect(of([video('en'), video('ru', { iso_639_1: 'ru' })])).toBe('ru');
    expect(
      of([
        video('ru-teaser', { type: 'Teaser', iso_639_1: 'ru' }),
        video('en'),
      ]),
    ).toBe('en');
    expect(of([video('fan', { official: false }), video('own')])).toBe('own');
    expect(mapTitleWindow(movie(), 'movie').trailer).toBe('vKQi3bBA1y8');
  });

  it('a series that still airs: the season of its next episode, the last and the next one dated', () => {
    const w = mapTitleWindow(
      {
        ...tv(),
        last_episode_to_air: {
          air_date: '2026-12-20',
          season_number: 3,
          episode_number: 4,
          name: 'Четвёртая',
        },
        next_episode_to_air: {
          air_date: '2026-12-27',
          season_number: 3,
          episode_number: 5,
          name: 'Пятая',
          episode_type: 'finale',
        },
      },
      'tv',
    );
    expect(w.season).toBe(3);
    expect(w.episodes).toEqual([
      { season: 3, episode: 4, date: '2026-12-20' },
      {
        season: 3,
        episode: 5,
        date: '2026-12-27',
        finale: true,
      },
    ]);
  });

  it('an ended series and a film have no schedule', () => {
    expect(mapTitleWindow(tv(), 'tv')).toMatchObject({
      season: null,
      episodes: [],
    });
    expect(mapTitleWindow(movie(), 'movie')).toMatchObject({
      season: null,
      episodes: [],
    });
  });

  it("a season's episodes: the dated ones, without their names", () => {
    expect(
      mapSeasonWindow({
        episodes: [
          {
            season_number: 3,
            episode_number: 5,
            name: 'Пятая',
            air_date: '2026-12-27',
          },
          {
            season_number: 3,
            episode_number: 6,
            name: 'Эпизод 6',
            air_date: '2027-01-03',
          },
          {
            season_number: 3,
            episode_number: 7,
            name: 'Episode 7',
            air_date: '2027-01-10',
            episode_type: 'finale',
          },
          { season_number: 3, episode_number: 8, name: '', air_date: null },
        ],
      }).episodes,
    ).toEqual([
      { season: 3, episode: 5, date: '2026-12-27' },
      { season: 3, episode: 6, date: '2027-01-03' },
      { season: 3, episode: 7, date: '2027-01-10', finale: true },
    ]);
  });
});

describe('the seasons of a series', () => {
  const tv = tvFixture as TmdbDetails;
  const season = (n: number, air_date: string | null = '2020-01-01') => ({
    season_number: n,
    air_date,
    episode_count: n === 3 ? 0 : 8,
    poster_path: null,
  });

  it('come in order, the specials left out', () => {
    const w = mapTitleWindow(tv, 'tv');
    expect(w.seasons.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(w.seasons[0]).toEqual({
      n: 1,
      year: 2011,
      episodes: 10,
      poster: '/uJf2z3T3SbaAElNnR8A6EaPPZHj.jpg',
    });
    expect(w.seasons[7]!.poster).toBeNull();
  });

  it('are none for a film', () => {
    expect(
      mapTitleWindow(movieFixture as TmdbDetails, 'movie').seasons,
    ).toEqual([]);
  });

  it('one season of TMDB is cut into the real ones; seasons of its own are not', () => {
    const merged = (...seasons: object[]) =>
      mapTitleWindow(
        {
          ...tv,
          seasons,
          next_episode_to_air: {
            season_number: 1,
            episode_number: 14,
            air_date: '2025-07-26',
          },
        } as TmdbDetails,
        'tv',
      );
    const whole = merged(season(0), { ...season(1), episode_count: 23 });
    const cuts = [[12, '2025-07-19']] as const;
    const w = cutWindow(whole, cuts);
    expect(w.seasons).toEqual([
      { n: 1, year: 2020, episodes: 12, poster: null },
      { n: 2, year: 2025, episodes: 11, poster: null },
    ]);
    expect(w.season).toBe(2);
    expect(w.episodes.at(-1)).toMatchObject({ season: 2, episode: 2 });
    expect(w.dates.next).toMatchObject({ season: 2, episode: 2 });
    const own = merged(season(1), season(2));
    expect(cutWindow(own, cuts)).toBe(own);
  });

  it('a part of the season has its own episodes, the plot belongs to the first, the people to the series', () => {
    const answer = {
      n: 1,
      overview: 'О первом',
      cast: [{ id: 1, name: 'Общий', photo: '', sex: undefined, sub: '' }],
      writers: [],
      episodes: [12, 13].map((episode) => ({
        season: 1,
        episode,
        date: '2025-07-19',
      })),
    };
    expect(cutSeason(answer, [[12, '2025-07-19']], 2)).toMatchObject({
      n: 2,
      overview: '',
      cast: [],
      episodes: [{ season: 2, episode: 1 }],
    });
  });

  it('a season with no day yet has no year', () => {
    const ahead = { ...tv, seasons: [season(2), season(1), season(3, null)] };
    const { seasons } = mapTitleWindow(ahead, 'tv');
    expect(seasons.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(seasons[2]).toEqual({ n: 3, year: null, episodes: 0, poster: null });
  });
});

describe('a chosen season', () => {
  it('gives its plot and all its regulars, the character under the name', () => {
    const w = mapSeasonWindow(season1);
    expect(w.overview).toMatch(/^Нед Старк/);
    expect(w.cast).toHaveLength(19);
    expect(w.cast[2]).toEqual({
      id: 48,
      name: 'Шон Бин',
      photo: '/kTjiABk3TJ3yI0Cto5RsvyT6V3o.jpg',
      sub: 'Eddard Stark',
    });
  });

  it('an empty answer is no plot, no cast and no writers', () => {
    const none = { overview: '', cast: [], writers: [], episodes: [] };
    expect(mapSeasonWindow({})).toEqual(none);
    expect(mapSeasonWindow({ overview: '  ', credits: {} })).toEqual(none);
  });

  it('without a Russian description the season takes the English one', () => {
    const translations = {
      translations: [
        { iso_639_1: 'de', data: { overview: 'Der Winter naht.' } },
        { iso_639_1: 'en', data: { overview: '' } },
        { iso_639_1: 'en', data: { overview: ' Winter is coming. ' } },
      ],
    };
    expect(mapSeasonWindow({ overview: ' ', translations }).overview).toBe(
      'Winter is coming.',
    );
    expect(
      mapSeasonWindow({ overview: 'Зима близко.', translations }).overview,
    ).toBe('Зима близко.');
  });

  it('gives its writers: who wrote half of its episodes, the author of the book', () => {
    expect(
      mapSeasonWindow(season1).writers.map((w) => [w.name, w.roles]),
    ).toEqual([
      ['Сценарист первого сезона', ['Сценарист']],
      ['Джордж Р. Р. Мартин', ['Автор книги']],
    ]);
  });

  it("its writers stand among the makers in place of the series' own", () => {
    const series = mapTitleWindow(tv(), 'tv', mapSeasonWindow(season8).writers);
    expect(series.crew.map((p) => [p.name, p.sub])).toEqual([
      ['Дэвид Бениофф', 'Сценарист'],
      ['Д. Б. Уайсс', 'Сценарист'],
      ['Джордж Р. Р. Мартин', 'Автор книги'],
    ]);
    const { crew } = withSeason(series, mapSeasonWindow(season1));
    // Создатели сериала написали меньше половины этого сезона.
    expect(crew.map((p) => [p.name, p.sub])).toEqual([
      ['Дэвид Бениофф', 'Создатель'],
      ['Д. Б. Уайсс', 'Создатель'],
      ['Сценарист первого сезона', 'Сценарист'],
      ['Джордж Р. Р. Мартин', 'Автор книги'],
    ]);
  });

  it("what a season lacks stays the series': no season, an empty one", () => {
    const series = mapTitleWindow(tv(), 'tv', mapSeasonWindow(season8).writers);
    const own = {
      cast: series.cast,
      crew: series.crew,
    };
    expect(withSeason(series, null)).toEqual(own);
    expect(withSeason(series, mapSeasonWindow({}))).toEqual(own);
  });

  it("a season's cast stands in for the series' own", () => {
    const season = mapSeasonWindow(season1);
    const shown = withSeason(
      mapTitleWindow(tv(), 'tv', mapSeasonWindow(season8).writers),
      season,
    );
    expect(shown.cast).toBe(season.cast);
  });
});
