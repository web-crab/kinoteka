import { describe, expect, it } from 'vitest';
import type { Card } from './card';
import { toSearch } from './place';
import { shelves, type Shelf } from './shelves';
import type { Item, Kind } from './types';

let n = 0;
/** Карточка «Напотом»: только то, что читают полки. */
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
  };
  return {
    item,
    rating: over.rating === undefined ? 7 : over.rating,
    top: over.top ?? null,
    facts: { runtime: over.minutes ?? 0 },
  } as Card;
}

/** Случайный порядок в тестах: как карточки созданы. */
const asMade = (id: string) => Number(id.split(':')[1]);
const build = (later: Card[], unseen: Card[] = []) =>
  shelves({ later, unseen, chance: asMade });
const find = (page: { shelves: Shelf[] }, key: string) =>
  page.shelves.find((s) => s.key === key);
const ids = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.id);
const kinds = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.kind);
const many = (count: number, over: Parameters<typeof card>[0] = {}) =>
  Array.from({ length: count }, () => card(over));
const day = (d: number) =>
  `2026-01-${String(d).padStart(2, '0')}T00:00:00.000Z`;

describe('the shelves of the home page', () => {
  it('nothing in «Напотом» and no top: nothing', () => {
    expect(build([])).toEqual({ carousel: [], shelves: [] });
  });

  it('the latest: the five added last, the newest first, whatever the type and the carousel; no count, no link', () => {
    const later = [1, 7, 3, 6, 2, 5, 4].map((d) =>
      card({ added: day(d), kind: 'cartoon' }),
    );
    const shelf = find(build(later), 'latest')!;
    expect(ids(shelf.cards)).toEqual(
      [1, 3, 5, 6, 2].map((i) => later[i]!.item.id),
    );
    expect(shelf.count).toBeUndefined();
    expect(shelf.to).toBeUndefined();
    // Меньше трёх — полки нет.
    expect(find(build(later.slice(0, 2)), 'latest')).toBeUndefined();
  });

  it('the carousel and a row are two films, a series, a cartoon and an animated series, in that order', () => {
    const top = [
      card({ kind: 'animseries' }),
      card({ kind: 'cartoon' }),
      card({ kind: 'series' }),
      card({ kind: 'series' }),
      ...many(3),
    ];
    const row = build([], top).carousel;
    expect(kinds(row)).toEqual([
      'film',
      'film',
      'series',
      'cartoon',
      'animseries',
    ]);
    // Первые каждого типа, в порядке списка.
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
    expect(kinds(build([], noAnim).carousel)).toEqual([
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
    expect(kinds(build([], twoFilms).carousel)).toEqual([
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

  it('the carousel: «Напотом» in the order of chance, the top where it lacks a type; none under three titles', () => {
    const later = many(4);
    const top = [card({ kind: 'series' }), ...many(2)];
    expect(ids(build(later, top).carousel)).toEqual(
      [later[0]!, later[1]!, top[0]!, later[2]!, later[3]!].map(
        (c) => c.item.id,
      ),
    );
    const reversed = shelves({
      later,
      unseen: [],
      chance: (id) => -Number(id.split(':')[1]),
    });
    expect(ids(reversed.carousel)).toEqual(
      [...later].reverse().map((c) => c.item.id),
    );
    expect(build(many(2)).carousel).toEqual([]);
  });

  it('short films and cartoons: up to 2 h, no series, the best first; the link opens just them, in that order', () => {
    const short = [
      card({ minutes: 120, rating: 6 }),
      card({ minutes: 80, rating: 8 }),
      card({ minutes: 95, rating: 7 }),
      card({ minutes: 80, rating: 5, kind: 'cartoon' }),
    ];
    const rest = [
      card({ minutes: 121 }),
      card({ minutes: 0 }),
      card({ minutes: 45, kind: 'series' }),
    ];
    const shelf = find(build([...short, ...rest]), 'short')!;
    expect(new Set(ids(shelf.cards))).toEqual(
      new Set(short.map((c) => c.item.id)),
    );
    expect(shelf.count).toBe(4);
    expect(toSearch(shelf.to!)).toEqual({
      st: 'later',
      len: 'short',
      by: 'score',
    });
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
    // Сначала самые старые; запись, уже показанная выше, уступает место непоказанной.
    const twelve = [12, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6].map((d) =>
      card({ added: day(d) }),
    );
    const page = shelves({
      later: twelve,
      unseen: [],
      // Карусель тоже берёт пять самых новых: дни с 12-го по 8-й.
      chance: (id) => twelve.findIndex((c) => c.item.id === id) % 2,
    });
    expect(find(page, 'waiting')!.cards.map((c) => c.item.added)).toEqual(
      [1, 2, 3, 4, 5].map(day),
    );
  });

  it('tags are no shelves: they stand in the left column', () => {
    expect(
      build(many(4, { tags: ['вдвоём'] })).shelves.map((s) => s.key),
    ).toEqual([]);
  });

  it('the top 250 not in the catalog: in the order of the top; no count, no link', () => {
    const unseen = many(3).map((c, i) => ({ ...c, top: i + 1 }));
    const shelf = find(build([], unseen), 'top')!;
    expect(ids(shelf.cards)).toEqual(ids(unseen));
    expect(shelf.count).toBeUndefined();
    expect(shelf.to).toBeUndefined();
  });

  it('no title twice on the page while the lists have others', () => {
    const later = many(30, { minutes: 90 }).map((c, i) => ({
      ...c,
      item: { ...c.item, added: day(i + 1), tags: ['a'] },
    }));
    const page = build(later, many(10));
    const all = [...page.carousel, ...page.shelves.flatMap((s) => s.cards)];
    expect(page.shelves.map((s) => s.key)).toEqual([
      'latest',
      'short',
      'waiting',
      'top',
    ]);
    expect(all).toHaveLength(25);
    expect(new Set(ids(all)).size).toBe(25);
  });

  it('a short list repeats the titles shown above rather than hide', () => {
    const later = many(3).map((c, i) => ({
      ...c,
      item: { ...c.item, added: day(i + 1) },
    }));
    const page = build(later);
    expect(page.carousel).toHaveLength(3);
    expect(find(page, 'latest')!.cards).toHaveLength(3);
    expect(find(page, 'waiting')!.cards).toHaveLength(3);
  });

  it('the carousel starts with the new, in their order, then the row by type; five in all', () => {
    const later = [
      ...many(3),
      card({ kind: 'series' }),
      card({ kind: 'cartoon' }),
    ];
    const fresh = [card({ kind: 'series' }), card()];
    const page = shelves({ later, unseen: [], fresh, chance: asMade });
    expect(ids(page.carousel)).toEqual(
      ids([...fresh, later[0]!, later[1]!, later[3]!]),
    );
  });

  it('seven new: the first five', () => {
    const fresh = many(7);
    const page = shelves({
      later: many(3),
      unseen: [],
      fresh,
      chance: asMade,
    });
    expect(ids(page.carousel)).toEqual(ids(fresh.slice(0, 5)));
  });

  it('a new title stands once: not in the random part, not on a shelf while the list has others', () => {
    const later = many(20, { minutes: 90 });
    const fresh = [later[0]!, later[1]!];
    const page = shelves({ later, unseen: [], fresh, chance: asMade });
    const all = [...page.carousel, ...page.shelves.flatMap((s) => s.cards)];
    for (const id of ids(fresh)!) {
      expect(ids(all)!.filter((i) => i === id)).toHaveLength(1);
    }
  });

  it('fewer than three in «Напотом», but something new: the carousel is there', () => {
    const fresh = [card({ kind: 'series' })];
    const page = shelves({ later: [], unseen: [], fresh, chance: asMade });
    expect(ids(page.carousel)).toEqual(ids(fresh));
  });
});
