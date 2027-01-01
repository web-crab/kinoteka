import { expect, it, vi } from 'vitest';
import { askAnime, readAnimeLinks } from './anime';

const TODAY = '2027-01-02';

const LINKS = readAnimeLinks([
  { anilist_id: 1, themoviedb_id: { tv: 10 } },
  { anilist_id: 2, themoviedb_id: { tv: 10 } },
  { anilist_id: 5, themoviedb_id: { movie: [10] } },
  { themoviedb_id: { tv: 11 } },
]);

interface Entry {
  format?: string;
  status?: string;
  english?: string;
  start?: [number?, number?, number?];
  airingAt?: number;
  sequel?: number;
  side?: number;
}

const media = (id: number, e: Entry) => ({
  id,
  format: e.format ?? 'TV',
  status: e.status ?? 'FINISHED',
  title: { romaji: null, english: e.english ?? null },
  startDate: {
    year: e.start?.[0] ?? null,
    month: e.start?.[1] ?? null,
    day: e.start?.[2] ?? null,
  },
  nextAiringEpisode: e.airingAt ? { airingAt: e.airingAt } : null,
  relations: {
    edges: [
      [e.sequel, 'SEQUEL'],
      [e.side, 'SIDE_STORY'],
    ].flatMap(([node, relationType]) =>
      node ? [{ relationType, node: { id: node, type: 'ANIME' } }] : [],
    ),
  },
});

/** AniList, который знает эти записи. */
const anilist = (entries: Record<number, Entry>) =>
  vi.fn<typeof fetch>(async (_, init) => {
    const { ids } = JSON.parse(String(init?.body)).variables as {
      ids: number[];
    };
    const found = ids.flatMap((id) =>
      entries[id] ? [media(id, entries[id])] : [],
    );
    return Response.json({ data: { Page: { media: found } } });
  });

const NEXT = 'NOT_YET_RELEASED';
const ask = async (entries: Record<number, Entry>) =>
  (await askAnime([10], LINKS, TODAY, anilist(entries))).get(10);

it.each([
  [
    'a season by its number and month',
    {
      2: { sequel: 3 },
      3: { status: NEXT, english: 'X Season 4', start: [2027, 10] },
    },
    { kind: 'sequel', season: 4, when: '2027-10' },
  ],
  [
    'half a season is no new season',
    {
      2: { status: NEXT, english: 'X 3rd Season Part 2', start: [2027, 4, 2] },
    },
    { kind: 'sequel', when: '2027-04-02' },
  ],
  [
    'a film that ends the story, the year alone',
    { 2: { sequel: 3 }, 3: { format: 'MOVIE', status: NEXT, start: [2027] } },
    { kind: 'movie', when: '2027' },
  ],
  [
    'behind a film already out',
    {
      1: { sequel: 3 },
      3: { format: 'MOVIE', sequel: 4 },
      4: { status: NEXT },
    },
    { kind: 'sequel', when: '' },
  ],
  [
    'the nearest of two',
    {
      1: { status: NEXT },
      2: { sequel: 3 },
      3: { status: NEXT, start: [2028] },
    },
    { kind: 'sequel', when: '2028' },
  ],
  [
    'a break in a running show: the day in Japan',
    { 1: { status: 'RELEASING', airingAt: Date.UTC(2027, 3, 3, 16) / 1000 } },
    { kind: 'sequel', when: '2027-04-04' },
  ],
  [
    'the exact day of two in one year, not the year alone',
    {
      1: { format: 'MOVIE', status: NEXT, start: [2027] },
      2: { status: NEXT, start: [2027, 1, 10] },
    },
    { kind: 'sequel', when: '2027-01-10' },
  ],
  [
    'a date gone by is no date',
    { 1: { status: NEXT, start: [2026, 12] } },
    { kind: 'sequel', when: '' },
  ],
] as [string, Record<number, Entry>, object][])(
  '%s',
  async (_, entries, later) => {
    expect(await ask(entries)).toEqual(later);
  },
);

it('side stories, specials and what is out say nothing', async () => {
  expect(
    await ask({
      1: { side: 3 },
      2: { format: 'SPECIAL', status: NEXT },
      3: { status: NEXT },
    }),
  ).toBeUndefined();
});

it('a sequel already on air is no news: its next episode is not ours', async () => {
  const airingAt = Date.UTC(2027, 0, 9) / 1000;
  expect(
    await ask({ 2: { sequel: 3 }, 3: { status: 'RELEASING', airingAt } }),
  ).toBeUndefined();
});

it('a table of another shape is a failure, not «nothing announced»', () => {
  expect(() => readAnimeLinks([{ anilist: 1, tmdb: 10 }])).toThrow('Таблица');
  expect(() => readAnimeLinks({})).toThrow();
});

it('asks nothing about shows the table does not know', async () => {
  const send = anilist({});
  expect((await askAnime([11, 12], LINKS, TODAY, send)).size).toBe(0);
  expect(send).not.toHaveBeenCalled();
});

it('waits as long as AniList says and asks again; a failure is an error', async () => {
  const wait = vi.fn(async () => {});
  const send = anilist({ 1: { status: NEXT } });
  send.mockResolvedValueOnce(
    new Response('', { status: 429, headers: { 'Retry-After': '30' } }),
  );
  expect((await askAnime([10], LINKS, TODAY, send, wait)).size).toBe(1);
  expect(wait).toHaveBeenCalledWith(30_000);
  const broken: typeof fetch = async () => new Response('', { status: 500 });
  await expect(askAnime([10], LINKS, TODAY, broken)).rejects.toThrow('500');
});
