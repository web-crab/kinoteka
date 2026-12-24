import { describe, expect, it } from 'vitest';
import type { TmdbSeason } from './types';
import { movieWriters, seasonWriters } from './writers';

describe('movieWriters', () => {
  /** [who, job] in TMDB's order → [who, role]. */
  const of = (...crew: [string, string][]) => {
    const ids = [...new Set(crew.map(([name]) => name))];
    return movieWriters(
      crew.map(([name, job]) => ({ id: ids.indexOf(name) + 1, name, job })),
    ).map((p) => [p.name, p.role]);
  };

  it('who wrote the script, each once, then the author of the book', () => {
    expect(
      of(
        ['Кинг', 'Novel'],
        ['Кубрик', 'Screenplay'],
        ['Кубрик', 'Writer'],
        ['Джонсон', 'Screenplay'],
      ),
    ).toEqual([
      ['Кубрик', 'Сценарист'],
      ['Джонсон', 'Сценарист'],
      ['Кинг', 'Автор книги'],
    ]);
  });

  it('an author who wrote the script is not repeated', () => {
    expect(of(['А', 'Book'], ['А', 'Screenplay'])).toEqual([
      ['А', 'Сценарист'],
    ]);
  });

  it('a story counts only without a script; characters and comics never', () => {
    expect(of(['А', 'Story'], ['Б', 'Screenplay'])).toEqual([
      ['Б', 'Сценарист'],
    ]);
    expect(of(['А', 'Story'])).toEqual([['А', 'Сценарист']]);
    expect(of(['А', 'Characters'], ['Б', 'Comic Book'])).toEqual([]);
  });

  it('more than four: the directors, then who has the story too, at most four', () => {
    const crowd = ['А', 'Б', 'В', 'Г', 'Д'].map((name): [string, string] => [
      name,
      'Screenplay',
    ]);
    expect(of(...crowd)).toEqual([]);
    expect(of(...crowd, ['Б', 'Story'], ['Д', 'Director'])).toEqual([
      ['Д', 'Сценарист'],
      ['Б', 'Сценарист'],
    ]);
    expect(
      of(...crowd, ...crowd.map(([n]): [string, string] => [n, 'Story'])),
    ).toHaveLength(4);
  });

  it('a crowd of stories or of authors is nobody', () => {
    const five = ['А', 'Б', 'В', 'Г', 'Д'];
    expect(of(...five.map((n): [string, string] => [n, 'Story']))).toEqual([]);
    expect(of(...five.map((n): [string, string] => [n, 'Novel']))).toEqual([]);
  });
});

describe('seasonWriters', () => {
  const TODAY = '2026-12-24';
  const season = (
    aired: number,
    coming: number,
    crew: [string, Record<string, number>][],
  ): TmdbSeason => {
    const ids = [...new Set(crew.map(([name]) => name))];
    return {
      episodes: [
        ...Array.from({ length: aired }, () => ({ air_date: '2026-12-01' })),
        ...Array.from({ length: coming }, () => ({ air_date: '2027-01-01' })),
      ],
      aggregate_credits: {
        crew: crew.map(([name, jobs]) => ({
          id: ids.indexOf(name) + 1,
          name,
          jobs: Object.entries(jobs).map(([job, episode_count]) => ({
            job,
            episode_count,
          })),
        })),
      },
    };
  };
  const of = (raw: TmdbSeason) =>
    seasonWriters(raw, TODAY).map((p) => [p.name, p.role]);

  it('who wrote at least half of the aired episodes, the most first; the author last', () => {
    expect(
      of(
        season(4, 6, [
          ['Автор', { Novel: 4 }],
          ['Мало', { Writer: 1 }],
          ['Половина', { Writer: 2 }],
          ['Все', { Teleplay: 4 }],
        ]),
      ),
    ).toEqual([
      ['Все', 'Сценарист'],
      ['Половина', 'Сценарист'],
      ['Автор', 'Автор книги'],
    ]);
  });

  it('a person listed twice is counted together', () => {
    expect(
      of(
        season(4, 0, [
          ['А', { Writer: 1 }],
          ['А', { Screenplay: 1 }],
        ]),
      ),
    ).toEqual([['А', 'Сценарист']]);
  });

  it('the head writer of an anime counts, but the same episodes not twice', () => {
    expect(
      of(
        season(12, 0, [
          ['Главный', { 'Series Composition': 12 }],
          ['Серии', { 'Series Composition': 3, Screenplay: 3 }],
        ]),
      ),
    ).toEqual([['Главный', 'Сценарист']]);
  });

  it('a season not yet begun counts by all its episodes; one without episodes has nobody', () => {
    expect(of(season(0, 4, [['А', { Writer: 2 }]]))).toEqual([
      ['А', 'Сценарист'],
    ]);
    expect(of(season(0, 0, [['А', { Writer: 2 }]]))).toEqual([]);
    expect(of({})).toEqual([]);
  });

  it('more than four are nobody', () => {
    const five = ['А', 'Б', 'В', 'Г', 'Д'];
    expect(
      of(
        season(
          2,
          0,
          five.map((n) => [n, { Writer: 2 }]),
        ),
      ),
    ).toEqual([]);
  });
});
