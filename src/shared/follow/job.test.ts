import { describe, expect, it, vi } from 'vitest';
import type { Catalog, Item } from '../domain/types.ts';
import type { TmdbDetails } from '../tmdb/types.ts';
import {
  Gone,
  buildFollow,
  readFollow,
  tmdbDetails,
  tooLong,
  type FollowFile,
  type ReleasedFile,
} from './job.ts';
import { addDays, type News } from './news.ts';

const TODAY = '2026-12-25';

const item = (id: string, fields: Partial<Item> = {}): Item => {
  const [media, tmdb] = id.split(':') as ['movie' | 'tv', string];
  return {
    id,
    tmdb: Number(tmdb),
    media,
    kind: media === 'tv' ? 'series' : 'film',
    title: id,
    orig: id,
    year: '2024',
    poster: '',
    status: media === 'tv' ? 'liked' : 'later',
    ...fields,
  };
};

const catalog = (...items: Item[]): Catalog => ({ items, tags: [] });

/** Сериал с серией впереди. */
const running: TmdbDetails = {
  id: 1,
  status: 'Returning Series',
  last_episode_to_air: {
    air_date: '2026-12-21',
    season_number: 2,
    episode_number: 4,
  },
  next_episode_to_air: {
    air_date: '2026-12-28',
    season_number: 2,
    episode_number: 5,
  },
};
const coming: TmdbDetails = {
  id: 2,
  status: 'Post Production',
  release_date: '2027-03-12',
};
const old: TmdbDetails = {
  id: 3,
  status: 'Released',
  release_date: '1999-03-30',
};

function run(
  items: Item[],
  answers: Record<string, TmdbDetails | Error>,
  extra: {
    inMemory?: string[];
    prev?: FollowFile;
    released?: ReleasedFile;
  } = {},
) {
  const ask = vi.fn(async (it: Item) => {
    const answer = answers[it.id];
    if (!answer || answer instanceof Error) {
      throw answer ?? new Error(`no answer for ${it.id}`);
    }
    return answer;
  });
  const built = buildFollow({
    catalog: catalog(...items),
    inMemory: (it) => Boolean(extra.inMemory?.includes(it.id)),
    prev: extra.prev ?? null,
    released: extra.released ?? null,
    today: TODAY,
    ask,
  });
  return { built, ask, asked: () => ask.mock.calls.map(([it]) => it.id) };
}

const items = [
  item('tv:1'),
  item('movie:2'),
  item('movie:3'),
  item('tv:4', { follow: false }),
  item('movie:5'),
];
const answers = { 'tv:1': running, 'movie:2': coming, 'movie:3': old };
const inMemory = ['tv:1', 'tv:4', 'movie:5'];

