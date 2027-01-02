import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/types.ts';
import type { Cut } from '../domain/cuts.ts';
import type { Dates, Ep, Later, News, Now } from './news.ts';
import {
  follows,
  hasNews,
  isNew,
  newsFor,
  startOf,
  waiting,
  withAnnounced,
} from './rule.ts';

const item = (fields: Partial<Item> = {}): Item => ({
  id: 'tv:1',
  tmdb: 1,
  media: 'tv',
  kind: 'series',
  title: 'Сериал',
  orig: 'Series',
  year: '2024',
  poster: '',
  status: 'liked',
  ...fields,
});
const film = (fields: Partial<Item> = {}) =>
  item({ id: 'movie:1', media: 'movie', kind: 'film', ...fields });

const out = (day: string): Now => ({ kind: 'episode', day });

describe('follows', () => {
  it('follows a series of the favourites by itself', () => {
    expect(follows(item(), false)).toBe(true);
    expect(follows(item({ kind: 'animseries' }), false)).toBe(true);
    expect(follows(item({ status: 'later' }), false)).toBe(false);
    expect(follows(film(), false)).toBe(false);
  });

  it('follows anything unreleased', () => {
    expect(follows(film({ status: 'later' }), true)).toBe(true);
    expect(follows(item({ status: 'later' }), true)).toBe(true);
  });

  it('follows a series of the watched, for its seasons, but not a film', () => {
    expect(follows(item({ status: 'watched' }), false)).toBe(true);
    expect(follows(film({ status: 'watched' }), false)).toBe(false);
  });

  it('leaves the dropped alone, even unreleased, until told to follow', () => {
    expect(follows(item({ status: 'dropped' }), false)).toBe(false);
    expect(follows(film({ status: 'dropped' }), true)).toBe(false);
    expect(follows(item({ status: 'dropped', follow: true }), false)).toBe(
      true,
    );
  });

  it('does not wait for what only has tags: it is in no list', () => {
    expect(follows(film({ status: undefined, tags: ['a'] }), true)).toBe(false);
  });

  it('obeys the word of the user', () => {
    expect(follows(item({ follow: false }), false)).toBe(false);
    expect(follows(item({ follow: false }), true)).toBe(false);
    expect(follows(film({ status: 'later', follow: true }), false)).toBe(true);
  });
});

describe('newsFor', () => {
  const season: Now = { kind: 'season', season: 4, day: '2026-12-14' };
  const airing: News = {
    now: { kind: 'episode', season: 4, episode: 2, day: '2026-12-21' },
    season,
    next: { kind: 'episode', season: 4, episode: 3, day: '2026-12-28' },
    status: 'Returning Series',
  };
  const watched = (fields: Partial<Item> = {}) =>
    item({ status: 'watched', updated: '2026-11-01T10:00:00.000Z', ...fields });

  it('tells a watched series of its seasons only', () => {
    expect(newsFor(watched(), airing)).toEqual({
      now: season,
      status: 'Returning Series',
    });
    const next = { kind: 'season', season: 5, day: '2027-01-14' } as const;
    expect(newsFor(watched(), { next })).toEqual({ next });
    expect(
      newsFor(watched(), { later: { kind: 'season', season: 5 } }),
    ).toEqual({});
  });

  it('forgets the season that was out when the series was marked watched', () => {
    const marked = watched({ updated: '2026-12-14T21:00:00.000Z' });
    expect(newsFor(marked, airing)?.now).toBeUndefined();
    const whole: Now = { kind: 'finale', season: 4, day: '2026-12-24' };
    expect(newsFor(marked, { now: whole, season: whole })?.now).toEqual(whole);
  });

  it('tells everything where the user said «follow» and in the other lists', () => {
    expect(newsFor(watched({ follow: true }), airing)).toBe(airing);
    expect(newsFor(item(), airing)).toBe(airing);
    expect(newsFor(watched(), undefined)).toBeUndefined();
  });
});

