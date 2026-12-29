import { describe, expect, it } from 'vitest';
import type { TmdbDetails } from '../tmdb/types.ts';
import { type Dates, FRESH, addDays, datesOf, newsOf } from './news.ts';

const TODAY = '2026-12-25';

const raw = (fields: Partial<TmdbDetails>): TmdbDetails => ({
  id: 1,
  ...fields,
});

const episode = (fields: {
  season_number?: number;
  episode_number?: number;
  air_date?: string | null;
  episode_type?: string;
}) => ({
  season_number: 3,
  episode_number: 5,
  air_date: '2026-12-23',
  episode_type: 'standard',
  ...fields,
});

const releases = (
  ...countries: { type: number; day: string }[][]
): TmdbDetails['release_dates'] => ({
  results: countries.map((dates, i) => ({
    iso_3166_1: ['US', 'RU'][i] ?? 'FR',
    release_dates: dates.map(({ type, day }) => ({
      type,
      release_date: `${day}T00:00:00.000Z`,
    })),
  })),
});

describe('addDays', () => {
  it('counts calendar days across months and years', () => {
    expect(addDays('2026-12-25', 60)).toBe('2027-02-23');
    expect(addDays('2026-12-25', -FRESH)).toBe('2026-10-26');
  });
});

describe('datesOf', () => {
  it('takes the last and next episodes of a series', () => {
    expect(
      datesOf(
        'tv',
        raw({
          last_episode_to_air: episode({}),
          next_episode_to_air: episode({
            episode_number: 6,
            air_date: '2026-12-28',
          }),
          status: 'Returning Series',
        }),
      ),
    ).toEqual({
      last: { season: 3, episode: 5, day: '2026-12-23' },
      next: { season: 3, episode: 6, day: '2026-12-28' },
      status: 'Returning Series',
    });
  });

  it('marks a finale', () => {
    const dates = datesOf(
      'tv',
      raw({ last_episode_to_air: episode({ episode_type: 'finale' }) }),
    );
    expect(dates.last?.finale).toBe(true);
  });

  it('skips an episode without a day and a special', () => {
    expect(
      datesOf('tv', raw({ last_episode_to_air: episode({ air_date: null }) }))
        .last,
    ).toBeUndefined();
    expect(
      datesOf('tv', raw({ next_episode_to_air: episode({ season_number: 0 }) }))
        .next,
    ).toBeUndefined();
  });

  it('lists seasons without the specials', () => {
    expect(
      datesOf(
        'tv',
        raw({
          seasons: [
            { season_number: 0, air_date: '2023-01-01' },
            { season_number: 1, air_date: '2024-01-01' },
            { season_number: 4, air_date: null },
          ],
        }),
      ).seasons,
    ).toEqual([
      { n: 1, day: '2024-01-01' },
      { n: 4, day: null },
    ]);
  });

  it('takes the earliest cinema and digital dates of all countries', () => {
    const dates = datesOf(
      'movie',
      raw({
        release_date: '2026-09-01',
        release_dates: releases(
          [
            { type: 1, day: '2026-09-01' },
            { type: 3, day: '2026-12-17' },
            { type: 4, day: '2027-02-10' },
          ],
          [
            { type: 2, day: '2026-12-10' },
            { type: 4, day: '2027-02-03' },
          ],
        ),
      }),
    );
    expect(dates).toEqual({ cinema: '2026-12-10', digital: '2027-02-03' });
  });

  it('falls back to release_date without release_dates', () => {
    expect(datesOf('movie', raw({ release_date: '2027-10-01' }))).toEqual({
      cinema: '2027-10-01',
    });
    expect(datesOf('movie', raw({ release_date: '' }))).toEqual({});
  });

  it('takes a disc or TV date of a film that never was in cinemas', () => {
    expect(
      datesOf(
        'movie',
        raw({
          release_date: '2019-01-01',
          release_dates: releases([
            { type: 6, day: '2020-03-01' },
            { type: 5, day: '2020-02-01' },
          ]),
        }),
      ),
    ).toEqual({ cinema: '2020-02-01' });
  });

  it('keeps the date of a film with a premiere only apart from a cinema date', () => {
    expect(
      datesOf(
        'movie',
        raw({
          release_date: '2019-05-01',
          release_dates: releases([{ type: 1, day: '2019-04-01' }]),
        }),
      ),
    ).toEqual({ premiere: '2019-05-01' });
    expect(
      datesOf(
        'movie',
        raw({ release_dates: releases([{ type: 1, day: '2019-04-01' }]) }),
      ),
    ).toEqual({});
  });

  it('takes the latest trailer and skips teasers', () => {
    const video = (type: string, published_at: string) => ({
      key: published_at,
      type,
      published_at: `${published_at}T12:00:00.000Z`,
    });
    expect(
      datesOf(
        'tv',
        raw({
          videos: {
            results: [
              video('Trailer', '2026-12-01'),
              video('Trailer', '2026-12-20'),
              video('Teaser', '2026-12-24'),
            ],
          },
        }),
      ).trailer,
    ).toBe('2026-12-20');
  });
});

