import { describe, expect, it } from 'vitest';
import type { Card } from './card';
import { shelves, type Shelf } from './shelves';
import type { Item, Kind, View } from './types';

let n = 0;
/** A card of «Напотом»: only what the shelves read. */
function card(
  over: Partial<Pick<Card, 'rating' | 'top'>> & {
    kind?: Kind;
    tags?: string[];
    added?: string;
    minutes?: number;
  } = {},
): Card {
  n += 1;
  const kind = over.kind ?? 'film';
  const media = kind === 'series' || kind === 'animseries' ? 'tv' : 'movie';
  const item: Item = {
    id: `${media}:${n}`,
    tmdb: n,
    media,
    kind,
    title: `t${n}`,
    orig: '',
    year: '2000',
    poster: '',
    status: 'later',
    tags: over.tags,
    added: over.added,
    minutes: over.minutes,
  };
  return {
    item,
    rating: over.rating === undefined ? 7 : over.rating,
    top: over.top ?? null,
  } as Card;
}

const minutes = (c: Card) => (c.item.minutes as number | undefined) ?? 0;
/** The order of chance in the tests: as the cards were made. */
const asMade = (id: string) => Number(id.split(':')[1]);
const build = (later: Card[], unseen: Card[] = []) =>
  shelves({ later, unseen, minutes, chance: asMade });
const find = (page: { shelves: Shelf[] }, key: string) =>
  page.shelves.find((s) => s.key === key);
const ids = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.id);
const kinds = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.kind);
const laterPlace = (view: Partial<View> = {}) => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q: '',
});
const many = (count: number, over: Parameters<typeof card>[0] = {}) =>
  Array.from({ length: count }, () => card(over));
const day = (d: number) =>
  `2026-01-${String(d).padStart(2, '0')}T00:00:00.000Z`;