describe('isNew', () => {
  const news: News = { now: out('2026-12-23') };

  it('compares the day of the news with the seen one', () => {
    expect(isNew(item({ seen: '2026-12-23' }), news)).toBe(false);
    expect(isNew(item({ seen: '2026-12-18' }), news)).toBe(true);
    expect(
      isNew(
        item({ seen: '2026-12-18', updated: '2026-12-24T10:00:00.000Z' }),
        news,
      ),
    ).toBe(true);
  });

  it('counts from the day the record was touched without it', () => {
    expect(isNew(item({ updated: '2026-11-01T10:00:00.000Z' }), news)).toBe(
      true,
    );
    expect(isNew(item({ updated: '2026-12-24T10:00:00.000Z' }), news)).toBe(
      false,
    );
    expect(isNew(item({ added: '2026-12-24T10:00:00.000Z' }), news)).toBe(
      false,
    );
    expect(
      isNew(
        item({
          added: '2026-11-01T10:00:00.000Z',
          updated: '2026-12-24T10:00:00.000Z',
        }),
        news,
      ),
    ).toBe(false);
  });

  it('calls news of an old import new until it is seen', () => {
    expect(isNew(item(), news)).toBe(true);
    expect(isNew(item({ seen: '2026-12-23' }), news)).toBe(false);
  });

  it('knows nothing new without something out', () => {
    expect(isNew(item(), { later: { kind: 'season', season: 2 } })).toBe(false);
    expect(isNew(item(), undefined)).toBe(false);
  });
});

describe('hasNews', () => {
  it('needs something out, ahead or announced', () => {
    expect(hasNews({ now: out('2026-12-23') })).toBe(true);
    expect(hasNews({ next: { kind: 'cinema', day: '2027-01-01' } })).toBe(true);
    expect(hasNews({ later: { kind: 'film' } })).toBe(true);
    expect(hasNews({ unreleased: true, status: 'Planned' })).toBe(false);
    expect(hasNews(undefined)).toBe(false);
  });
});

