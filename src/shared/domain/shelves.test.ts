import { describe, expect, it } from 'vitest';
import type { Card } from './card';
import { SHELF_LIMIT, shelves, type Shelf } from './shelves';
import type { Item, Kind, View } from './types';

const LAST: View = { st: 'liked', kd: 'film', tg: ['x'], nt: false };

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
const build = (later: Card[], unseen: Card[] = []) =>
  shelves({ later, unseen, minutes, last: LAST });
const find = (list: Shelf[], key: string) => list.find((s) => s.key === key);
const ids = (s: Shelf | undefined) => s?.cards.map((c) => c.item.id);
const laterPlace = (view: Partial<View> = {}) => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q: '',
});

describe('the shelves of the home page', () => {
  it('nothing in «Напотом» and no top: no shelves', () => {
    expect(build([])).toEqual([]);
  });

  it('the best of «Напотом»: by IMDb score, unscored last, from one title', () => {
    const [a, b, c, d] = [
      card({ rating: 7.1 }),
      card({ rating: 9 }),
      card({ rating: null }),
      card({ rating: 8 }),
    ];
    const best = find(build([a, b, c, d]), 'best');
    expect(ids(best)).toEqual([b, d, a, c].map((x) => x.item.id));
    expect(best?.to).toEqual(laterPlace());
    expect(ids(find(build([a]), 'best'))).toEqual([a.item.id]);
  });

  it('a shelf holds twenty cards at most, and counts them all', () => {
    const many = Array.from({ length: 25 }, () => card());
    const best = find(build(many), 'best');
    expect(best?.cards).toHaveLength(SHELF_LIMIT);
    expect(best?.count).toBe(25);
  });

  it('short films: up to 1 h 40, no series, the best first; from three', () => {
    const short = [
      card({ minutes: 100, rating: 6 }),
      card({ minutes: 80, rating: 8, kind: 'cartoon' }),
      card({ minutes: 95, rating: 7 }),
    ];
    const rest = [
      card({ minutes: 101 }),
      card({ minutes: 0 }),
      card({ minutes: 45, kind: 'series' }),
    ];
    expect(ids(find(build([...short, ...rest]), 'short'))).toEqual(
      [short[1]!, short[2]!, short[0]!].map((x) => x.item.id),
    );
    expect(
      find(build([...short.slice(0, 2), ...rest]), 'short'),
    ).toBeUndefined();
  });

  it('waiting longest: the oldest added first; a title without the date is left out; no link', () => {
    const [a, b, c, d] = [
      card({ added: '2026-03-01T00:00:00.000Z' }),
      card({ added: '2025-01-01T00:00:00.000Z' }),
      card({}),
      card({ added: '2026-01-01T00:00:00.000Z' }),
    ];
    const waiting = find(build([a, b, c, d]), 'waiting');
    expect(ids(waiting)).toEqual([b, d, a].map((x) => x.item.id));
    expect(waiting?.to).toBeUndefined();
  });

  it('series: the type «Сериал» alone, as its link shows', () => {
    const series = [
      card({ kind: 'series', rating: 8 }),
      card({ kind: 'series', rating: 9 }),
      card({ kind: 'series', rating: 7 }),
    ];
    const shelf = find(
      build([...series, card({ kind: 'animseries' }), card()]),
      'series',
    );
    expect(ids(shelf)).toEqual(
      [series[1]!, series[0]!, series[2]!].map((x) => x.item.id),
    );
    expect(shelf?.to).toEqual(laterPlace({ kd: 'series' }));
  });

  it('from the top 250: the titles with a place, the best first', () => {
    const top = [
      card({ top: 40, rating: 8.5 }),
      card({ top: 3, rating: 9.2 }),
      card({ top: 200, rating: 8.1 }),
    ];
    expect(ids(find(build([...top, card(), card()]), 'top'))).toEqual(
      [top[1]!, top[0]!, top[2]!].map((x) => x.item.id),
    );
  });

  it('a shelf for a tag of three titles or more, the fullest first, linked to the tag', () => {
    const later = [
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'лёгкое'] }),
      card({ tags: ['вдвоём', 'редкий'] }),
    ];
    const tags = build(later).filter((s) => s.tag);
    expect(tags.map((s) => [s.tag, s.count])).toEqual([
      ['вдвоём', 4],
      ['лёгкое', 3],
    ]);
    expect(tags[0]!.to).toEqual(laterPlace({ tg: ['вдвоём'] }));
    expect(new Set(build(later).map((s) => s.key)).size).toBe(
      build(later).length,
    );
  });

  it('the top 250 not in the catalog: in the order of the top, linked to the top of all; from one', () => {
    const unseen = [card({ top: 1 }), card({ top: 2 })];
    const shelf = find(build([], unseen), 'unseen');
    expect(ids(shelf)).toEqual(unseen.map((x) => x.item.id));
    expect(shelf?.to).toEqual({
      view: { ...LAST, kd: 'all' },
      searching: false,
      q: '',
      top: 'all',
    });
  });

  it('the order of the page', () => {
    const later = [
      ...Array.from({ length: 3 }, () =>
        card({
          minutes: 90,
          top: 5,
          tags: ['a'],
          added: '2026-01-01T00:00:00.000Z',
        }),
      ),
      ...Array.from({ length: 3 }, () => card({ kind: 'series' })),
    ];
    expect(build(later, [card({ top: 1 })]).map((s) => s.key)).toEqual([
      'best',
      'short',
      'waiting',
      'series',
      'top',
      'tag:a',
      'unseen',
    ]);
  });
});
