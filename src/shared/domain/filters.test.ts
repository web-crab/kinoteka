import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import type { Item, View } from './types';
import {
  countByStatus,
  emptyState,
  kindCounts,
  normalizeView,
  pruneView,
  renameInView,
  searchCatalog,
  tagFacets,
  untaggedCount,
  visibleItems,
} from './filters';

const c = fix(fixture);
const items = c.items;

describe('sections', () => {
  it('counts titles per status with the kind filter', () => {
    expect(countByStatus(items, 'all')).toEqual({
      later: 3,
      liked: 3,
      meh: 1,
      disliked: 1,
      dropped: 1,
    });
    expect(countByStatus(items, 'cartoon')).toMatchObject({
      later: 2,
      liked: 0,
    });
  });

  it('lists tags of the section with counts, keeping selected ones at zero', () => {
    expect(
      tagFacets(c, { st: 'liked', kd: 'all', tg: ['однажды'], nt: false }),
    ).toEqual([
      { tag: 'пересмотреть', count: 2, selected: false },
      { tag: 'с друзьями', count: 1, selected: false },
      { tag: 'однажды', count: 0, selected: true },
    ]);
  });

  it('shows titles that have all selected tags, newest first', () => {
    expect(
      visibleItems(c, {
        st: 'liked',
        kd: 'all',
        tg: ['пересмотреть', 'с друзьями'],
        nt: false,
      }).map((i) => i.id),
    ).toEqual(['movie:550']);
    expect(
      visibleItems(c, { st: 'liked', kd: 'all', tg: [], nt: false }).map(
        (i) => i.id,
      ),
    ).toEqual(['movie:603', 'movie:550', 'tv:94605']);
  });

  it('puts a title without updated last', () => {
    expect(
      visibleItems(c, { st: 'later', kd: 'all', tg: [], nt: false }).at(-1)!.id,
    ).toBe('movie:4935');
  });

  it('tells which empty state to show', () => {
    expect(
      emptyState(c, { st: 'liked', kd: 'all', tg: ['однажды'], nt: false }),
    ).toBe('tags');
    expect(
      emptyState(c, { st: 'liked', kd: 'series', tg: [], nt: false }),
    ).toBe('section');
    expect(
      emptyState(
        { items: [], tags: [] },
        { st: 'later', kd: 'all', tg: [], nt: false },
      ),
    ).toBe('catalog');
  });
});

describe('searchCatalog', () => {
  it('ignores case and treats ё as е', () => {
    expect(
      searchCatalog(items, 'УНЕСЕННЫЕ', 'all').map((i) => i.title),
    ).toEqual(['Унесённые призраками']);
  });

  it('matches original titles and tags', () => {
    expect(searchCatalog(items, 'matrix', 'all').map((i) => i.id)).toEqual([
      'movie:603',
    ]);
    expect(searchCatalog(items, 'друзь', 'all')).toHaveLength(2);
  });

  it('copes with a record without orig and tags', () => {
    expect(searchCatalog(items, 'замок', 'all')).toHaveLength(1);
  });

  it('applies the kind filter and finds nothing for a blank query', () => {
    expect(searchCatalog(items, 'друзь', 'film').map((i) => i.id)).toEqual([
      'movie:550',
    ]);
    expect(searchCatalog(items, '   ', 'all')).toEqual([]);
  });
});

describe('view', () => {
  it('normalizes stored views', () => {
    expect(normalizeView({ st: 'liked', kd: 'all' })).toEqual({
      st: 'liked',
      kd: 'all',
      tg: [],
      nt: false,
    });
    expect(normalizeView({ st: 'bogus', kd: 1, tg: 'x', nt: 'yes' })).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
      nt: false,
    });
    expect(normalizeView(null)).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
      nt: false,
    });
    expect(normalizeView({ nt: true }).nt).toBe(true);
    // «Без тегов» and a tag exclude each other: a tag wins.
    expect(normalizeView({ tg: ['a'], nt: true })).toMatchObject({
      tg: ['a'],
      nt: false,
    });
  });

  it('drops deleted tags and renames selected ones', () => {
    expect(
      pruneView(
        { st: 'liked', kd: 'all', tg: ['однажды', 'gone'], nt: false },
        c,
      ).tg,
    ).toEqual(['однажды']);
    expect(
      renameInView(
        { st: 'liked', kd: 'all', tg: ['a', 'b'], nt: false },
        'a',
        'b',
      ).tg,
    ).toEqual(['b']);
  });
});

describe('places, types and «Без тегов»', () => {
  const view = (v: Partial<View> = {}): View => ({
    st: 'liked',
    kd: 'all',
    tg: [],
    nt: false,
    ...v,
  });
  // A TMDB title: not in the catalog, so without tags.
  const tmdb: Item[] = [{ ...items[3]!, id: 'movie:1', title: 'Другой фильм' }];

  it('«Без тегов» keeps only titles without tags and has its own count', () => {
    expect(visibleItems(c, view({ nt: true })).map((i) => i.id)).toEqual([
      'tv:94605',
    ]);
    expect(untaggedCount(c, view())).toBe(1);
    expect(untaggedCount(c, view({ st: 'later', kd: 'cartoon' }))).toBe(1);
    expect(emptyState(c, view({ nt: true, kd: 'film' }))).toBe('tags');
  });

  it('counts each type in the place with the selected tags', () => {
    expect(kindCounts(c, view())).toEqual({
      all: 3,
      film: 2,
      series: 0,
      cartoon: 0,
      animseries: 1,
    });
    expect(kindCounts(c, view({ tg: ['с друзьями'] }))).toEqual({
      all: 1,
      film: 1,
      series: 0,
      cartoon: 0,
      animseries: 0,
    });
    expect(kindCounts(c, view({ nt: true }))).toMatchObject({
      all: 1,
      film: 0,
      animseries: 1,
    });
  });

  it('in a search the place is the own matches; TMDB titles count only without a chosen tag', () => {
    expect(tagFacets(c, view({ st: 'later' }), 'друзь')).toEqual([
      { tag: 'пересмотреть', count: 1, selected: false },
      { tag: 'с друзьями', count: 2, selected: false },
    ]);
    expect(kindCounts(c, view(), 'друзь', tmdb)).toMatchObject({
      all: 3,
      film: 2,
      cartoon: 1,
    });
    expect(
      kindCounts(c, view({ tg: ['с друзьями'] }), 'друзь', tmdb),
    ).toMatchObject({ all: 2, film: 1, cartoon: 1 });
    expect(kindCounts(c, view({ nt: true }), 'друзь', tmdb)).toMatchObject({
      all: 1,
      film: 1,
      cartoon: 0,
    });
    expect(untaggedCount(c, view(), 'друзь', tmdb)).toBe(1);
  });
});