describe('waiting', () => {
  const series = (n: number, fields: Partial<Item> = {}) =>
    item({ id: `tv:${n}`, tmdb: n, ...fields });
  const next = (day: string): News => ({
    next: { kind: 'episode', day },
  });
  const later: News = { later: { kind: 'season', season: 2 } };
  const ids = (items: Item[], titles: Record<string, News>) =>
    waiting(items, titles).map((w) => w.item.id);

  it('leaves out what is not followed and what has no news', () => {
    const items = [
      series(1, { status: 'later' }),
      series(2),
      series(3, { follow: false }),
      series(4),
    ];
    const titles = {
      'tv:1': later,
      'tv:3': later,
      'tv:4': { status: 'Ended' },
    };
    expect(ids(items, titles)).toEqual([]);
  });

  it('takes a watched series for a new season, not for an episode', () => {
    const watched = { status: 'watched', updated: '2026-11-01' } as const;
    const episode: Now = {
      kind: 'episode',
      season: 4,
      episode: 2,
      day: '2026-12-21',
    };
    const season: Now = { kind: 'season', season: 4, day: '2026-12-14' };
    const list = waiting([series(1, watched), series(2, watched)], {
      'tv:1': { now: episode },
      'tv:2': { now: episode, season },
    });
    expect(list).toEqual([
      {
        item: series(2, watched),
        news: { now: season },
        fresh: true,
        lead: true,
        out: true,
      },
    ]);
  });

  it('takes an unreleased record from any list', () => {
    expect(
      ids([film({ status: 'later' })], {
        'movie:1': { unreleased: true, later: { kind: 'film' } },
      }),
    ).toEqual(['movie:1']);
  });

  it('keeps an awaited record after its release', () => {
    const titles: Record<string, News> = {
      'movie:1': { now: out('2026-12-23'), waited: true },
    };
    expect(ids([film({ status: 'later' })], titles)).toEqual(['movie:1']);
    expect(ids([film({ status: 'later', follow: false })], titles)).toEqual([]);
  });

  it('puts the fresh first, then the rest that is out, the dated, the undated', () => {
    const items = [1, 2, 3, 4, 5, 6].map((n) =>
      series(n, { seen: '2026-12-10' }),
    );
    const titles: Record<string, News> = {
      'tv:1': later,
      'tv:2': next('2027-02-01'),
      'tv:3': { now: out('2026-12-20'), ...next('2027-03-01') },
      'tv:4': next('2027-01-01'),
      'tv:5': { now: out('2026-12-24') },
      'tv:6': { now: out('2026-12-01') },
    };
    expect(ids(items, titles)).toEqual([
      'tv:5',
      'tv:3',
      'tv:6',
      'tv:4',
      'tv:2',
      'tv:1',
    ]);
  });

  it('what is ahead goes by time, whoever named the date', () => {
    const said = (when: string): News => ({ later: { kind: 'sequel', when } });
    const titles: Record<string, News> = {
      'tv:1': later,
      'tv:2': said('2027'),
      'tv:3': next('2027-05-01'),
      'tv:4': said('2027-04'),
      'tv:5': said('2027-01-10'),
    };
    const items = [1, 2, 3, 4, 5].map((n) => series(n));
    expect(ids(items, titles)).toEqual([
      'tv:5',
      'tv:4',
      'tv:3',
      'tv:2',
      'tv:1',
    ]);
  });

  it('gives the news and whether it is new', () => {
    const record = series(1);
    const news: News = { now: out('2026-12-24') };
    expect(waiting([record], { 'tv:1': news })).toEqual([
      { item: record, news, fresh: true, lead: true, out: true },
    ]);
  });

  it('seen while the list is open: stays with what is out and says only that', () => {
    const seen = series(1, { seen: '2026-12-20' });
    const now = out('2026-12-20');
    const held = new Set(['tv:1']);
    const [kept] = waiting(
      [seen],
      { 'tv:1': { now, ...next('2027-01-05') } },
      held,
    );
    expect(kept).toMatchObject({ fresh: false, lead: true, out: true });
    expect(kept!.news).toEqual({ now });
    // Вышедшего больше нет — среди вышедшего ему не место.
    const [ahead] = waiting([seen], { 'tv:1': next('2027-01-05') }, held);
    expect(ahead).toMatchObject({ lead: false, out: false });
  });

  it('counts as out what is new or has nothing ahead', () => {
    const items = [1, 2, 3, 4].map((n) => series(n, { seen: '2026-12-10' }));
    const titles: Record<string, News> = {
      'tv:1': { now: out('2026-12-20'), ...next('2027-03-01') },
      'tv:2': { now: out('2026-12-01') },
      'tv:3': { now: out('2026-12-01'), ...next('2027-01-01') },
      'tv:4': { now: out('2026-12-01'), ...later },
    };
    expect(waiting(items, titles).map((w) => [w.item.id, w.out])).toEqual([
      ['tv:1', true],
      ['tv:2', true],
      ['tv:3', false],
      ['tv:4', false],
    ]);
  });
});