describe('newsOf', () => {
  const series = (dates: Dates) => newsOf('tv', dates, TODAY);
  const movie = (dates: Dates) => newsOf('movie', dates, TODAY);
  const last = { season: 3, episode: 5, day: '2026-12-23' };

  it('tells the last and the next episode', () => {
    expect(
      series({ last, next: { season: 3, episode: 6, day: '2026-12-28' } }),
    ).toEqual({
      now: { kind: 'episode', season: 3, episode: 5, day: '2026-12-23' },
      next: { kind: 'episode', season: 3, episode: 6, day: '2026-12-28' },
    });
  });

  it('tells a finale and a season start apart', () => {
    expect(series({ last: { ...last, finale: true } }).now?.kind).toBe(
      'finale',
    );
    expect(series({ last: { ...last, episode: 1 } }).now?.kind).toBe('season');
  });

  it('keeps the start of the season under its later episodes', () => {
    const seasons = [
      { n: 2, day: '2025-11-01' },
      { n: 3, day: '2026-11-25' },
    ];
    expect(series({ last, seasons }).season).toEqual({
      kind: 'season',
      season: 3,
      day: '2026-11-25',
    });
    expect(
      series({ last: { ...last, finale: true }, seasons }).season?.kind,
    ).toBe('finale');
    // Сезон начался давно, а серии ещё идут: новость о нём кончилась.
    expect(
      series({ last, seasons: [{ n: 3, day: '2026-10-01' }] }).season,
    ).toBeUndefined();
    // День сезона прошёл, а серий в TMDB нет: он не начался.
    expect(
      series({ last, seasons: [{ n: 4, day: '2026-12-01' }] }).season,
    ).toBeUndefined();
  });

  it('calls the first episode ahead a season', () => {
    expect(
      series({
        last,
        next: { season: 4, episode: 1, day: '2027-01-14' },
        seasons: [{ n: 4, day: '2027-01-14' }],
      }).next,
    ).toEqual({ kind: 'season', season: 4, day: '2027-01-14' });
  });

  it('forgets what is older than FRESH days', () => {
    expect(series({ last: { ...last, day: '2026-10-01' } })).toEqual({});
    expect(series({ last, trailer: '2026-10-01' }).now?.kind).toBe('episode');
    expect(series({ last: { ...last, day: '2026-10-26' } }).now).toBeDefined();
    expect(movie({ cinema: '2026-01-01', trailer: '2026-10-01' })).toEqual({});
  });

  it('takes a dated season ahead', () => {
    expect(
      series({ last, seasons: [{ n: 4, day: '2027-01-14' }] }).next,
    ).toEqual({ kind: 'season', season: 4, day: '2027-01-14' });
  });

  it('keeps an undated season for later, until TMDB removes it', () => {
    expect(series({ last, seasons: [{ n: 4, day: null }] }).later).toEqual({
      kind: 'season',
      season: 4,
    });
    const removed = series({ last, seasons: [{ n: 3, day: '2026-11-01' }] });
    expect(removed.later).toBeUndefined();
    expect(removed.now?.day).toBe('2026-12-23');
  });

  it('ignores a season whose day has passed without episodes', () => {
    const news = series({ last, seasons: [{ n: 4, day: '2026-12-01' }] });
    expect(news.next).toBeUndefined();
    expect(news.later).toBeUndefined();
  });

  it('knows an unreleased series', () => {
    expect(series({})).toEqual({ unreleased: true });
    expect(series({ seasons: [{ n: 1, day: null }] })).toEqual({
      unreleased: true,
      later: { kind: 'season', season: 1 },
    });
  });

  it('does not call a series unreleased when a special hides its last episode', () => {
    expect(series({ seasons: [{ n: 1, day: '2020-01-01' }] })).toEqual({});
  });

  it('tells the season that began though a special hides its episodes', () => {
    const began = { kind: 'season', season: 2, day: '2026-12-10' };
    expect(
      series({
        seasons: [
          { n: 1, day: '2020-01-01' },
          { n: 2, day: '2026-12-10' },
        ],
      }),
    ).toEqual({ now: began, season: began });
  });

  it('waits for the cinema date of a film', () => {
    expect(movie({ cinema: '2027-10-01' })).toEqual({
      unreleased: true,
      next: { kind: 'cinema', day: '2027-10-01' },
    });
  });

  it('tells a film in cinemas and its digital date', () => {
    expect(movie({ cinema: '2026-12-17', digital: '2027-02-03' })).toEqual({
      now: { kind: 'cinema', day: '2026-12-17' },
      next: { kind: 'digital', day: '2027-02-03' },
    });
    expect(
      movie({ cinema: '2026-12-17', digital: '2026-12-22' }).now?.kind,
    ).toBe('digital');
    expect(
      movie({ cinema: '2026-12-22', digital: '2026-12-22' }).now?.kind,
    ).toBe('digital');
  });

  it('keeps a film without dates for later', () => {
    expect(movie({})).toEqual({ unreleased: true, later: { kind: 'film' } });
  });

  it('does not take a festival premiere for the release, until a year has passed', () => {
    expect(movie({ premiere: '2026-09-01' })).toEqual({
      unreleased: true,
      later: { kind: 'film' },
    });
    expect(movie({ premiere: '2026-09-01', status: 'Released' })).toEqual({
      unreleased: true,
      later: { kind: 'film' },
      status: 'Released',
    });
    expect(movie({ premiere: '2027-01-20' })).toEqual({
      unreleased: true,
      next: { kind: 'cinema', day: '2027-01-20' },
    });
    expect(movie({ premiere: '2019-05-01' })).toEqual({});
    expect(movie({ premiere: '2026-09-01', digital: '2026-12-20' })).toEqual({
      now: { kind: 'digital', day: '2026-12-20' },
    });
  });

  it('takes the status for the release of a title TMDB has no dates of', () => {
    expect(movie({ status: 'Released' })).toEqual({ status: 'Released' });
    expect(movie({ status: 'Post Production' }).unreleased).toBe(true);
    for (const status of ['Ended', 'Canceled']) {
      expect(series({ status, seasons: [{ n: 1, day: null }] })).toEqual({
        status,
      });
    }
    expect(
      series({ status: 'Returning Series', seasons: [{ n: 1, day: null }] })
        .unreleased,
    ).toBe(true);
  });

  it('shows a trailer only when nothing newer is out', () => {
    expect(movie({ trailer: '2026-12-20' }).now).toEqual({
      kind: 'trailer',
      day: '2026-12-20',
    });
    expect(series({ last, trailer: '2026-12-20' }).now?.kind).toBe('episode');
    expect(series({ last, trailer: '2026-12-23' }).now?.kind).toBe('episode');
    expect(series({ last, trailer: '2026-12-24' }).now?.kind).toBe('trailer');
  });

  it('does not let a trailer hide the episode while the season runs', () => {
    const next = { season: 3, episode: 6, day: '2026-12-28' };
    expect(series({ last, next, trailer: '2026-12-24' }).now?.kind).toBe(
      'episode',
    );
    expect(
      series({
        last,
        next: { season: 4, episode: 1, day: '2027-01-14' },
        trailer: '2026-12-24',
      }).now?.kind,
    ).toBe('trailer');
  });

  it('counts an episode of stale data as out once its day has passed', () => {
    const next = { season: 3, episode: 6, day: '2026-12-24' };
    expect(series({ last, next })).toEqual({
      now: { kind: 'episode', season: 3, episode: 6, day: '2026-12-24' },
    });
    expect(series({ last, next: { ...next, finale: true } }).now?.kind).toBe(
      'finale',
    );
    expect(
      series({ last, next: { ...next, day: last.day } }).now?.episode,
    ).toBe(6);
    expect(
      series({ last, next: { ...next, day: '2026-10-01' } }).now?.day,
    ).toBe('2026-12-23');
  });

  it('knows that a passed premiere released the series', () => {
    expect(
      series({
        next: { season: 1, episode: 1, day: '2026-12-24' },
        seasons: [{ n: 1, day: null }],
      }),
    ).toEqual({
      now: { kind: 'season', season: 1, episode: 1, day: '2026-12-24' },
      season: { kind: 'season', season: 1, episode: 1, day: '2026-12-24' },
    });
  });

  it('keeps an episode of today ahead', () => {
    const news = series({
      last,
      next: { season: 3, episode: 6, day: TODAY },
    });
    expect(news.next?.day).toBe(TODAY);
    expect(news.now?.day).toBe('2026-12-23');
  });

  it('counts a film released today as out', () => {
    expect(movie({ cinema: TODAY })).toEqual({
      now: { kind: 'cinema', day: TODAY },
    });
    expect(movie({ cinema: '2026-12-01', digital: TODAY })).toEqual({
      now: { kind: 'digital', day: TODAY },
    });
  });

  it('passes the status through', () => {
    expect(series({ last, status: 'Canceled' }).status).toBe('Canceled');
  });
});
