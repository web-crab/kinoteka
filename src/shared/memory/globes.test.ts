import { readPersonPrizes } from './codec';
import { expect, test, vi } from 'vitest';
import type { Links } from './links';
import {
  imdbOfItems,
  imdbOfPages,
  itemsOf,
  keepOscars,
  keepPrizes,
  numbered,
  packPrizes,
  wikipedia,
  type PrizesFile,
} from './globes';

test("a link's Wikidata item: through a redirect, but not into a part of a page", async () => {
  const send = vi.fn<typeof fetch>(async () =>
    Response.json({
      query: {
        normalized: [{ from: 'arcane', to: 'Arcane' }],
        redirects: [
          { from: 'Arcane', to: 'Arcane (TV series)' },
          { from: 'Pilot', to: 'Some Series', tofragment: 'Episodes' },
        ],
        pages: [
          {
            title: 'Arcane (TV series)',
            pageprops: { wikibase_item: 'Q1' },
          },
          { title: 'Some Series', pageprops: { wikibase_item: 'Q2' } },
          { title: 'Nothing', missing: true },
        ],
      },
    }),
  );
  const items = await itemsOf(
    ['arcane', 'Pilot', 'Nothing'],
    wikipedia(send, async () => {}),
  );
  expect([...items]).toEqual([['arcane', 'Q1']]);
});

test('too many requests: waits as the Wikipedia says and asks again', async () => {
  const wait = vi.fn(async () => {});
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response('', { status: 429, headers: { 'Retry-After': '7' } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        query: { pages: [{ title: 'A', pageprops: { wikibase_item: 'Q1' } }] },
      }),
    );
  expect([...(await itemsOf(['A'], wikipedia(send, wait)))]).toEqual([
    ['A', 'Q1'],
  ]);
  expect(wait).toHaveBeenCalledWith(7000);
});

test("Wikidata's numbers: a person's left out, the first of two stays", async () => {
  const ask = async () =>
    'item,imdb\r\nhttp://www.wikidata.org/entity/Q1,tt0133093\r\nhttp://www.wikidata.org/entity/Q1,tt9\r\nhttp://www.wikidata.org/entity/Q2,nm0000206\r\n';
  expect([...(await imdbOfItems(['Q1', 'Q2'], ask))]).toEqual([['Q1', 133093]]);
});

test('entries by IMDb number: a link that is no title takes its namesake of the ceremony', () => {
  const entry = (page: string, name: string, won = false) => ({
    page,
    name,
    won,
    category: 'Сценарий',
    people: ['Somebody'],
  });
  const known: Record<string, number> = { 'Dragon (film)': 1 };
  expect(
    numbered(
      [
        [entry('Dragon (film)', 'Dragon', true), entry('Dragon', 'Dragon')],
        // Another ceremony: another film may bear the name.
        [entry('Dragon', 'Dragon')],
      ],
      (page) => known[page],
      () => 7,
    ),
  ).toEqual([
    { imdb: 1, won: true, category: 'Сценарий', people: [7] },
    { imdb: 1, won: false, category: 'Сценарий', people: [7] },
  ]);
});

test('the file: by TMDB id, films and series apart, a title TMDB does not know left out', () => {
  const links: Links = new Map([
    [1, { media: 'movie', tmdb: 603 }],
    [2, { media: 'tv', tmdb: 603 }],
    [3, null],
  ]);
  const e = (imdb: number, won: boolean, category: string) => ({
    imdb,
    won,
    category,
  });
  expect(
    packPrizes(
      [
        e(1, true, 'Песня'),
        e(1, false, 'Музыка'),
        e(2, false, 'Песня'),
        e(3, true, 'Музыка'),
      ],
      links,
    ),
  ).toEqual({
    cats: ['Песня', 'Музыка'],
    titles: { m603: [[0], [1]], t603: [[], [0]] },
  });
});

test("a person's prizes: with the title's key, without one TMDB does not know; two alike are one", () => {
  const links: Links = new Map([[1, { media: 'tv', tmdb: 1399 }]]);
  const e = { won: true, category: 'Режиссёр', year: 2016, people: [5, 6] };
  const { titles, people } = packPrizes(
    [
      { ...e, imdb: 1 },
      { ...e, imdb: 1 },
      { ...e, imdb: 2, won: false, people: [5] },
    ],
    links,
  );
  expect(titles).toEqual({ t1399: [[0, 0], []] });
  expect(readPersonPrizes(people![5]!)).toEqual([
    { cat: 0, won: true, year: 2016, work: 't1399' },
    { cat: 0, won: false, year: 2016, work: '' },
  ]);
  expect(readPersonPrizes(people![6]!)).toHaveLength(1);
});

test('a title linked by hand needs no IMDb number', () => {
  const page = 'Dahmer – Monster: The Jeffrey Dahmer Story';
  const entries = numbered(
    [[{ page, name: page, won: true, category: 'Мини-сериал', people: [] }]],
    () => undefined,
  );
  expect(packPrizes(entries, new Map()).titles).toEqual({
    t113988: [[0], []],
  });
});

test("last month's Globes stay when the new ones failed or lost their titles", () => {
  const prize = (n: number): PrizesFile => ({
    cats: ['Песня'],
    titles: Object.fromEntries(
      Array.from({ length: n }, (_, i) => [`m${i}`, [[0], []]]),
    ),
  });
  const last = prize(10);
  expect(keepPrizes(null, last)).toBe(last);
  expect(keepPrizes(prize(3), last)).toBe(last);
  const next = prize(9);
  expect(keepPrizes(next, last)).toBe(next);
  expect(keepPrizes(next, undefined)).toBe(next);
  expect(keepPrizes(null, undefined)).toBeUndefined();
  // Пропали люди, а фильмы на месте.
  const withPeople = { ...prize(10), people: { 5: '0+2016' } };
  expect(keepPrizes(prize(10), withPeople)).toBe(withPeople);
  expect(keepPrizes(withPeople, last)).toBe(withPeople);
});

test('the Oscars: a file of numbers alone gives way to categories, and stays without them', () => {
  const numbers: Record<string, [number, number]> = { '603': [4, 4] };
  const next: PrizesFile = { cats: ['Звук'], titles: { m603: [[0], []] } };
  expect(keepOscars(next, numbers)).toBe(next);
  expect(keepOscars(null, numbers)).toBe(numbers);
  expect(keepOscars(null, next)).toBe(next);
  expect(keepOscars(null, undefined)).toEqual({});
});

test('pages into IMDb numbers by their addresses, as Wikidata writes them', async () => {
  const ask = vi.fn(async () =>
    [
      'page,imdb',
      'https://en.wikipedia.org/wiki/Schindler%27s_List,tt0108052',
      '"https://en.wikipedia.org/wiki/Me,_Myself_(film)",tt0000002',
      'https://en.wikipedia.org/wiki/Who%3F,nm0000001',
    ].join('\r\n'),
  );
  expect(
    await imdbOfPages(["schindler's List", 'Me, Myself (film)', 'Who?'], ask),
  ).toEqual(
    new Map([
      ["schindler's List", 108052],
      ['Me, Myself (film)', 2],
    ]),
  );
});