describe('buildFollow', () => {
  it('asks about the followed and the unknown to the memory', async () => {
    const { built, asked } = run(items, answers, { inMemory });
    const { file, released, ...counts } = await built;
    expect(asked()).toEqual(['tv:1', 'movie:2', 'movie:3']);
    expect(Object.keys(file.titles)).toEqual(['tv:1', 'movie:2']);
    expect(file.v).toBe(1);
    expect(file.titles['tv:1']?.next).toEqual({
      kind: 'episode',
      season: 2,
      episode: 5,
      day: '2026-12-28',
    });
    expect(file.titles['movie:2']?.unreleased).toBe(true);
    expect(released).toEqual({ v: 1, ids: ['movie:3'] });
    expect(counts).toEqual({ asked: 3, failed: 0 });
  });

  it('a followed series that ended stays in the file with no news: the page needs to know', async () => {
    const ended: TmdbDetails = {
      id: 1,
      status: 'Canceled',
      last_episode_to_air: {
        air_date: '2020-01-01',
        season_number: 1,
        episode_number: 8,
      },
    };
    const { built } = run([item('tv:1')], { 'tv:1': ended });
    expect((await built).file.titles).toEqual({
      'tv:1': { status: 'Canceled' },
    });
  });

  it('asks about the unknown to the memory even with «follow» off', async () => {
    const off = [item('movie:2', { follow: false })];
    const { built, asked } = run(off, { 'movie:2': coming });
    const { file } = await built;
    expect(asked()).toEqual(['movie:2']);
    // Сайту нужно знать, что фильм не вышел: кубик и полки его не берут.
    expect(file.titles['movie:2']?.unreleased).toBe(true);
  });

  it('does not ask again about what turned out released', async () => {
    const { built, asked } = run(items, answers, {
      inMemory,
      released: { v: 1, ids: ['movie:3', 'movie:99'] },
    });
    const { released } = await built;
    expect(asked()).toEqual(['tv:1', 'movie:2']);
    // Удалённые из каталога в файле не копятся.
    expect(released.ids).toEqual(['movie:3']);
  });

  it('asks about what the user follows, released or not', async () => {
    const { built, asked } = run(
      [item('movie:3', { follow: true })],
      { 'movie:3': old },
      { released: { v: 1, ids: ['movie:3'] } },
    );
    await built;
    expect(asked()).toEqual(['movie:3']);
  });

  it('keeps the news of yesterday when TMDB fails', async () => {
    const before: News = { later: { kind: 'season', season: 3 } };
    const { built } = run(
      [item('tv:1'), item('movie:3')],
      { 'tv:1': new Error('500'), 'movie:3': new Error('500') },
      { prev: { v: 1, titles: { 'tv:1': before } } },
    );
    const { file, released, failed } = await built;
    expect(file.titles).toEqual({ 'tv:1': before });
    expect(released.ids).toEqual([]);
    expect(failed).toBe(2);
  });

  it('forgets a title TMDB has removed: no entry, not asked again, no failure', async () => {
    const { built } = run(
      [item('movie:2'), item('tv:1')],
      { 'movie:2': new Gone('TMDB movie/2: 404'), 'tv:1': running },
      {
        prev: {
          v: 1,
          titles: { 'movie:2': { unreleased: true, later: { kind: 'film' } } },
        },
      },
    );
    const { file, released, failed } = await built;
    expect(Object.keys(file.titles)).toEqual(['tv:1']);
    expect(released.ids).toEqual(['movie:2']);
    expect(failed).toBe(0);
  });

  it('asks about a title of this or the last year though the memory holds it', async () => {
    const fresh = [
      item('movie:2', { year: '2026' }),
      item('movie:5', { year: '2025' }),
      item('movie:6', { year: '2024' }),
    ];
    const { built, asked } = run(
      fresh,
      { 'movie:2': coming, 'movie:5': old },
      { inMemory: ['movie:2', 'movie:5', 'movie:6'] },
    );
    const { file, released } = await built;
    expect(asked()).toEqual(['movie:2', 'movie:5']);
    expect(file.titles['movie:2']?.unreleased).toBe(true);
    expect(released.ids).toEqual(['movie:5']);
  });

  it('drops the stale news of a title TMDB keeps failing', async () => {
    const old = addDays(TODAY, -61);
    const fresh = addDays(TODAY, -60);
    const yesterday = addDays(TODAY, -1);
    const down = new Error('404');
    const { built } = run(
      [item('tv:1'), item('tv:2'), item('movie:3')],
      { 'tv:1': down, 'tv:2': down, 'movie:3': down },
      {
        prev: {
          v: 1,
          titles: {
            'tv:1': {
              status: 'Returning Series',
              now: { kind: 'episode', day: old },
              next: { kind: 'episode', day: yesterday },
            },
            'tv:2': {
              now: { kind: 'episode', day: fresh },
              next: { kind: 'episode', day: TODAY },
            },
            'movie:3': {
              waited: true,
              status: 'Released',
              now: { kind: 'digital', day: old },
            },
          },
        },
      },
    );
    const { file } = await built;
    expect(file.titles).toEqual({
      'tv:2': {
        now: { kind: 'episode', day: fresh },
        next: { kind: 'episode', day: TODAY },
      },
    });
  });

  it('drops the season news with its sixty days too', async () => {
    const past = (day: string): News => ({
      status: 'Returning Series',
      season: { kind: 'season', season: 4, day },
      now: { kind: 'episode', day: addDays(TODAY, -3) },
    });
    const down = new Error('500');
    const { built } = run(
      [item('tv:1'), item('tv:2')],
      { 'tv:1': down, 'tv:2': down },
      {
        prev: {
          v: 1,
          titles: {
            'tv:1': past(addDays(TODAY, -61)),
            'tv:2': past(addDays(TODAY, -60)),
          },
        },
      },
    );
    const { titles } = (await built).file;
    expect(titles['tv:1']).not.toHaveProperty('season');
    expect(titles['tv:2']).toHaveProperty('season');
  });

  it('tells why the first ask failed', async () => {
    const { built } = run([item('tv:1')], {
      'tv:1': new Error('TMDB tv/1: 401'),
    });
    await expect(built).resolves.toMatchObject({
      asked: 1,
      failed: 1,
      error: 'TMDB tv/1: 401',
    });
  });

  it('does not take a broken answer for a silent TMDB', async () => {
    const broken = { id: 1, videos: { results: {} } } as unknown as TmdbDetails;
    const { built } = run([item('tv:1')], { 'tv:1': broken });
    await expect(built).rejects.toThrow(TypeError);
  });

  it('a followed series without news is not in the file', async () => {
    const aired: TmdbDetails = {
      id: 1,
      status: 'Returning Series',
      last_episode_to_air: {
        air_date: '2025-01-10',
        season_number: 2,
        episode_number: 8,
      },
    };
    const { built } = run([item('tv:1')], { 'tv:1': aired }, { inMemory });
    const { file, released } = await built;
    expect(file.titles).toEqual({});
    expect(released.ids).toEqual([]);
  });
});

