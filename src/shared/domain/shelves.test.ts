import { describe, expect, it } from 'vitest';
import type { Card } from './card';
import { listedAt } from './filters';
import { shelves, type Shelf } from './shelves';
import type { Item, Kind } from './types';

let n = 0;
/** Карточка «Напотом»: только то, что читают полки. */
function card(
  over: Partial<Pick<Card, 'rating' | 'top'>> & {
    kind?: Kind;
    tags?: string[];
    updated?: string;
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
    updated: over.updated,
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
/** «Напотом», как его отдаёт список: положенные последними первыми. */
const listed = (cards: Card[]) =>
  [...cards].sort((a, b) => listedAt(b.item).localeCompare(listedAt(a.item)));
/** Полгода спустя: всё с датой из января лежит в «Напотом» дольше двух недель. */
const NOW = new Date('2026-07-01T12:00:00.000Z');
const build = (later: Card[], unseen: Card[] = [], now = NOW) =>
  shelves({ later: listed(later), unseen, now, chance: asMade, daily: asMade });
const find = (page: { shelves: Shelf[] }, key: string) =>
  page.shelves.find((s) => s.key === key);
const ids = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.id);
const kinds = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.kind);
const dates = (cards: readonly Card[] | undefined) =>
  cards?.map((c) => c.item.updated);
const many = (count: number, over: Parameters<typeof card>[0] = {}) =>
  Array.from({ length: count }, () => card(over));
const day = (d: number) =>
  `2026-01-${String(d).padStart(2, '0')}T00:00:00.000Z`;

/** То же, когда карусель занята новым: полке достаются все записи её списка. */
const below = (later: Card[], unseen: Card[] = [], now = NOW) =>
  shelves({
    later: listed(later),
    unseen,
    fresh: many(5),
    now,
    chance: asMade,
    daily: asMade,
  });
/** Пять записей, которые займут «Недавние»: на полгода позже остальных. */
const newer = () => many(5, { updated: '2026-06-25T00:00:00.000Z' });

