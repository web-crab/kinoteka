import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/types.ts';
import type { News, Now } from './news.ts';
import { follows, hasNews, isNew, waiting } from './rule.ts';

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

  it('obeys the word of the user', () => {
    expect(follows(item({ follow: false }), false)).toBe(false);
    expect(follows(item({ follow: false }), true)).toBe(false);
    expect(follows(film({ status: 'later', follow: true }), false)).toBe(true);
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

  it('puts the fresh first, then the dated, then the rest', () => {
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
      'tv:4',
      'tv:2',
      'tv:1',
      'tv:6',
    ]);
  });

  it('gives the news and whether it is new', () => {
    const record = series(1);
    const news: News = { now: out('2026-12-24') };
    expect(waiting([record], { 'tv:1': news })).toEqual([
      { item: record, news, fresh: true },
    ]);
  });
});