describe('withAnnounced', () => {
  const later = { kind: 'sequel', season: 4, when: '2027-10' } as const;
  const last = (season: number): Ep => ({
    season,
    episode: 12,
    day: '2026-12-20',
  });

  it('a date of TMDB wins, and so does TMDB when nothing else is said', () => {
    const dated: News = {
      next: { kind: 'season', season: 4, day: '2027-10-02' },
    };
    expect(withAnnounced(dated, later, last(3))).toBe(dated);
    const own: News = { later: { kind: 'season', season: 4 } };
    expect(withAnnounced(own, undefined, last(3))).toBe(own);
  });

  it('a season keeps its number only when it is the next one', () => {
    expect(withAnnounced({}, later, last(3)).later).toEqual({
      kind: 'season',
      season: 4,
      when: '2027-10',
    });
    expect(withAnnounced({}, later, last(5)).later).toEqual({
      kind: 'sequel',
      when: '2027-10',
    });
  });

  it('a season TMDB knows by its number keeps it and takes the date', () => {
    const own: News = { later: { kind: 'season', season: 3 } };
    expect(
      withAnnounced(own, { kind: 'sequel', when: '2027-10' }, last(2)).later,
    ).toEqual({ kind: 'season', season: 3, when: '2027-10' });
    expect(withAnnounced(own, { kind: 'movie', when: '' }, last(2))).toBe(own);
    const film = { kind: 'movie', when: '2027' } as const;
    expect(withAnnounced(own, film, last(2)).later).toEqual(film);
  });

  it('with no number it stays announced, now with the day TMDB knows', () => {
    const next = { kind: 'episode', season: 3, episode: 13 } as const;
    const news: News = { next: { ...next, day: '2027-10-05' } };
    const sequel = { kind: 'sequel', when: '2027-10' } as const;
    expect(withAnnounced(news, sequel, last(3))).toEqual({
      ...news,
      later: { kind: 'sequel', when: '2027-10-05' },
    });
    const film = { kind: 'movie', when: '2027-10' } as const;
    expect(withAnnounced(news, film, last(3))).toBe(news);
    // Без перерыва это ещё прежний сезон.
    const weekly: Ep = { ...last(3), day: '2027-09-28' };
    expect(withAnnounced(news, sequel, weekly)).toBe(news);
  });

  it('what has started is announced no more', () => {
    const first: Ep = { season: 3, episode: 13, day: '2027-10-05' };
    const next = { kind: 'episode', season: 3, episode: 14 } as const;
    const news: News = { next: { ...next, day: '2027-10-12' } };
    expect(withAnnounced(news, later, first)).toBe(news);
    const exact = { ...later, when: '2027-10-05' };
    expect(withAnnounced(news, exact, first)).toBe(news);
    const none: News = {};
    expect(withAnnounced(none, later, first)).toBe(none);
    // Фильм выходит и посреди сезона, а «2027» — ещё не срок начала.
    const film = { kind: 'movie', when: '2027-10' } as const;
    expect(withAnnounced(none, film, first).later).toEqual(film);
    const year = { kind: 'sequel', when: '2027' } as const;
    expect(withAnnounced(none, year, first).later).toEqual(year);
  });

  it('a show not out yet waits for itself', () => {
    expect(
      withAnnounced(
        { unreleased: true },
        { kind: 'sequel', when: '2027' },
        undefined,
      ).later,
    ).toEqual({ kind: 'season', season: 1, when: '2027' });
  });
});

describe('startOf', () => {
  const dates: Dates = {
    seasons: [{ n: 1, day: '2025-04-13' }],
    last: { season: 1, episode: 24, day: '2026-12-20' },
    next: { season: 1, episode: 25, day: '2027-10-05' },
  };
  const cuts = [[12, '2026-10-04']] as const;
  const later = { kind: 'sequel', season: 3, when: '2027-10' } as const;

  it('the next episode is the announced season', () => {
    expect(startOf(dates, cuts, later)).toEqual([24, '2027-10-05']);
  });

  it.each([
    ['nothing is announced', dates, cuts, undefined],
    ['it has no number', dates, cuts, { kind: 'sequel', when: '2027-10' }],
    ['it is another number', dates, undefined, later],
    ['it is another month', dates, cuts, { ...later, when: '2027-11' }],
    ['only the year is known', dates, cuts, { ...later, when: '2027' }],
    [
      'there was no break',
      { ...dates, last: { ...dates.last!, day: '2027-09-28' } },
      cuts,
      later,
    ],
    ['the border is known', dates, [...cuts, [24, '2027-10-05']], later],
    [
      'TMDB has seasons of its own',
      { ...dates, seasons: [...dates.seasons!, { n: 2, day: null }] },
      undefined,
      { ...later, season: 2 },
    ],
  ] as [string, Dates, Cut[] | undefined, Later | undefined][])(
    'no: %s',
    (_, d, c, l) => expect(startOf(d, c, l)).toBeUndefined(),
  );
});