describe('the shelves of the home page', () => {
  it('nothing in «Напотом» and no top: nothing', () => {
    expect(build([])).toEqual({ carousel: [], shelves: [] });
  });

  it('the latest: the five put into «Напотом» last, the newest first, whatever the type and the carousel; the link opens «Напотом»', () => {
    const later = [1, 7, 3, 6, 2, 5, 4].map((d) =>
      card({ updated: day(d), kind: 'cartoon' }),
    );
    const shelf = find(build(later), 'latest')!;
    expect(ids(shelf.cards)).toEqual(
      [1, 3, 5, 6, 2].map((i) => later[i]!.item.id),
    );
    expect(shelf.to).toEqual({
      to: '/$status',
      params: { status: 'later' },
      search: {},
    });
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
      find(below([], many(3, { kind: 'cartoon' })), 'top')!.cards,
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
      now: NOW,
      chance: (id) => -Number(id.split(':')[1]),
      daily: asMade,
    });
    expect(ids(reversed.carousel)).toEqual(
      [...later].reverse().map((c) => c.item.id),
    );
    expect(build(many(2)).carousel).toEqual([]);
  });

  it('short films and cartoons: up to 2 h, no series; the link opens just them, in that order', () => {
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
    const shelf = find(below([...short, ...rest]), 'short')!;
    expect(new Set(ids(shelf.cards))).toEqual(
      new Set(short.map((c) => c.item.id)),
    );
    expect(shelf.to).toEqual({
      to: '/$status',
      params: { status: 'later' },
      search: { len: 'short', by: 'score' },
    });
    expect(
      find(below([...short.slice(0, 2), ...rest]), 'short'),
    ).toBeUndefined();
  });

  it('waiting longest: the five put into «Напотом» first, the oldest first, whatever the type; no link', () => {
    // Карусель и «Недавние» заняты другими: пять самых старых свободны.
    const later = [12, 11, 10, 9, 8, 3, 7, 1, 6, 5, 2, 4].map((d) =>
      card({ updated: day(d), kind: d % 2 ? 'cartoon' : 'series' }),
    );
    const shelf = find(build(later), 'waiting')!;
    expect(dates(shelf.cards)).toEqual([1, 2, 3, 4, 5].map(day));
    expect(shelf.to).toBeUndefined();
  });

  it('waiting longest: how long ago each was put, in the order of the cards; other shelves do not say', () => {
    const later = ['2026-05', '2024-03', '2026-06', '2025-03', '2026-03'].map(
      (month) => card({ updated: `${month}-10T12:00:00.000Z` }),
    );
    const all = [...later, ...newer()];
    const page = below(all);
    expect(find(page, 'waiting')!.cards.map((c) => c.ago)).toEqual([
      '2 года назад',
      'год назад',
      '3 месяца назад',
      'месяц назад',
      '3 недели назад',
    ]);
    expect(find(page, 'latest')!.cards.every((c) => !c.ago)).toBe(true);
    // Собранные заново — те же карточки: правка каталога их не рисует.
    const [first] = find(page, 'waiting')!.cards;
    expect(find(below(all), 'waiting')!.cards[0]).toBe(first);
  });

  it('waiting longest: two weeks at least, a title without the date left out; no shelf under three', () => {
    const later = [1, 2, 3, 4, 5, 6].map((d) => card({ updated: day(d) }));
    const at = (now: Date, cards = later) =>
      dates(find(below([...cards, ...newer()], [], now), 'waiting')?.cards);
    // Третья запись лежит две недели без минуты, затем ровно две недели.
    expect(at(new Date('2026-01-16T23:59:00.000Z'))).toBeUndefined();
    expect(at(new Date('2026-01-17T00:00:00.000Z'))).toEqual(
      [1, 2, 3].map(day),
    );
    expect(at(NOW, [...later.slice(0, 2), card()])).toBeUndefined();
  });

  it('waiting longest: a title shown above gives its place to the next one', () => {
    // Карусель и «Недавние» заняли 1–5 и 8–12: свободны шестой и седьмой день и тринадцатый.
    const later = [1, 2, 3, 4, 5, 6, 7, 13, 8, 9, 10, 11, 12].map((d) =>
      card({ updated: d === 13 ? '2025-12-01T00:00:00.000Z' : day(d) }),
    );
    expect(dates(find(build(later), 'waiting')!.cards)).toEqual([
      '2025-12-01T00:00:00.000Z',
      day(6),
      day(7),
    ]);
  });

  it('a small «Напотом»: a shelf with fewer than three titles not yet on the page is not shown, and none repeats them', () => {
    const later = [1, 2, 3, 4, 5, 6, 7].map((d) =>
      card({ updated: day(d), minutes: 90 }),
    );
    const page = build(later, many(8));
    expect(page.shelves.map((s) => s.key)).toEqual(['latest', 'top']);
    // Для ряда свободны четыре: пятой, показанной выше, в нём нет.
    const [, top] = build(later, many(4)).shelves;
    expect(top!.cards).toHaveLength(4);
  });

  it('tags are no shelves: they stand in the left column', () => {
    expect(
      build(many(4, { tags: ['вдвоём'] })).shelves.map((s) => s.key),
    ).toEqual([]);
  });

  it('the top 250 not in the catalog; it leads to the top without the seen', () => {
    const unseen = many(3).map((c, i) => ({ ...c, top: i + 1 }));
    const shelf = find(below([], unseen), 'top')!;
    expect(ids(shelf.cards)).toEqual(ids(unseen));
    expect(shelf.to).toEqual({ to: '/top', search: { unseen: true } });
  });

  it('short and the top are picked by the day among the twenty best of each type; the page’s other rows stay', () => {
    const later = Array.from({ length: 30 }, (_, i) =>
      card({ minutes: 90, rating: 9 - i / 10, updated: day(i + 1) }),
    );
    const unseen = [...many(30), ...many(3, { kind: 'series' })];
    const on = (daily: (id: string) => number) =>
      shelves({
        later: listed(later),
        unseen,
        now: NOW,
        chance: asMade,
        daily,
      });
    const one = on(asMade);
    const other = on((id) => -asMade(id));
    for (const key of ['short', 'top']) {
      expect(ids(find(one, key)!.cards)).not.toEqual(
        ids(find(other, key)!.cards),
      );
    }
    // Последние по дню — двадцатые по списку, а не тридцатые; тип на своём месте.
    const [first, , series] = find(other, 'top')!.cards;
    expect(first!.item.id).toBe(unseen[19]!.item.id);
    expect(series!.item.id).toBe(unseen[32]!.item.id);
    expect(find(other, 'short')!.cards[0]!.item.id).toBe(later[19]!.item.id);
    expect(ids(other.carousel)).toEqual(ids(one.carousel));
    expect(ids(find(other, 'latest')!.cards)).toEqual(
      ids(find(one, 'latest')!.cards),
    );
  });

  it('no title twice on the page while the lists have others', () => {
    const later = many(30, { minutes: 90 }).map((c, i) => ({
      ...c,
      item: { ...c.item, updated: day(i + 1), tags: ['a'] },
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

  it('the carousel starts with the new, in their order, then the row by type; five in all', () => {
    const later = [
      ...many(3),
      card({ kind: 'series' }),
      card({ kind: 'cartoon' }),
    ];
    const fresh = [card({ kind: 'series' }), card()];
    const page = shelves({
      later,
      unseen: [],
      fresh,
      now: NOW,
      chance: asMade,
      daily: asMade,
    });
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
      now: NOW,
      chance: asMade,
      daily: asMade,
    });
    expect(ids(page.carousel)).toEqual(ids(fresh.slice(0, 5)));
  });

  it('a new title stands once: not in the random part, not on a shelf while the list has others', () => {
    const later = many(20, { minutes: 90 });
    const fresh = [later[0]!, later[1]!];
    const page = shelves({
      later,
      unseen: [],
      fresh,
      now: NOW,
      chance: asMade,
      daily: asMade,
    });
    const all = [...page.carousel, ...page.shelves.flatMap((s) => s.cards)];
    for (const id of ids(fresh)!) {
      expect(ids(all)!.filter((i) => i === id)).toHaveLength(1);
    }
  });

  it('a slide says why it is there: new, one’s own or from the top; the shelves do not', () => {
    const later = many(2);
    const top = [card({ kind: 'series' }), ...many(2)];
    const fresh = [card()];
    const page = shelves({
      later,
      unseen: top,
      fresh,
      now: NOW,
      chance: asMade,
      daily: asMade,
    });
    expect(page.carousel.map((c) => [c.item.id, c.why])).toEqual([
      [fresh[0]!.item.id, 'Вы ждали'],
      [later[0]!.item.id, 'Вы хотели посмотреть'],
      [later[1]!.item.id, 'Вы хотели посмотреть'],
      [top[0]!.item.id, 'Из топ-250'],
      [top[1]!.item.id, 'Из топ-250'],
    ]);
    expect(find(page, 'top')!.cards.map((c) => c.why)).toEqual(
      top.map(() => undefined),
    );
  });

  it('fewer than three in «Напотом», but something new: the carousel is there', () => {
    const fresh = [card({ kind: 'series' })];
    const page = shelves({
      later: [],
      unseen: [],
      fresh,
      now: NOW,
      chance: asMade,
      daily: asMade,
    });
    expect(ids(page.carousel)).toEqual(ids(fresh));
  });
});