describe('buildFollow: what was awaited', () => {
  const before = (news: News): FollowFile => ({
    v: 1,
    titles: { 'movie:2': news },
  });
  const inCinema: TmdbDetails = {
    id: 2,
    status: 'Released',
    release_date: TODAY,
  };
  const longAgo: TmdbDetails = {
    id: 2,
    status: 'Released',
    release_date: '2026-09-01',
  };
  const awaited = (
    answer: TmdbDetails,
    prev: News,
    extra: { inMemory?: string[] } = {},
  ) =>
    run(
      [item('movie:2')],
      { 'movie:2': answer },
      { ...extra, prev: before(prev) },
    ).built;

  it('stays in the file after the release while there is news', async () => {
    const { file, released } = await awaited(inCinema, { unreleased: true });
    expect(file.titles['movie:2']?.waited).toBe(true);
    expect(file.titles['movie:2']?.now?.kind).toBe('cinema');
    expect(released.ids).toEqual([]);
  });

  it('is asked even when the memory already holds it', async () => {
    const { file } = await awaited(
      inCinema,
      { waited: true },
      { inMemory: ['movie:2'] },
    );
    expect(file.titles['movie:2']?.waited).toBe(true);
  });

  it('goes to the released without news', async () => {
    const { file, released } = await awaited(longAgo, { waited: true });
    expect(file.titles).toEqual({});
    expect(released.ids).toEqual(['movie:2']);
  });

  it('leaves what was never awaited to the released', async () => {
    const { file, released } = await awaited(inCinema, {
      later: { kind: 'film' },
    });
    expect(file.titles).toEqual({});
    expect(released.ids).toEqual(['movie:2']);
  });
});