describe('the shelves of the home page', () => {
  it('nothing in «Напотом» and no top: nothing', () => {
    expect(build([])).toEqual({ latest: [], shelves: [] });
  });

  it('the latest: the five added last, the newest first', () => {
    const later = [1, 7, 3, 6, 2, 5, 4].map((d) => card({ added: day(d) }));
    expect(ids(build(later).latest)).toEqual(
      [1, 3, 5, 6, 2].map((i) => later[i]!.item.id),
    );
    // Fewer than three: no carousel.
    expect(build(later.slice(0, 2)).latest).toEqual([]);
  });

  it('a row is two films, a series, a cartoon and an animated series, in that order', () => {
    const top = [
      card({ kind: 'animseries' }),
      card({ kind: 'cartoon' }),
      card({ kind: 'series' }),
      card({ kind: 'series' }),
      ...many(3),
    ];
    const row = find(build([], top), 'random')!.cards;
    expect(kinds(row)).toEqual([
      'film',
      'film',
      'series',
      'cartoon',
      'animseries',
    ]);
    // The first of each type, as the list has them.
    expect(ids(row)).toEqual(
      [top[4]!, top[5]!, top[2]!, top[1]!, top[0]!].map((c) => c.item.id),
    );
  });

  it('a type the list has not: its place goes to a film, then a series, a cartoon, an animated series', () => {
    const noAnim = [
      ...many(3),
      card({ kind: 'series' }),
      card({ kind: 'cartoon' }),
    ];
    expect(kinds(find(build([], noAnim), 'random')!.cards)).toEqual([
      'film',
      'film',
      'series',
      'cartoon',
      'film',
    ]);
    const twoFilms = [
      ...many(2),
      ...many(2, { kind: 'series' }),
      ...many(2, { kind: 'animseries' }),
    ];
    expect(kinds(find(build([], twoFilms), 'random')!.cards)).toEqual([
      'film',
      'film',
      'series',
      'series',
      'animseries',
    ]);
    expect(
      find(build([], many(3, { kind: 'cartoon' })), 'top')!.cards,
    ).toHaveLength(3);
  });

  it('fewer than three titles: no shelf', () => {
    expect(build([], many(2)).shelves).toEqual([]);
  });

  it('at random: «Напотом» in the order of chance, the top where it lacks a type; no count, no link', () => {
    const later = many(4);
    const top = [card({ kind: 'series' }), ...many(2)];
    const shelf = find(build(later, top), 'random')!;
    expect(ids(shelf.cards)).toEqual(
      [later[0]!, later[1]!, top[0]!, later[2]!, later[3]!].map(
        (c) => c.item.id,
      ),
    );
    expect(shelf.count).toBeUndefined();
    expect(shelf.to).toBeUndefined();
    const reversed = shelves({
      later,
      unseen: [],
      minutes,
      chance: (id) => -Number(id.split(':')[1]),
    });
    expect(ids(find(reversed, 'random')!.cards)).toEqual(
      [...later].reverse().map((c) => c.item.id),
    );
  });

  it('short films: up to 1 h 45, no series, the best first; counted and linked to «Напотом»', () => {
    const short = [
      card({ minutes: 105, rating: 6 }),
      card({ minutes: 80, rating: 8 }),
      card({ minutes: 95, rating: 7 }),
    ];
    const rest = [
      card({ minutes: 106 }),
      card({ minutes: 0 }),
      card({ minutes: 45, kind: 'series' }),
    ];
    const shelf = find(build([...short, ...rest]), 'short')!;
    expect(new Set(ids(shelf.cards))).toEqual(
      new Set(short.map((c) => c.item.id)),
    );
    expect(shelf.count).toBe(3);
    expect(shelf.to).toEqual(laterPlace());
    expect(
      find(build([...short.slice(0, 2), ...rest]), 'short'),
    ).toBeUndefined();
  });

  it('waiting longest: the oldest added first, a title without the date left out; no count, no link', () => {
    const later = [5, 1, 0, 3, 2].map((d) => card(d ? { added: day(d) } : {}));
    const shelf = find(build(later), 'waiting')!;
    expect(shelf.cards.every((c) => c.item.added)).toBe(true);
    expect(shelf.count).toBeUndefined();
    expect(shelf.to).toBeUndefined();
    // Eight titles: the five newest are the carousel's, the three oldest wait.
    const eight = [8, 1, 7, 2, 6, 3, 5, 4].map((d) => card({ added: day(d) }));
    expect(ids(find(build(eight), 'waiting')!.cards)).toEqual(
      [eight[1]!, eight[3]!, eight[5]!, eight[7]!, eight[6]!].map(
        (c) => c.item.id,
      ),
    );
  });

  it('a shelf for a tag of three titles or more, the fullest first, counted and linked to the tag', () => {
    const later = [
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'редкий'] }),
    ];
    const page = build(later);
    const tags = page.shelves.filter((s) => s.tag);
    expect(tags.map((s) => [s.tag, s.count])).toEqual([
      ['вдвоём', 4],
      ['лёгкое', 3],
    ]);
    expect(tags[0]!.to).toEqual(laterPlace({ tg: ['вдвоём'] }));
    expect(new Set(page.shelves.map((s) => s.key)).size).toBe(
      page.shelves.length,
    );
  });

  it('the top 250 not in the catalog: in the order of the top; no count, no link', () => {
    const unseen = many(3).map((c, i) => ({ ...c, top: i + 1 }));
    const shelf = find(build([], unseen), 'top')!;
    expect(ids(shelf.cards)).toEqual(ids(unseen));
    expect(shelf.count).toBeUndefined();
    expect(shelf.to).toBeUndefined();
  });

  it('no title twice on the page while the lists have others', () => {
    const later = many(30).map((c, i) => ({
      ...c,
      item: { ...c.item, added: day(i + 1), minutes: 90, tags: ['a'] },
    }));
    const page = build(later, many(10));
    const all = [...page.latest, ...page.shelves.flatMap((s) => s.cards)];
    expect(page.shelves.map((s) => s.key)).toEqual([
      'random',
      'short',
      'waiting',
      'tag:a',
      'top',
    ]);
    expect(all).toHaveLength(30);
    expect(new Set(ids(all)).size).toBe(30);
  });

  it('a short list repeats the titles shown above rather than hide', () => {
    const later = many(3).map((c, i) => ({
      ...c,
      item: { ...c.item, added: day(i + 1) },
    }));
    const page = build(later);
    expect(page.latest).toHaveLength(3);
    expect(find(page, 'waiting')!.cards).toHaveLength(3);
  });
});