describe('tmdbDetails', () => {
  const ok = () => new Response(JSON.stringify({ id: 1 }));
  const call = (send: ReturnType<typeof vi.fn<typeof fetch>>, n = 0) => {
    const [url, init] = send.mock.calls[n]!;
    return {
      url: new URL(String(url)),
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
  };

  it('asks a film with its dates and videos, a series with videos', async () => {
    const send = vi.fn<typeof fetch>(async () => ok());
    await tmdbDetails('movie', 603, 'abc', send);
    await tmdbDetails('tv', 1399, 'abc', send);
    expect(call(send).url.pathname).toBe('/3/movie/603');
    expect(call(send).url.searchParams.get('append_to_response')).toBe(
      'release_dates,videos',
    );
    expect(call(send).url.searchParams.get('language')).toBe('ru-RU');
    // Трейлер часто только на английском.
    for (const n of [0, 1]) {
      expect(call(send, n).url.searchParams.get('include_video_language')).toBe(
        'ru,en',
      );
    }
    expect(call(send, 1).url.pathname).toBe('/3/tv/1399');
    expect(call(send, 1).url.searchParams.get('append_to_response')).toBe(
      'videos',
    );
  });

  it('sends a v4 token in the header and a v3 key in the address', async () => {
    const send = vi.fn<typeof fetch>(async () => ok());
    await tmdbDetails('tv', 1, 'eyJtoken', send);
    await tmdbDetails('tv', 1, 'abc', send);
    expect(call(send).headers.Authorization).toBe('Bearer eyJtoken');
    expect(call(send).url.searchParams.has('api_key')).toBe(false);
    expect(call(send, 1).headers.Authorization).toBeUndefined();
    expect(call(send, 1).url.searchParams.get('api_key')).toBe('abc');
  });

  it('waits as TMDB says after 429', async () => {
    const send = vi
      .fn<typeof fetch>(async () => ok())
      .mockResolvedValueOnce(
        new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
      );
    const wait = vi.fn(async () => {});
    await expect(tmdbDetails('tv', 1, 'abc', send, { wait })).resolves.toEqual({
      id: 1,
    });
    expect(wait).toHaveBeenCalledWith(2000);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('gives up after ten waits and fails on an error', async () => {
    const busy = vi.fn<typeof fetch>(
      async () => new Response('', { status: 429 }),
    );
    await expect(
      tmdbDetails('tv', 1, 'abc', busy, { wait: async () => {} }),
    ).rejects.toThrow('429');
    expect(busy).toHaveBeenCalledTimes(11);
    const gone = vi.fn<typeof fetch>(
      async () => new Response('', { status: 404 }),
    );
    const lost = tmdbDetails('movie', 7, 'abc', gone);
    await expect(lost).rejects.toThrow('TMDB movie/7: 404');
    await expect(lost).rejects.toBeInstanceOf(Gone);
    await expect(
      tmdbDetails('tv', 1, 'abc', busy, { wait: async () => {} }),
    ).rejects.not.toBeInstanceOf(Gone);
  });
});

describe('readFollow', () => {
  it('reads its own file only', () => {
    const file = { v: 1, titles: {} };
    expect(readFollow(file)).toEqual(file);
    expect(readFollow(null)).toBeNull();
    expect(readFollow({ v: 2 })).toBeNull();
    expect(readFollow({ v: 1 })).toBeNull();
    expect(readFollow('follow')).toBeNull();
  });
});

describe('merged anime', () => {
  const merged: TmdbDetails = {
    id: 1,
    status: 'Ended',
    seasons: [{ season_number: 1, air_date: '2025-04-13' }],
    last_episode_to_air: {
      air_date: '2026-12-20',
      season_number: 1,
      episode_number: 13,
    },
  };
  const build = (
    announced: Parameters<typeof buildFollow>[0]['announced'],
    prev: FollowFile | null = null,
    ask: () => Promise<TmdbDetails> = async () => merged,
  ) =>
    buildFollow({
      catalog: catalog(item('tv:1'), item('movie:3')),
      inMemory: () => true,
      prev,
      released: null,
      today: TODAY,
      ask,
      cuts: () => [[12, '2026-12-20']],
      announced,
    });

  it('speaks of the real season and of what AniList has announced', async () => {
    const announced = vi.fn(
      async () =>
        new Map([[1, { kind: 'sequel', season: 3, when: '2027-10' } as const]]),
    );
    const { file } = await build(announced);
    expect(announced).toHaveBeenCalledWith([1]);
    expect(file.titles['tv:1']).toMatchObject({
      now: { kind: 'season', season: 2, day: '2026-12-20' },
      later: { kind: 'season', season: 3, when: '2027-10' },
    });
  });

  it('AniList silent: yesterday’s stays; nothing announced: it goes', async () => {
    const later = { kind: 'movie', when: '2027' } as const;
    const prev: FollowFile = { v: 1, titles: { 'tv:1': { later } } };
    const kept = await build(async () => null, prev);
    expect(kept.file.titles['tv:1']?.later).toEqual(later);
    const gone = await build(async () => new Map(), prev);
    expect(gone.file.titles['tv:1']?.later).toBeUndefined();
  });

  it('remembers since when AniList is silent, until it answers', async () => {
    const first = await build(async () => null);
    expect(first.file.silent).toBe(TODAY);
    const prev: FollowFile = { v: 1, silent: '2026-12-23', titles: {} };
    const still = await build(async () => null, prev);
    expect(still.file.silent).toBe('2026-12-23');
    const back = await build(async () => new Map(), prev);
    expect(back.file).not.toHaveProperty('silent');
  });

  it('three days of silence are too long, one or two are not', () => {
    expect(tooLong(undefined, TODAY)).toBe(false);
    expect(tooLong('2026-12-24', TODAY)).toBe(false);
    expect(tooLong('2026-12-23', TODAY)).toBe(true);
  });

  it('yesterday’s date gone by is no date, whoever is silent', async () => {
    const later = { kind: 'sequel', when: '2026-12-01' } as const;
    const prev: FollowFile = { v: 1, titles: { 'tv:1': { later } } };
    const noAniList = await build(async () => null, prev);
    expect(noAniList.file.titles['tv:1']?.later?.when).toBe('');
    const noTmdb = await build(
      async () => null,
      prev,
      async () => {
        throw new Error('500');
      },
    );
    expect(noTmdb.file.titles['tv:1']?.later?.when).toBe('');
  });
});

describe('a new season of a merged anime, until the memory knows it', () => {
  const ep = (n: number, air_date: string) => ({
    season_number: 1,
    episode_number: n,
    air_date,
  });
  const show = (
    last: ReturnType<typeof ep>,
    next: ReturnType<typeof ep>,
  ): TmdbDetails => ({
    id: 1,
    status: 'Returning Series',
    seasons: [{ season_number: 1, air_date: '2026-01-04' }],
    last_episode_to_air: last,
    next_episode_to_air: next,
  });
  const before = show(ep(12, '2026-03-22'), ep(13, '2026-12-26'));
  const after = show(ep(13, '2026-12-26'), ep(14, '2027-01-02'));
  const later = { kind: 'sequel', season: 2, when: '2026-12' } as const;
  const build = async (
    today: string,
    raw: TmdbDetails,
    more: Partial<Parameters<typeof buildFollow>[0]>,
  ) => {
    const { file } = await buildFollow({
      catalog: catalog(item('tv:1')),
      inMemory: () => true,
      prev: null,
      released: null,
      today,
      ask: async () => raw,
      announced: async () => new Map(),
      ...more,
    });
    return { file, news: file.titles['tv:1'] };
  };
  const eve = () =>
    build(TODAY, before, { announced: async () => new Map([[1, later]]) });

  it('is a season on the eve and after it is out, though AniList says no more', async () => {
    const { file: prev, news } = await eve();
    expect(news).toMatchObject({
      start: [12, '2026-12-26'],
      next: { kind: 'season', season: 2, day: '2026-12-26' },
    });
    const out = await build('2026-12-27', after, { prev });
    expect(out.news).toMatchObject({
      start: [12, '2026-12-26'],
      now: { kind: 'season', season: 2, day: '2026-12-26' },
      next: { kind: 'episode', season: 2, episode: 2 },
    });
  });

  it('is forgotten when the memory knows it, when it is old, when the episode is gone', async () => {
    const { file: prev } = await eve();
    const known = await build('2026-12-27', after, {
      prev,
      cuts: () => [[12, '2026-12-26']],
    });
    expect(known.news).toMatchObject({ next: { season: 2, episode: 2 } });
    expect(known.news).not.toHaveProperty('start');
    const old = await build('2027-03-01', after, { prev });
    expect(old.news?.start).toBeUndefined();
    const gone = await build(
      '2026-12-27',
      { ...before, next_episode_to_air: null },
      { prev },
    );
    expect(gone.news?.start).toBeUndefined();
  });
});
